import React, { useState } from 'react';
import { Sliders, Code2, Copy, Check, FileType, Settings2, Sparkles } from 'lucide-react';

export default function FileFormatConfig({ fileFormat, setFileFormat, setNotification }) {
  const [copiedSql, setCopiedSql] = useState(false);

  const handleOptionChange = (field, val) => {
    setFileFormat(prev => ({
      ...prev,
      options: {
        ...prev.options,
        [field]: val
      }
    }));
  };

  const handleTypeChange = (typeVal) => {
    const defaultDelim = typeVal === 'TSV' ? '\\t' : ',';
    setFileFormat(prev => ({
      ...prev,
      type: typeVal,
      options: {
        ...prev.options,
        delimiter: defaultDelim
      }
    }));
  };

  // Build live DDL preview statement
  const buildDdl = () => {
    const typeUpper = fileFormat.type.toUpperCase();
    const opts = fileFormat.options;
    const optLines = [`TYPE = '${typeUpper}'`];

    if (['CSV', 'TSV'].includes(typeUpper)) {
      optLines.append ? null : null;
      optLines.push(`FIELD_DELIMITER = '${opts.delimiter || ','}'`);
      optLines.push(`SKIP_HEADER = ${opts.skipHeader !== undefined ? opts.skipHeader : 1}`);
      if (opts.quoteChar) {
        optLines.push(`FIELD_OPTIONALLY_ENCLOSED_BY = '${opts.quoteChar}'`);
      }
      if (opts.nullString !== undefined) {
        optLines.push(`NULL_IF = ('${opts.nullString}')`);
      }
      optLines.push(`EMPTY_FIELD_AS_NULL = TRUE`);
    } else if (typeUpper === 'JSON') {
      optLines.push(`STRIP_OUTER_ARRAY = TRUE`);
      optLines.push(`ENABLE_OCTAL = FALSE`);
    } else if (typeUpper === 'PARQUET') {
      optLines.push(`BINARY_AS_TEXT = FALSE`);
    }

    if (opts.compression) {
      optLines.push(`COMPRESSION = '${opts.compression.toUpperCase()}'`);
    }

    return `CREATE OR REPLACE FILE FORMAT ${fileFormat.name || 'MY_FILE_FORMAT'}
  ${optLines.join('\n  ')};`;
  };

  const generatedSql = buildDdl();

  const copySql = () => {
    navigator.clipboard.writeText(generatedSql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header Banner */}
      <div className="glass-panel" style={{ padding: '1.5rem', background: 'var(--hero-gradient)', border: '1px solid var(--border-color-glow)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Sliders size={22} color="var(--primary)" />
              Snowflake File Format & Parsing Rule Configurator
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
              Configure structural delimiters, quote characters, compression types, and row header offsets for staging datasets.
            </p>
          </div>
          <div className="badge badge-info">
            <Sparkles size={13} />
            <span>Format Object: {fileFormat.name}</span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        {/* Left Column: File Type Selection & Format Name */}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileType size={18} color="var(--primary)" />
            Select File Type & Format Identifier
          </h3>

          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
              Snowflake File Format Object Name
            </label>
            <input 
              type="text"
              className="form-control"
              style={{ fontFamily: 'var(--font-mono)' }}
              value={fileFormat.name}
              onChange={e => setFileFormat(prev => ({ ...prev, name: e.target.value }))}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.5rem' }}>
              Target File Type Format
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
              {['CSV', 'TSV', 'JSON', 'PARQUET', 'ORC', 'AVRO'].map(typeKey => (
                <div
                  key={typeKey}
                  onClick={() => handleTypeChange(typeKey)}
                  style={{
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    cursor: 'pointer',
                    textAlign: 'center',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.85rem',
                    fontWeight: '700',
                    background: fileFormat.type === typeKey ? 'var(--primary-glow)' : 'var(--bg-element)',
                    color: fileFormat.type === typeKey ? 'var(--primary)' : 'var(--text-main)',
                    border: fileFormat.type === typeKey ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {typeKey}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Detailed Format Properties */}
        <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Settings2 size={18} color="var(--accent-violet)" />
            Detailed Parsing & Parsing Options ({fileFormat.type})
          </h3>

          {['CSV', 'TSV'].includes(fileFormat.type) && (
            <>
              <div className="grid-2">
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                    Field Delimiter Character
                  </label>
                  <select 
                    className="form-control"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={fileFormat.options.delimiter || ','}
                    onChange={e => handleOptionChange('delimiter', e.target.value)}
                  >
                    <option value=",">Comma ( , )</option>
                    <option value="\t">Tab ( \t )</option>
                    <option value="|">Pipe ( | )</option>
                    <option value=";">Semicolon ( ; )</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                    Skip Header Lines
                  </label>
                  <input 
                    type="number"
                    min="0"
                    className="form-control"
                    value={fileFormat.options.skipHeader !== undefined ? fileFormat.options.skipHeader : 1}
                    onChange={e => handleOptionChange('skipHeader', parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div className="grid-2">
                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                    Field Quote Enclosure
                  </label>
                  <select 
                    className="form-control"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={fileFormat.options.quoteChar || '"'}
                    onChange={e => handleOptionChange('quoteChar', e.target.value)}
                  >
                    <option value='"'>Double Quote ( " )</option>
                    <option value="'">Single Quote ( ' )</option>
                    <option value="">None (Unenclosed)</option>
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                    Null Value String Mapping
                  </label>
                  <input 
                    type="text"
                    className="form-control"
                    placeholder="e.g. '' or 'NULL'"
                    value={fileFormat.options.nullString !== undefined ? fileFormat.options.nullString : ''}
                    onChange={e => handleOptionChange('nullString', e.target.value)}
                  />
                </div>
              </div>
            </>
          )}

          <div className="grid-2">
            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                Compression Format
              </label>
              <select 
                className="form-control"
                value={fileFormat.options.compression || 'AUTO'}
                onChange={e => handleOptionChange('compression', e.target.value)}
              >
                <option value="AUTO">AUTO (Auto Detect)</option>
                <option value="GZIP">GZIP</option>
                <option value="DEFLATE">DEFLATE</option>
                <option value="NONE">NONE (Uncompressed)</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                On Error Strategy
              </label>
              <select 
                className="form-control"
                value={fileFormat.options.onError || 'CONTINUE'}
                onChange={e => handleOptionChange('onError', e.target.value)}
              >
                <option value="CONTINUE">CONTINUE (Skip Error Rows)</option>
                <option value="ABORT_STATEMENT">ABORT_STATEMENT (Fail Immediately)</option>
                <option value="SKIP_FILE">SKIP_FILE (Skip File on Error)</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Generated File Format SQL Statement */}
      <div className="glass-panel" style={{ padding: '1.25rem', position: 'relative' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
          <h4 style={{ fontSize: '0.95rem', fontWeight: '700', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Code2 size={16} color="var(--accent-cyan)" />
            Live Generated Snowflake File Format DDL
          </h4>
          <button 
            className="btn-secondary"
            onClick={copySql}
            style={{ fontSize: '0.75rem', padding: '0.35rem 0.7rem' }}
          >
            {copiedSql ? <Check size={14} color="var(--status-pass)" /> : <Copy size={14} />}
            <span>{copiedSql ? 'Copied' : 'Copy DDL'}</span>
          </button>
        </div>
        <pre className="code-editor">{generatedSql}</pre>
      </div>
    </div>
  );
}
