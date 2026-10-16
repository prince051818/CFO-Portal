import React, { useState, useEffect } from 'react';
import { CheckSquare, Check, X, AlertCircle, RefreshCw } from 'lucide-react';
import { apiFetch, getActiveRole } from '../api/client';
import { formatINR, formatDate } from '../utils/formatters';

export const ApprovalsPage: React.FC = () => {
  const [pendingBills, setPendingBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const userRole = getActiveRole();
  const canApprove = userRole === 'CFO_ADMIN' || userRole === 'FOUNDER_MANAGEMENT';

  const fetchPending = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<{ bills: any[] }>('/api/bills?approvalStatus=PENDING&limit=50');
      setPendingBills(res.bills || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPending();
  }, []);

  const handleApprove = async (billId: string) => {
    try {
      setSubmittingId(billId);
      await apiFetch(`/api/bills/${billId}/approve`, { method: 'POST' });
      fetchPending();
    } catch (err: any) {
      alert(err.message || 'Approval failed');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Expense & Bill Approvals Queue</h1>
          <p className="text-xs text-slate-500">
            Review and authorize supplier bills before disbursement (CFO / Founder authorization required)
          </p>
        </div>

        {!canApprove && (
          <div className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-amber-600" />
            <span>Switch to CFO or Founder role in top header to approve bills</span>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
            <tr>
              <th className="p-3.5">Bill #</th>
              <th className="p-3.5">Supplier / Payee</th>
              <th className="p-3.5">Bill Date</th>
              <th className="p-3.5">Due Date</th>
              <th className="p-3.5">Notes</th>
              <th className="p-3.5 text-right">Total Amount</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">Loading pending approval queue...</td>
              </tr>
            ) : pendingBills.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400">
                  All recorded bills have been reviewed and approved! Queue is clear.
                </td>
              </tr>
            ) : (
              pendingBills.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="p-3.5 font-mono font-semibold text-sky-700">{b.billNumber}</td>
                  <td className="p-3.5 font-bold text-slate-900">{b.supplierName}</td>
                  <td className="p-3.5 text-slate-500">{formatDate(b.billDate)}</td>
                  <td className="p-3.5 text-slate-500">{formatDate(b.dueDate)}</td>
                  <td className="p-3.5 text-slate-600 truncate max-w-xs">{b.notes || '—'}</td>
                  <td className="p-3.5 text-right font-extrabold text-slate-900">{formatINR(b.totalPaise)}</td>
                  <td className="p-3.5 text-right">
                    {canApprove ? (
                      <button
                        onClick={() => handleApprove(b.id)}
                        disabled={submittingId === b.id}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition disabled:opacity-50 flex items-center gap-1 ml-auto"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{submittingId === b.id ? 'Approving...' : 'Approve Bill'}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400 font-medium">Pending Approval</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
