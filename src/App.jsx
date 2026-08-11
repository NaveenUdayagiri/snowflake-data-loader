import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import CredentialsSetup from './components/CredentialsSetup';
import FileFormatConfig from './components/FileFormatConfig';
import FileUploadIngest from './components/FileUploadIngest';
import SQLPreview from './components/SQLPreview';
import IngestionHistory from './components/IngestionHistory';

export default function App() {
  const [activeTab, setActiveTab] = useState('importer');
  const [theme, setTheme] = useState('dark');
  const [connectionStatus, setConnectionStatus] = useState(false);
  const [notification, setNotification] = useState(null);

  // Credentials State
  const [credentials, setCredentials] = useState(() => {
    try {
      const saved = localStorage.getItem('snowflake_loader_credentials');
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {
      account: 'xy12345.us-east-1',
      user: 'LOADER_ADMIN',
      password: '',
      role: 'ACCOUNTADMIN',
      warehouse: 'COMPUTE_WH',
      database: 'DEMO_DB',
      schema: 'PUBLIC'
    };
  });

  // File Format Configuration State
  const [fileFormat, setFileFormat] = useState({
    name: 'CSV_INGEST_FORMAT',
    type: 'CSV',
    options: {
      delimiter: ',',
      skipHeader: 1,
      quoteChar: '"',
      nullString: '',
      compression: 'AUTO',
      onError: 'CONTINUE'
    }
  });

  // Ingestion Audit History State
  const [ingestionHistory, setIngestionHistory] = useState([
    {
      id: 'ingest-demo-1',
      fileName: 'sales_transactions_2026.csv',
      tableFullPath: 'DEMO_DB.PUBLIC.SALES_TRANSACTIONS',
      rowsParsed: 14500,
      rowsLoaded: 14500,
      errorRows: 0,
      status: 'SUCCESS',
      executedAt: '2026-08-11 10:15:30',
      sql: 'COPY INTO DEMO_DB.PUBLIC.SALES_TRANSACTIONS FROM @DEMO_DB.PUBLIC.INGEST_STAGE/sales_transactions_2026.csv FILE_FORMAT = (FORMAT_NAME = CSV_INGEST_FORMAT) ON_ERROR = CONTINUE;'
    }
  ]);

  // Sync credentials to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('snowflake_loader_credentials', JSON.stringify(credentials));
    } catch (e) {}
  }, [credentials]);

  // Sync theme
  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
  }, [theme]);

  // Check backend server status on mount
  useEffect(() => {
    const checkServerStatus = async () => {
      try {
        const res = await fetch('http://localhost:8001/api/status');
        if (res.ok) {
          const data = await res.json();
          setConnectionStatus(data.snowflake_connected || false);
          if (data.account || data.user) {
            setCredentials(prev => ({
              ...prev,
              account: data.account || prev.account,
              user: data.user || prev.user,
              role: data.role || prev.role,
              warehouse: data.warehouse || prev.warehouse,
              database: data.database || prev.database,
              schema: data.schema || prev.schema
            }));
          }
        }
      } catch (err) {
        console.warn('Backend API server offline at http://localhost:8001');
      }
    };
    checkServerStatus();
  }, []);

  const handleIngestComplete = (newRecord) => {
    setIngestionHistory(prev => [newRecord, ...prev]);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        theme={theme}
        setTheme={setTheme}
        connectionStatus={connectionStatus}
        account={credentials.account}
      />

      {notification && (
        <div style={{ background: 'var(--primary-glow)', borderBottom: '1px solid var(--border-color-glow)', padding: '0.65rem 2rem', textAlign: 'center', color: 'var(--primary)', fontSize: '0.85rem', fontWeight: '600' }}>
          ⚡ {notification}
        </div>
      )}

      <main className="app-container" style={{ flex: 1 }}>
        {activeTab === 'importer' && (
          <FileUploadIngest 
            fileFormat={fileFormat}
            credentials={credentials}
            connectionStatus={connectionStatus}
            setNotification={setNotification}
            setActiveTab={setActiveTab}
            onIngestComplete={handleIngestComplete}
          />
        )}

        {activeTab === 'format' && (
          <FileFormatConfig 
            fileFormat={fileFormat}
            setFileFormat={setFileFormat}
            setNotification={setNotification}
          />
        )}

        {activeTab === 'credentials' && (
          <CredentialsSetup 
            credentials={credentials}
            setCredentials={setCredentials}
            connectionStatus={connectionStatus}
            setConnectionStatus={setConnectionStatus}
            setNotification={setNotification}
          />
        )}

        {activeTab === 'sql' && (
          <SQLPreview 
            fileFormat={fileFormat}
            credentials={credentials}
          />
        )}

        {activeTab === 'history' && (
          <IngestionHistory 
            history={ingestionHistory}
          />
        )}
      </main>
    </div>
  );
}
