import React, { useState } from 'react';
import { 
  UploadCloud, 
  FileText, 
  Table as TableIcon, 
  Columns, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  Play, 
  RefreshCw, 
  Eye, 
  Database,
  Code2,
  Trash2,
  Plus
} from 'lucide-react';

export default function FileUploadIngest({ 
  fileFormat, 
  credentials, 
  connectionStatus, 
  setNotification, 
  setActiveTab,
  onIngestComplete
}) {
  const [file, setFile] = useState(null);
  const [fileContent, setFileContent] = useState('');
  const [columns, setColumns] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [tableFullPath, setTableFullPath] = useState(`${credentials.database || 'DEMO_DB'}.${credentials.schema || 'PUBLIC'}.UPLOADS_DATA`);
  const [stageName, setStageName] = useState(`${credentials.database || 'DEMO_DB'}.${credentials.schema || 'PUBLIC'}.INGEST_STAGE`);
  const [formatName, setFormatName] = useState(`${credentials.database || 'DEMO_DB'}.${credentials.schema || 'PUBLIC'}.${fileFormat.name || 'CSV_FORMAT'}`);
  const [loadStrategy, setLoadStrategy] = useState('CREATE_IF_NOT_EXISTS');
  const [onError, setOnError] = useState('CONTINUE');
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState(null);
  const [executionResult, setExecutionResult] = useState(null);

  // File Drop / Selection handler
  const handleFileDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer ? e.dataTransfer.files[0] : e.target.files[0];
    if (droppedFile) {
      processFile(droppedFile);
    }
  };

  const processFile = (selectedFile) => {
    setFile(selectedFile);
    const reader = new FileReader();

    reader.onload = async (evt) => {
      const text = evt.target.result;
      setFileContent(text);

      // Call backend parsing API or client-side fallback
      try {
        const res = await fetch("http://localhost:8001/api/ingest/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileContent: text.slice(0, 100000), // Preview first 100KB
            fileType: fileFormat.type,
            delimiter: fileFormat.options.delimiter || ',',
            hasHeader: (fileFormat.options.skipHeader || 1) > 0
          })
        });
        const data = await res.json();
        if (data.columns && data.columns.length > 0) {
          setColumns(data.columns);
          setPreviewRows(data.previewRows || []);
        } else {
          fallbackParse(text);
        }
      } catch (err) {
        fallbackParse(text);
      }
    };

    reader.readAsText(selectedFile);
  };

  const fallbackParse = (text) => {
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length > 0) {
      const delim = fileFormat.options.delimiter || ',';
      const firstLine = lines[0].split(delim);
      const inferredCols = firstLine.map((c, i) => {
        const cleanName = c.replace(/["']/g, '').trim().toUpperCase().replace(/\s+/g, '_') || `COL_${i+1}`;
        return {
          name: cleanName,
          originalName: c,
          type: 'VARCHAR',
          isNullable: true,
          defaultValue: ''
        };
      });
      setColumns(inferredCols);

      const rows = lines.slice(1, 15).map(l => l.split(delim).map(v => v.replace(/["']/g, '').trim()));
      setPreviewRows(rows);
    }
  };

  const handleColumnTypeChange = (index, newType) => {
    setColumns(prev => {
      const updated = [...prev];
      updated[index].type = newType;
      return updated;
    });
  };

  const handleColumnNameChange = (index, newName) => {
    setColumns(prev => {
      const updated = [...prev];
      updated[index].name = newName.toUpperCase().replace(/\s+/g, '_');
      return updated;
    });
  };

  const handleColumnDefaultChange = (index, newDefault) => {
    setColumns(prev => {
      const updated = [...prev];
      updated[index].defaultValue = newDefault;
      return updated;
    });
  };

  const handleAddColumn = () => {
    setColumns(prev => [
      ...prev,
      { name: `NEW_COLUMN_${prev.length + 1}`, type: 'VARCHAR', isNullable: true, defaultValue: '' }
    ]);
  };

  const handleRemoveColumn = (index) => {
    setColumns(prev => prev.filter((_, i) => i !== index));
  };

  const handleExecuteIngestion = async () => {
    if (!file) {
      alert("Please upload or drop a file first.");
      return;
    }

    setIsProcessing(true);
    setCurrentStep('staging');
    setExecutionResult(null);

    const payload = {
      tableFullPath,
      stageName,
      formatName,
      fileType: fileFormat.type,
      formatOptions: fileFormat.options,
      columns,
      fileName: file.name,
      fileContent: fileContent,
      onError,
      loadStrategy
    };

    try {
      setCurrentStep('ddl');
      await new Promise(r => setTimeout(r, 600));

      setCurrentStep('copy_into');
      const res = await fetch("http://localhost:8001/api/ingest/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.status === 'SUCCESS') {
        const resultObj = {
          id: `ingest-${Date.now()}`,
          fileName: file.name,
          tableFullPath,
          rowsParsed: data.rowsParsed || previewRows.length,
          rowsLoaded: data.rowsLoaded || previewRows.length,
          errorRows: data.errorRows || 0,
          status: 'SUCCESS',
          executedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
          sql: data.details ? data.details.sql : `COPY INTO ${tableFullPath} FROM @${stageName}/${file.name};`
        };

        setExecutionResult(resultObj);
        if (onIngestComplete) onIngestComplete(resultObj);
        if (setNotification) setNotification(`Data from ${file.name} loaded into Snowflake table ${tableFullPath}!`);
      } else {
        setExecutionResult({
          status: 'ERROR',
          message: data.message || data.error || 'Ingestion failed.'
        });
      }
    } catch (err) {
      setExecutionResult({
        status: 'ERROR',
        message: `Network/Backend Error: ${err.message}`
      });
    } finally {
      setIsProcessing(false);
      setCurrentStep(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Target Snowflake Context Banner */}
      <div className="glass-panel" style={{ padding: '1.25rem', background: 'var(--hero-gradient)', border: '1px solid var(--border-color-glow)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Database size={22} color="var(--primary)" />
            <div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Target Snowflake Ingestion Context</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem', fontWeight: '700', color: 'var(--primary)' }}>
                {credentials.database || 'DEMO_DB'}.{credentials.schema || 'PUBLIC'} (Warehouse: {credentials.warehouse || 'COMPUTE_WH'})
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.7rem' }} onClick={() => setActiveTab('credentials')}>
              Change Credentials
            </button>
            <button className="btn-secondary" style={{ fontSize: '0.75rem', padding: '0.35rem 0.7rem' }} onClick={() => setActiveTab('format')}>
              Format: {fileFormat.type} ({fileFormat.options.delimiter === '\t' ? 'TSV' : fileFormat.options.delimiter || ','})
            </button>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Left Column: Drag & Drop File Upload & Target Settings */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <UploadCloud size={18} color="var(--primary)" />
              1. Upload Data File
            </h3>

            {/* Drag and Drop Zone */}
            <div 
              className="dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleFileDrop}
              onClick={() => document.getElementById('fileInput').click()}
            >
              <input 
                type="file" 
                id="fileInput" 
                style={{ display: 'none' }}
                accept=".csv,.tsv,.txt,.json,.parquet,.orc,.avro"
                onChange={handleFileDrop}
              />
              <UploadCloud size={38} color="var(--primary)" style={{ marginBottom: '0.6rem' }} />
              <div style={{ fontSize: '0.95rem', fontWeight: '700', color: 'var(--text-main)' }}>
                Drag & Drop Dataset File Here
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                Supports CSV, TSV, JSON, Parquet, ORC, Avro
              </div>
            </div>

            {file && (
              <div style={{ marginTop: '1rem', background: 'var(--bg-element)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <FileText size={20} color="var(--accent-cyan)" />
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>
                      {file.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {(file.size / 1024).toFixed(1)} KB • {columns.length} Columns Detected
                    </div>
                  </div>
                </div>

                <span className="badge badge-pass">File Loaded</span>
              </div>
            )}
          </div>

          {/* Target Table & Stage Configuration */}
          <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <TableIcon size={18} color="var(--accent-violet)" />
              2. Target Snowflake Table & Stage Settings
            </h3>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>
                Target Table Path
              </label>
              <input 
                type="text"
                className="form-control"
                style={{ fontFamily: 'var(--font-mono)' }}
                value={tableFullPath}
                onChange={e => setTableFullPath(e.target.value)}
              />
            </div>

            <div className="grid-2">
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>
                  Snowflake Stage Path
                </label>
                <input 
                  type="text"
                  className="form-control"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  value={stageName}
                  onChange={e => setStageName(e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>
                  File Format Name
                </label>
                <input 
                  type="text"
                  className="form-control"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  value={formatName}
                  onChange={e => setFormatName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>
                  Load Strategy
                </label>
                <select 
                  className="form-control"
                  value={loadStrategy}
                  onChange={e => setLoadStrategy(e.target.value)}
                >
                  <option value="CREATE_IF_NOT_EXISTS">Auto-Create Table if Not Exists</option>
                  <option value="APPEND">Append to Existing Table</option>
                  <option value="OVERWRITE">Truncate & Overwrite Table</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.3rem' }}>
                  On Error Handling
                </label>
                <select 
                  className="form-control"
                  value={onError}
                  onChange={e => setOnError(e.target.value)}
                >
                  <option value="CONTINUE">CONTINUE (Skip invalid rows)</option>
                  <option value="ABORT_STATEMENT">ABORT_STATEMENT (Fail on error)</option>
                  <option value="SKIP_FILE">SKIP_FILE (Skip entire file)</option>
                </select>
              </div>
            </div>

            <button 
              className="btn-primary" 
              style={{ marginTop: '0.5rem', width: '100%', justifyContent: 'center' }}
              onClick={handleExecuteIngestion}
              disabled={isProcessing || !file}
            >
              {isProcessing ? <RefreshCw size={16} className="spin-icon" /> : <Play size={16} />}
              <span>{isProcessing ? 'Staging & Ingesting Data...' : '🚀 Upload File & Load into Snowflake'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Schema Builder & Data Preview */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Column Schema Mapper */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Columns size={18} color="var(--accent-cyan)" />
                3. Inferred Table Schema & Data Types ({columns.length})
              </h3>
              <button 
                className="btn-secondary" 
                style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                onClick={handleAddColumn}
              >
                <Plus size={14} />
                <span>Add Column</span>
              </button>
            </div>

            {columns.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Upload or drag a CSV/JSON file above to automatically infer table column names and Snowflake data types.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '280px', overflowY: 'auto' }}>
                {columns.map((col, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', background: 'var(--bg-element)', padding: '0.4rem 0.65rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)' }}>
                    <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)', width: '20px' }}>#{idx+1}</span>
                    <input 
                      type="text"
                      className="form-control"
                      style={{ flex: 1.2, fontFamily: 'var(--font-mono)', padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                      placeholder="Column Name"
                      value={col.name}
                      onChange={e => handleColumnNameChange(idx, e.target.value)}
                    />
                    <select 
                      className="form-control"
                      style={{ width: '120px', fontFamily: 'var(--font-mono)', padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                      value={col.type}
                      onChange={e => handleColumnTypeChange(idx, e.target.value)}
                    >
                      <option value="VARCHAR">VARCHAR</option>
                      <option value="NUMBER">NUMBER</option>
                      <option value="TIMESTAMP_NTZ">TIMESTAMP</option>
                      <option value="DATE">DATE</option>
                      <option value="BOOLEAN">BOOLEAN</option>
                      <option value="VARIANT">VARIANT</option>
                    </select>
                    <input 
                      type="text"
                      className="form-control"
                      style={{ flex: 1, fontFamily: 'var(--font-mono)', padding: '0.35rem 0.5rem', fontSize: '0.8rem' }}
                      placeholder="Default Value (e.g. 0, 'N/A')"
                      value={col.defaultValue || ''}
                      onChange={e => handleColumnDefaultChange(idx, e.target.value)}
                      title="Optional Default Value for Snowflake DDL (e.g. 'N/A', 0, CURRENT_TIMESTAMP())"
                    />
                    <button 
                      style={{ background: 'transparent', border: 'none', color: 'var(--status-fail)', cursor: 'pointer', padding: '0.2rem' }}
                      onClick={() => handleRemoveColumn(idx)}
                      title="Remove column"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sample Data Preview Grid */}
          <div className="glass-panel" style={{ padding: '1.5rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Eye size={18} color="var(--status-pass)" />
              Parsed Sample Data Preview (First {previewRows.length} Rows)
            </h3>

            {previewRows.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No preview data parsed yet. Select a file to inspect.
              </div>
            ) : (
              <div className="data-table-container" style={{ maxHeight: '200px' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      {columns.map((c, i) => (
                        <th key={i}>{c.name}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {columns.map((colObj, cIdx) => (
                          <td key={cIdx}>
                            {row[cIdx] !== undefined && row[cIdx] !== '' 
                              ? String(row[cIdx]) 
                              : (colObj.defaultValue !== undefined ? colObj.defaultValue : '')
                            }
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Execution Results Summary Banner */}
      {executionResult && (
        <div className="glass-panel" style={{ padding: '1.5rem', border: executionResult.status === 'SUCCESS' ? '1px solid var(--status-pass)' : '1px solid var(--status-fail)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: executionResult.status === 'SUCCESS' ? 'var(--status-pass)' : 'var(--status-fail)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {executionResult.status === 'SUCCESS' ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
              Ingestion Result: {executionResult.status}
            </h3>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{executionResult.executedAt}</span>
          </div>

          <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginBottom: '1rem' }}>
            {executionResult.message}
          </div>

          {executionResult.status === 'SUCCESS' && (
            <div className="grid-3">
              <div style={{ background: 'var(--bg-element)', padding: '0.85rem', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Target Table</div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', fontWeight: '700', color: 'var(--primary)' }}>{executionResult.tableFullPath}</div>
              </div>

              <div style={{ background: 'var(--bg-element)', padding: '0.85rem', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Rows Staged & Loaded</div>
                <div style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--status-pass)' }}>{executionResult.rowsLoaded}</div>
              </div>

              <div style={{ background: 'var(--bg-element)', padding: '0.85rem', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Error Rows</div>
                <div style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--text-main)' }}>{executionResult.errorRows}</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
