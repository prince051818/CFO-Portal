import React, { useState, useEffect } from 'react';
import { 
  Database, 
  Download, 
  Upload, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldCheck, 
  FileCode, 
  Table, 
  RefreshCw,
  HardDrive,
  Key,
  Layers
} from 'lucide-react';
import { apiFetch, getActiveRole } from '../api/client';

export const DatabasePage: React.FC = () => {
  const [stats, setStats] = useState<any | null>(null);
  const [tables, setTables] = useState<any[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('accounts');
  const [tableData, setTableData] = useState<{ rows: any[]; totalCount: number } | null>(null);
  const [schemaSql, setSchemaSql] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'BROWSE' | 'SCHEMA'>('BROWSE');
  const [loading, setLoading] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);

  const userRole = getActiveRole();
  const canBackup = userRole === 'CFO_ADMIN' || userRole === 'FOUNDER_MANAGEMENT';

  const fetchStatsAndTables = async () => {
    try {
      setLoading(true);
      const [statsRes, tablesRes] = await Promise.all([
        apiFetch<any>('/api/database/stats'),
        apiFetch<{ tables: any[] }>('/api/database/tables')
      ]);
      setStats(statsRes);
      setTables(tablesRes.tables || []);
      if (tablesRes.tables?.length > 0 && !selectedTable) {
        setSelectedTable(tablesRes.tables[0].name);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTableRows = async (tableName: string) => {
    try {
      setLoadingRows(true);
      const data = await apiFetch<any>(`/api/database/tables/${tableName}?limit=50`);
      setTableData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRows(false);
    }
  };

  const fetchSchemaSql = async () => {
    try {
      const res = await apiFetch<{ sql: string }>('/api/database/schema-sql');
      setSchemaSql(res.sql);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchStatsAndTables();
    fetchSchemaSql();
  }, []);

  useEffect(() => {
    if (selectedTable) {
      fetchTableRows(selectedTable);
    }
  }, [selectedTable]);

  const handleDownloadBackup = () => {
    window.location.href = '/api/database/backup';
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm('Warning: Restoring a database file will replace the current data state. Do you want to proceed?')) {
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      setRestoring(true);
      setRestoreMsg(null);
      const res = await apiFetch<any>('/api/database/restore', {
        method: 'POST',
        body: formData
      });
      setRestoreMsg(res.message || 'Database restored successfully.');
      fetchStatsAndTables();
      if (selectedTable) fetchTableRows(selectedTable);
    } catch (err: any) {
      alert(err.message || 'Failed to restore database');
    } finally {
      setRestoring(false);
    }
  };

  const currentTableMeta = tables.find(t => t.name === selectedTable);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Database className="w-5 h-5 text-sky-600" />
            <span>Relational Database Management & Storage</span>
          </h1>
          <p className="text-xs text-slate-500">
            Real-time SQLite database inspection, integrity checks, live table explorer, and disaster recovery
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canBackup && (
            <>
              <button
                onClick={handleDownloadBackup}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition"
                title="Download full SQLite database binary snapshot"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Database (.db)</span>
              </button>

              <label className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{restoring ? 'Restoring...' : 'Restore from Backup'}</span>
                <input type="file" accept=".db,.sqlite" onChange={handleRestoreBackup} className="hidden" disabled={restoring} />
              </label>
            </>
          )}

          <button
            onClick={() => {
              fetchStatsAndTables();
              if (selectedTable) fetchTableRows(selectedTable);
            }}
            className="p-2 text-slate-500 hover:text-slate-900 bg-slate-50 border border-slate-200 rounded-lg"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {restoreMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{restoreMsg}</span>
        </div>
      )}

      {/* Database Diagnostic Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase block">Engine & Architecture</span>
            <div className="text-base font-bold text-slate-900 flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-sky-600" />
              <span>SQLite (node:sqlite)</span>
            </div>
            <p className="text-[11px] text-slate-500">ACID Transactions • Zero-Latency</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase block">Database File Size</span>
            <div className="text-base font-bold text-slate-900">
              {stats.fileSizeFormatted}
            </div>
            <p className="text-[11px] text-slate-500 font-mono truncate">{stats.dbPath}</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase block">Integrity Check</span>
            <div className="text-base font-bold text-emerald-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span className="capitalize">{stats.integrityStatus} (Healthy)</span>
            </div>
            <p className="text-[11px] text-slate-500">Foreign Keys: <strong>{stats.foreignKeysEnabled ? 'ENFORCED' : 'OFF'}</strong></p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase block">Total Schema Entities</span>
            <div className="text-base font-bold text-purple-900">
              {stats.tablesCount} Relational Tables
            </div>
            <p className="text-[11px] text-slate-500">Journal Mode: <strong>{stats.journalMode}</strong></p>
          </div>
        </div>
      )}

      {/* Main Content: Table Explorer vs Schema DDL */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Sub Navigation Bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-200 bg-slate-50 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('BROWSE')}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === 'BROWSE' ? 'bg-white text-slate-900 shadow-xs border border-slate-200' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Interactive Table Explorer
            </button>
            <button
              onClick={() => setActiveTab('SCHEMA')}
              className={`px-3 py-1.5 rounded-lg transition ${
                activeTab === 'SCHEMA' ? 'bg-white text-slate-900 shadow-xs border border-slate-200' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              SQL DDL Schema
            </button>
          </div>

          <span className="text-slate-400 font-mono text-[11px]">
            {activeTab === 'BROWSE' ? `${tables.length} tables registered` : 'schema.sql'}
          </span>
        </div>

        {activeTab === 'BROWSE' ? (
          <div className="grid grid-cols-1 md:grid-cols-12 min-h-[500px]">
            {/* Table Sidebar (3 cols) */}
            <div className="md:col-span-3 border-r border-slate-200 p-3 bg-slate-50/50 space-y-1 max-h-[600px] overflow-y-auto">
              <span className="text-[10px] font-bold text-slate-400 uppercase px-2 mb-1 block">Relational Tables</span>
              {tables.map(t => (
                <button
                  key={t.name}
                  onClick={() => setSelectedTable(t.name)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                    selectedTable === t.name
                      ? 'bg-sky-600 text-white font-bold shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{t.name}</span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                    selectedTable === t.name ? 'bg-sky-700 text-white' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {t.rowCount}
                  </span>
                </button>
              ))}
            </div>

            {/* Table Records Grid (9 cols) */}
            <div className="md:col-span-9 p-5 space-y-4 overflow-x-auto">
              {currentTableMeta && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm font-mono flex items-center gap-2">
                      <Table className="w-4 h-4 text-sky-600" />
                      <span>{currentTableMeta.name}</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {currentTableMeta.columns.length} columns defined • {tableData?.totalCount || 0} total records
                    </p>
                  </div>

                  {/* Schema Badges */}
                  <div className="flex flex-wrap gap-1 text-[10px]">
                    {currentTableMeta.columns.slice(0, 5).map((col: any) => (
                      <span key={col.name} className="px-2 py-0.5 bg-slate-100 rounded text-slate-600 font-mono">
                        {col.name} ({col.type})
                      </span>
                    ))}
                    {currentTableMeta.columns.length > 5 && (
                      <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-400">
                        +{currentTableMeta.columns.length - 5} more
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Raw Data Table */}
              <div className="overflow-x-auto max-h-[460px] border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] sticky top-0 border-b border-slate-200">
                    <tr>
                      {currentTableMeta?.columns.map((c: any) => (
                        <th key={c.name} className="p-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1 font-mono">
                            {c.pk && <Key className="w-3 h-3 text-amber-500" />}
                            <span>{c.name}</span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 font-mono text-[11px]">
                    {loadingRows ? (
                      <tr>
                        <td colSpan={currentTableMeta?.columns.length || 5} className="p-8 text-center text-slate-400">
                          Querying table records...
                        </td>
                      </tr>
                    ) : tableData?.rows.length === 0 ? (
                      <tr>
                        <td colSpan={currentTableMeta?.columns.length || 5} className="p-8 text-center text-slate-400">
                          Table is currently empty (0 records).
                        </td>
                      </tr>
                    ) : (
                      tableData?.rows.map((row: any, rIdx: number) => (
                        <tr key={rIdx} className="hover:bg-slate-50 transition">
                          {currentTableMeta?.columns.map((c: any) => (
                            <td key={c.name} className="p-2.5 whitespace-nowrap truncate max-w-xs">
                              {row[c.name] === null ? (
                                <span className="text-slate-300 italic">null</span>
                              ) : typeof row[c.name] === 'object' ? (
                                JSON.stringify(row[c.name])
                              ) : (
                                String(row[c.name])
                              )}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 bg-slate-950 text-slate-200 overflow-x-auto max-h-[600px] font-mono text-xs leading-relaxed">
            <pre>{schemaSql || '-- Loading schema definition...'}</pre>
          </div>
        )}
      </div>
    </div>
  );
};
