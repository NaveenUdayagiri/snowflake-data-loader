import React from 'react';
import { History, CheckCircle2, AlertTriangle, FileText, Table as TableIcon, Code2 } from 'lucide-react';

export default function IngestionHistory({ history }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="glass-panel" style={{ padding: '1.5rem', background: 'var(--hero-gradient)', border: '1px solid var(--border-color-glow)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <History size={22} color="var(--primary)" />
              Snowflake Data Ingestion Audit Trail
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
              Historical log of file staging runs, COPY INTO loads, rows loaded, and error diagnostics.
            </p>
          </div>
          <span className="badge badge-info">{history.length} Ingestion Records</span>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        {history.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1.5rem', color: 'var(--text-muted)' }}>
            <History size={36} color="var(--text-dim)" style={{ marginBottom: '0.75rem' }} />
            <div style={{ fontSize: '1rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.25rem' }}>
              No Data Ingestion Runs Yet
            </div>
            <div style={{ fontSize: '0.85rem' }}>
              Upload and load datasets using the <strong>Upload & Ingest</strong> tab to populate audit trail records.
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {history.map((record) => (
              <div 
                key={record.id}
                style={{ 
                  background: 'var(--bg-element)', 
                  border: '1px solid var(--border-color)', 
                  borderRadius: 'var(--radius-md)', 
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <FileText size={20} color="var(--primary)" />
                    <div>
                      <div style={{ fontSize: '0.95rem', fontWeight: '700', color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>
                        {record.fileName}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <TableIcon size={13} />
                        <span>Target: <strong style={{ color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>{record.tableFullPath}</strong></span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span className={`badge ${record.status === 'SUCCESS' ? 'badge-pass' : 'badge-fail'}`}>
                      {record.status === 'SUCCESS' ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                      {record.status}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{record.executedAt}</span>
                  </div>
                </div>

                <div className="grid-3" style={{ background: 'var(--bg-input)', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
                  <div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Rows Parsed:</span>{' '}
                    <strong style={{ fontSize: '0.85rem', color: 'var(--text-main)' }}>{record.rowsParsed}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Rows Loaded:</span>{' '}
                    <strong style={{ fontSize: '0.85rem', color: 'var(--status-pass)' }}>{record.rowsLoaded}</strong>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Error Rows:</span>{' '}
                    <strong style={{ fontSize: '0.85rem', color: record.errorRows > 0 ? 'var(--status-fail)' : 'var(--text-main)' }}>{record.errorRows}</strong>
                  </div>
                </div>

                {record.sql && (
                  <div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginBottom: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Code2 size={12} />
                      Executed COPY INTO Statement
                    </div>
                    <pre className="code-editor" style={{ fontSize: '0.75rem', padding: '0.5rem' }}>{record.sql}</pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
