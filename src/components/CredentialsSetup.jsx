import React, { useState } from 'react';
import { Key, ShieldCheck, Database, Server, RefreshCw, CheckCircle2, AlertTriangle, Copy, Check } from 'lucide-react';

export default function CredentialsSetup({ credentials, setCredentials, connectionStatus, setConnectionStatus, setNotification }) {
  const [showPassword, setShowPassword] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const handleChange = (field, val) => {
    setCredentials(prev => ({ ...prev, [field]: val }));
  };

  const handleTestConnection = async (e) => {
    if (e) e.preventDefault();
    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await fetch("http://localhost:8001/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials)
      });
      const data = await res.json();

      if (data.snowflake_connected) {
        setConnectionStatus(true);
        const modeBadge = data.is_demo_mode ? " (Simulation Mode)" : "";
        setTestResult({
          success: true,
          message: `Connected successfully${modeBadge} to Snowflake Account: ${data.account} as User: ${data.user}. Database: ${data.database}.${data.schema}.`
        });
      } else {
        setConnectionStatus(false);
        const errDetail = data.error ? ` (${data.error})` : '';
        setTestResult({
          success: false,
          message: `Connection failed for account "${data.account || credentials.account}"${errDetail}. Configuration saved to .env.`
        });
      }
    } catch (err) {
      setConnectionStatus(false);
      setTestResult({
        success: false,
        message: `Backend REST API server offline (http://localhost:8001). Please ensure server.py is running.`
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    handleTestConnection();
    if (setNotification) {
      setNotification(`Snowflake credentials saved to .env file and browser storage.`);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  const loadDemoCredentials = () => {
    setCredentials({
      account: 'xy12345.us-east-1',
      user: 'LOADER_ADMIN',
      password: 'demo',
      role: 'ACCOUNTADMIN',
      warehouse: 'COMPUTE_WH',
      database: 'DEMO_DB',
      schema: 'PUBLIC'
    });
    setTestResult({
      success: true,
      message: 'Demo parameters loaded. Click "🔌 Test Snowflake Connection" to verify simulation connection.'
    });
  };

  const envSnippet = `# Snowflake Environment Configuration
SNOWFLAKE_ACCOUNT=${credentials.account || 'xy12345.us-east-1'}
SNOWFLAKE_USER=${credentials.user || 'LOADER_ADMIN'}
SNOWFLAKE_PASSWORD=${credentials.password || 'your_password_here'}
SNOWFLAKE_ROLE=${credentials.role || 'ACCOUNTADMIN'}
SNOWFLAKE_WAREHOUSE=${credentials.warehouse || 'COMPUTE_WH'}
SNOWFLAKE_DATABASE=${credentials.database || 'DEMO_DB'}
SNOWFLAKE_SCHEMA=${credentials.schema || 'PUBLIC'}`;

  const copySnippet = () => {
    navigator.clipboard.writeText(envSnippet);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header Panel */}
      <div className="glass-panel" style={{ padding: '1.5rem', background: 'var(--hero-gradient)', border: '1px solid var(--border-color-glow)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: '800', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Key size={22} color="var(--primary)" />
              Snowflake Account Connection & Credentials
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
              Configure authentication parameters, compute warehouse, target database, and staging schemas. Connection details persist directly to <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>.env</code>.
            </p>
          </div>
          <button className="btn-secondary" onClick={loadDemoCredentials} style={{ fontSize: '0.8rem' }}>
            ⚡ Fill Demo Parameters
          </button>
        </div>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="grid-2">
          {/* Account Authentication Card */}
          <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Server size={18} color="var(--primary)" />
              Account & Authentication Credentials
            </h3>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                Snowflake Account Identifier
              </label>
              <input 
                type="text"
                className="form-control"
                style={{ fontFamily: 'var(--font-mono)' }}
                placeholder="e.g. xy12345.us-east-1 or org-account_name"
                value={credentials.account || ''}
                onChange={e => handleChange('account', e.target.value)}
                required
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '0.25rem', display: 'block' }}>
                Format: &lt;account_locator&gt;.&lt;region&gt; or &lt;org_name&gt;-&lt;account_name&gt;
              </span>
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                Snowflake Username
              </label>
              <input 
                type="text"
                className="form-control"
                style={{ fontFamily: 'var(--font-mono)' }}
                placeholder="e.g. LOADER_ADMIN"
                value={credentials.user || ''}
                onChange={e => handleChange('user', e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                Password / Authentication Secret
              </label>
              <div style={{ position: 'relative' }}>
                <input 
                  type={showPassword ? "text" : "password"}
                  className="form-control"
                  style={{ fontFamily: 'var(--font-mono)', paddingRight: '4rem' }}
                  placeholder="Enter Snowflake Password"
                  value={credentials.password || ''}
                  onChange={e => handleChange('password', e.target.value)}
                />
                <button 
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '0.6rem', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'var(--primary)', fontSize: '0.75rem', cursor: 'pointer', fontWeight: '600' }}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>
          </div>

          {/* Role & Context Card */}
          <div className="glass-panel" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--text-main)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Database size={18} color="var(--accent-violet)" />
              Role, Warehouse & Target Database Context
            </h3>

            <div className="grid-2">
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                  Snowflake Role
                </label>
                <input 
                  type="text"
                  className="form-control"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  placeholder="ACCOUNTADMIN"
                  value={credentials.role || ''}
                  onChange={e => handleChange('role', e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                  Compute Warehouse
                </label>
                <input 
                  type="text"
                  className="form-control"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  placeholder="COMPUTE_WH"
                  value={credentials.warehouse || ''}
                  onChange={e => handleChange('warehouse', e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                  Target Database
                </label>
                <input 
                  type="text"
                  className="form-control"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  placeholder="DEMO_DB"
                  value={credentials.database || ''}
                  onChange={e => handleChange('database', e.target.value)}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                  Target Schema
                </label>
                <input 
                  type="text"
                  className="form-control"
                  style={{ fontFamily: 'var(--font-mono)' }}
                  placeholder="PUBLIC"
                  value={credentials.schema || ''}
                  onChange={e => handleChange('schema', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls & Diagnostic Feedback */}
        <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button type="submit" className="btn-primary">
              💾 Save & Persist Credentials
            </button>
            <button type="button" className="btn-secondary" onClick={handleTestConnection} disabled={isTesting}>
              <RefreshCw size={15} className={isTesting ? 'spin-icon' : ''} />
              <span>{isTesting ? 'Testing Connection...' : '🔌 Test Snowflake Connection'}</span>
            </button>
          </div>

          {testResult && (
            <div className={`badge ${testResult.success ? 'badge-pass' : 'badge-warn'}`} style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}>
              {testResult.success ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>
      </form>

      {/* Generated Environment Snippet */}
      <div className="glass-panel" style={{ padding: '1.25rem', position: 'relative' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
          <h4 style={{ fontSize: '0.95rem', fontWeight: '700', color: 'var(--text-main)' }}>
            Persisted Workspace .env Configuration
          </h4>
          <button 
            className="btn-secondary"
            onClick={copySnippet}
            style={{ fontSize: '0.75rem', padding: '0.3rem 0.6rem' }}
          >
            {copiedSnippet ? <Check size={14} color="var(--status-pass)" /> : <Copy size={14} />}
            <span>{copiedSnippet ? 'Copied' : 'Copy .env'}</span>
          </button>
        </div>
        <pre className="code-editor" style={{ maxHeight: '180px', overflowY: 'auto' }}>{envSnippet}</pre>
      </div>
    </div>
  );
}
