import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, 
  Upload, 
  CheckCircle2, 
  AlertTriangle, 
  Download, 
  RefreshCw, 
  ShieldCheck, 
  History,
  FileCheck,
  Info
} from 'lucide-react';
import { apiFetch, getActiveRole } from '../api/client';
import { formatINR, formatDate } from '../utils/formatters';

export const SalesImportPage: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<any | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [commitResult, setCommitResult] = useState<any | null>(null);
  const [pastBatches, setPastBatches] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);

  const userRole = getActiveRole();
  const canMutate = userRole !== 'OPERATIONS_READONLY' && userRole !== 'AUDITOR';

  const fetchBatches = async () => {
    try {
      const res = await apiFetch<{ batches: any[] }>('/api/imports/batches');
      setPastBatches(res.batches || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setError(null);
    setCommitResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      setLoadingPreview(true);
      const res = await apiFetch<any>('/api/imports/preview', {
        method: 'POST',
        body: formData
      });
      setPreviewData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to preview file');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleCommit = async () => {
    if (!previewData || !previewData.validRows || previewData.validRows.length === 0) return;

    try {
      setCommitting(true);
      setError(null);
      const res = await apiFetch<any>('/api/imports/commit', {
        method: 'POST',
        body: JSON.stringify({
          fileName: previewData.fileName,
          rows: previewData.validRows
        })
      });

      setCommitResult(res);
      setPreviewData(null);
      setSelectedFile(null);
      fetchBatches();
    } catch (err: any) {
      setError(err.message || 'Failed to commit imported records');
    } finally {
      setCommitting(false);
    }
  };

  const downloadSampleTemplate = () => {
    const csvContent = 
`Order ID,Order Date,Customer Name,Delivery Status,Payment Status,Gross Sales,Discount,Tax,Net Sales,Cost of Goods Sold
UPV-ORD-9001,2026-10-14,Rohan Das (IIT Bombay Robotics),DELIVERED,PAID,4200.00,200.00,610.17,4000.00,2100.00
UPV-ORD-9002,2026-10-15,Swati Nair (MIT Manipal IoT Club),DELIVERED,PAID,1850.00,0.00,282.20,1850.00,950.00
UPV-ORD-9003,2026-10-16,Varun Gupta (SRM Chennai),DELIVERED,UNPAID,3500.00,100.00,518.64,3400.00,1800.00`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'upvolt_orders_import_sample_template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Sales Data & Inventory Sync</h1>
          <p className="text-xs text-slate-500">
            Import delivered customer orders & COGS from existing UpVolt portal without re-entering inventory
          </p>
        </div>

        <button
          onClick={downloadSampleTemplate}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Sample CSV Template</span>
        </button>
      </div>

      {/* Info notice about source of truth */}
      <div className="p-4 rounded-xl bg-slate-900 text-slate-200 text-xs flex items-start gap-3 shadow-sm">
        <Info className="w-5 h-5 text-sky-400 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-white">Idempotent Synchronization Engine</div>
          <p className="text-slate-400">
            External Order IDs serve as idempotency keys. Any order previously imported will be flagged and excluded from double-booking. Cost of goods sold is directly captured from delivered facts.
          </p>
        </div>
      </div>

      {/* Upload Zone */}
      {canMutate && (
        <div className="bg-white p-6 rounded-xl border border-dashed border-slate-300 text-center hover:border-sky-500 transition">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-12 h-12 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center mx-auto">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Upload Order & Delivery Export</p>
              <p className="text-xs text-slate-400 mt-0.5">Supports CSV or Microsoft Excel (.xlsx) from existing portal</p>
            </div>
            <label className="inline-block px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-lg cursor-pointer shadow-sm transition">
              <span>{loadingPreview ? 'Analyzing File...' : 'Select File to Preview'}</span>
              <input 
                type="file" 
                accept=".csv, .xlsx, .xls" 
                onChange={handleFileSelect} 
                className="hidden" 
                disabled={loadingPreview}
              />
            </label>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {commitResult && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-1">
          <div className="font-bold flex items-center gap-2 text-sm text-emerald-800">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>Import Batch Committed Successfully!</span>
          </div>
          <p>
            Batch ID: <strong className="font-mono">{commitResult.batchId}</strong> • 
            Successfully inserted <strong>{commitResult.successfulRecords}</strong> orders. 
            Skipped <strong>{commitResult.skippedRecords}</strong> existing records.
          </p>
        </div>
      )}

      {/* Preview Section */}
      {previewData && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Preview: {previewData.fileName}</h2>
              <p className="text-xs text-slate-500">
                Found {previewData.totalRows} records • {previewData.validRows.length} valid for import • {previewData.duplicates.length} duplicate conflicts
              </p>
            </div>

            <button
              onClick={handleCommit}
              disabled={committing || previewData.validRows.length === 0}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition disabled:opacity-50"
            >
              {committing ? 'Synchronizing...' : `Commit ${previewData.validRows.length} Orders`}
            </button>
          </div>

          {/* Duplicates Warning */}
          {previewData.duplicates.length > 0 && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
              <span className="font-bold">Notice on Duplicates:</span> {previewData.duplicates.length} order IDs already exist in the CFO ledger and will be skipped to preserve idempotency.
            </div>
          )}

          {/* Preview Table */}
          <div className="overflow-x-auto max-h-72">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] sticky top-0">
                <tr>
                  <th className="p-2.5">Order ID</th>
                  <th className="p-2.5">Date</th>
                  <th className="p-2.5">Customer</th>
                  <th className="p-2.5">Delivery</th>
                  <th className="p-2.5 text-right">Net Sales</th>
                  <th className="p-2.5 text-right">Inventory COGS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewData.validRows.slice(0, 10).map((row: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono text-sky-700 font-semibold">{row.externalOrderId}</td>
                    <td className="p-2.5 text-slate-600">{row.orderDate}</td>
                    <td className="p-2.5 font-medium text-slate-900">{row.customerName}</td>
                    <td className="p-2.5">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        {row.deliveryStatus}
                      </span>
                    </td>
                    <td className="p-2.5 text-right font-bold text-slate-900">{formatINR(row.netSalesPaise)}</td>
                    <td className="p-2.5 text-right font-medium text-amber-700">{formatINR(row.cogsPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Historical Import Batches */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-5 space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-500" />
          <span>Historical Import Batches</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
              <tr>
                <th className="p-2.5">Batch ID</th>
                <th className="p-2.5">Imported At</th>
                <th className="p-2.5">File Name</th>
                <th className="p-2.5 text-right">Total Records</th>
                <th className="p-2.5 text-right">Successful</th>
                <th className="p-2.5 text-right">Skipped</th>
                <th className="p-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pastBatches.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-400">No import batches recorded yet.</td>
                </tr>
              ) : (
                pastBatches.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono text-sky-700 font-semibold">{b.id}</td>
                    <td className="p-2.5 text-slate-500">{formatDate(b.importedAt)}</td>
                    <td className="p-2.5 font-medium text-slate-900">{b.fileName}</td>
                    <td className="p-2.5 text-right font-medium">{b.totalRecords}</td>
                    <td className="p-2.5 text-right font-bold text-emerald-600">{b.successfulRecords}</td>
                    <td className="p-2.5 text-right text-slate-400">{b.skippedRecords}</td>
                    <td className="p-2.5 text-center">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        VERIFIED
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
