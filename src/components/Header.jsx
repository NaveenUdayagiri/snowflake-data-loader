import React from 'react';
import { 
  Database, 
  UploadCloud, 
  Sliders, 
  Key, 
  Code2, 
  History, 
  Sun, 
  Moon,
  Zap,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export default function Header({ 
  activeTab, 
  setActiveTab, 
  theme, 
  setTheme, 
  connectionStatus, 
  account 
}) {
  return (
    <header className="glass-panel" style={{ borderRadius: '0', borderLeft: 'none', borderRight: 'none', borderTop: 'none', padding: '0.85rem 2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        {/* Brand Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ background: 'linear-gradient(135deg, var(--primary) 0%, var(--accent-violet) 100%)', padding: '0.55rem', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-glow)' }}>
            <UploadCloud size={24} color="#ffffff" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-main)' }}>
              Snowflake Data Loader
              <span style={{ fontSize: '0.65rem', background: 'var(--primary-glow)', color: 'var(--primary)', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid var(--border-color-glow)' }}>
                v1.0 STUDIO
              </span>
            </h1>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Automated File Staging & COPY INTO Data Ingestion Engine
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', background: 'var(--bg-element)', padding: '0.3rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
          <button 
            className={`btn-secondary ${activeTab === 'importer' ? 'btn-primary' : ''}`}
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', border: 'none' }}
            onClick={() => setActiveTab('importer')}
          >
            <UploadCloud size={15} />
            <span>Upload & Ingest</span>
          </button>

          <button 
            className={`btn-secondary ${activeTab === 'format' ? 'btn-primary' : ''}`}
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', border: 'none' }}
            onClick={() => setActiveTab('format')}
          >
            <Sliders size={15} />
            <span>File Format Rules</span>
          </button>

          <button 
            className={`btn-secondary ${activeTab === 'credentials' ? 'btn-primary' : ''}`}
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', border: 'none' }}
            onClick={() => setActiveTab('credentials')}
          >
            <Key size={15} />
            <span>Snowflake Credentials</span>
          </button>

          <button 
            className={`btn-secondary ${activeTab === 'sql' ? 'btn-primary' : ''}`}
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', border: 'none' }}
            onClick={() => setActiveTab('sql')}
          >
            <Code2 size={15} />
            <span>Generated SQL</span>
          </button>

          <button 
            className={`btn-secondary ${activeTab === 'history' ? 'btn-primary' : ''}`}
            style={{ padding: '0.45rem 0.85rem', fontSize: '0.8rem', border: 'none' }}
            onClick={() => setActiveTab('history')}
          >
            <History size={15} />
            <span>Ingestion Audit Log</span>
          </button>
        </nav>

        {/* Right Status & Theme Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div className={`badge ${connectionStatus ? 'badge-pass' : 'badge-warn'}`}>
            {connectionStatus ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
            <span>{connectionStatus ? `Connected: ${account || 'Snowflake'}` : 'Offline / Check Credentials'}</span>
          </div>

          <button 
            className="btn-secondary"
            style={{ padding: '0.45rem 0.6rem', borderRadius: 'var(--radius-full)' }}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            title="Toggle Light/Dark Theme"
          >
            {theme === 'dark' ? <Sun size={16} color="var(--status-warn)" /> : <Moon size={16} color="var(--accent-violet)" />}
          </button>
        </div>
      </div>
    </header>
  );
}
