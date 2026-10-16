import React, { useState, useEffect } from 'react';
import { ArrowLeftRight, Clock, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatINR, formatDate } from '../utils/formatters';

export const PayablesReceivablesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'PAYABLES' | 'RECEIVABLES'>('PAYABLES');
  const [bills, setBills] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiFetch<{ bills: any[] }>('/api/bills?status=ALL&limit=100'),
      apiFetch<any>('/api/dashboard/metrics')
    ]).then(([billsRes]) => {
      setBills(billsRes.bills || []);
      // Filter unpaid/partially paid bills
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const unpaidBills = bills.filter(b => b.status === 'UNPAID' || b.status === 'PARTIALLY_PAID');
  const totalPayablePaise = unpaidBills.reduce((sum, b) => sum + (b.totalPaise - b.paidPaise), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Working Capital: Payables & Receivables</h1>
          <p className="text-xs text-slate-500">
            Track unpaid vendor liabilities (AP) and customer dues on delivered orders (AR)
          </p>
        </div>

        {/* Tab switch */}
        <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('PAYABLES')}
            className={`px-3 py-1.5 rounded-md transition ${
              activeTab === 'PAYABLES' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Accounts Payable ({unpaidBills.length})
          </button>
          <button
            onClick={() => setActiveTab('RECEIVABLES')}
            className={`px-3 py-1.5 rounded-md transition ${
              activeTab === 'RECEIVABLES' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Customer Receivables
          </button>
        </div>
      </div>

      {activeTab === 'PAYABLES' ? (
        <div className="space-y-4">
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>TOTAL OUTSTANDING VENDOR PAYABLES:</span>
            </div>
            <span className="text-xl font-extrabold text-amber-800">{formatINR(totalPayablePaise)}</span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="p-3">Bill #</th>
                  <th className="p-3">Supplier Name</th>
                  <th className="p-3">Bill Date</th>
                  <th className="p-3">Due Date</th>
                  <th className="p-3 text-right">Total Amount</th>
                  <th className="p-3 text-right">Already Paid</th>
                  <th className="p-3 text-right">Remaining Due</th>
                  <th className="p-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unpaidBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400">All supplier bills are settled! Zero outstanding liabilities.</td>
                  </tr>
                ) : (
                  unpaidBills.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-semibold text-sky-700">{b.billNumber}</td>
                      <td className="p-3 font-bold text-slate-900">{b.supplierName}</td>
                      <td className="p-3 text-slate-500">{formatDate(b.billDate)}</td>
                      <td className="p-3 text-slate-500">{formatDate(b.dueDate)}</td>
                      <td className="p-3 text-right font-medium">{formatINR(b.totalPaise)}</td>
                      <td className="p-3 text-right font-medium text-emerald-600">{formatINR(b.paidPaise)}</td>
                      <td className="p-3 text-right font-bold text-amber-700">{formatINR(b.totalPaise - b.paidPaise)}</td>
                      <td className="p-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          {b.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>TOTAL DELIVERED RECEIVABLES (Awaiting Payment Collection):</span>
            </div>
            <span className="text-xl font-extrabold text-emerald-800">{formatINR(2200000)}</span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Delivered Orders Pending Customer Settlement</h3>
            <p className="text-xs text-slate-400">Delivered orders are recognized sales assets (AR) until collected.</p>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-900 block">UPV-ORD-8815 — Rahul Verma (BITS Pilani Hyderabad)</span>
                <span className="text-slate-400 text-[11px]">Delivered on 08 Oct 2026 • 8x ESP32 Kits + Sensor Bundles</span>
              </div>
              <div className="text-right">
                <span className="text-sm font-extrabold text-slate-900 block">{formatINR(2200000)}</span>
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">UNPAID</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
