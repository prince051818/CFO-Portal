import React, { useState, useEffect } from 'react';
import { 
  Banknote, 
  ArrowDownLeft, 
  ArrowUpRight, 
  CheckCircle2, 
  RefreshCw,
  Printer,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatINR } from '../utils/formatters';

interface CashFlowPageProps {
  period: string;
}

export const CashFlowPage: React.FC<CashFlowPageProps> = ({ period }) => {
  const [cashFlow, setCashFlow] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchCashFlow = async () => {
    try {
      setLoading(true);
      const data = await apiFetch<any>(`/api/reports/cash-flow?period=${period}`);
      setCashFlow(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCashFlow();
  }, [period]);

  if (loading || !cashFlow) {
    return (
      <div className="flex flex-col items-center justify-center h-80 space-y-3">
        <RefreshCw className="w-8 h-8 text-sky-600 animate-spin" />
        <p className="text-xs font-semibold text-slate-500">Reconciling cash movements & ledger balances...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Statement of Cash Flows</h1>
          <p className="text-xs text-slate-500">
            Period: {cashFlow.period.startDate} to {cashFlow.period.endDate} • Direct Cash Reconciliation
          </p>
        </div>

        <div className="flex items-center gap-3">
          {cashFlow.isReconciled && (
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-lg border border-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Cash Reconciled (100% Balanced)</span>
            </div>
          )}

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Statement</span>
          </button>
        </div>
      </div>

      {/* Cash Flow Statement Box */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6 max-w-4xl mx-auto">
        <div className="text-center border-b border-slate-200 pb-5">
          <h2 className="text-base font-extrabold text-slate-900">UpVolt Technologies Private Limited</h2>
          <p className="text-xs text-slate-500 font-medium">Statement of Cash Flows (Direct Method)</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Focuses purely on actual liquid cash movements through verified accounts</p>
        </div>

        {/* Opening Cash */}
        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
          <div>
            <span className="font-bold text-slate-700 uppercase tracking-wide block">Opening Liquid Cash Balance</span>
            <span className="text-[11px] text-slate-400">At the start of selected period</span>
          </div>
          <span className="text-base font-bold text-slate-900">{formatINR(cashFlow.openingCashPaise)}</span>
        </div>

        {/* 1. Operating Activities */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 uppercase tracking-wide border-b border-slate-200 pb-1">
            <span>I. Cash Flows from Operating Activities</span>
            <span>Amount (₹)</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 pl-4">
            <div className="flex items-center justify-between py-1">
              <span>Cash received from delivered order settlements</span>
              <span className="font-medium text-emerald-600">+{formatINR(cashFlow.operatingActivities.customerCollectionsPaise)}</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span>Cash paid to suppliers and operating vendors</span>
              <span className="font-medium text-rose-600">{formatINR(cashFlow.operatingActivities.supplierDisbursementsPaise)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 font-bold text-slate-900 border-t border-slate-100">
              <span>Net Cash from Operating Activities</span>
              <span className={cashFlow.operatingActivities.netOperatingCashFlowPaise >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                {formatINR(cashFlow.operatingActivities.netOperatingCashFlowPaise)}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Investing Activities */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 uppercase tracking-wide border-b border-slate-200 pb-1">
            <span>II. Cash Flows from Investing Activities</span>
            <span>Amount (₹)</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 pl-4">
            <div className="flex items-center justify-between py-1">
              <span>Purchase of Lab Equipment & Long-term Fixed Assets</span>
              <span className="font-medium text-slate-500">₹0.00</span>
            </div>
            <div className="flex items-center justify-between py-1.5 font-bold text-slate-900 border-t border-slate-100">
              <span>Net Cash used in Investing Activities</span>
              <span>₹0.00</span>
            </div>
          </div>
        </div>

        {/* 3. Financing Activities */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 uppercase tracking-wide border-b border-slate-200 pb-1">
            <span>III. Cash Flows from Financing Activities</span>
            <span>Amount (₹)</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 pl-4">
            <div className="flex items-center justify-between py-1">
              <span>Founder / Owner Capital Infusion & Equity</span>
              <span className="font-medium text-emerald-600">+{formatINR(cashFlow.financingActivities.ownerContributionsPaise)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 font-bold text-slate-900 border-t border-slate-100">
              <span>Net Cash from Financing Activities</span>
              <span>{formatINR(cashFlow.financingActivities.netFinancingCashFlowPaise)}</span>
            </div>
          </div>
        </div>

        {/* Net Change */}
        <div className="p-3.5 bg-slate-100 rounded-xl flex items-center justify-between text-xs font-bold text-slate-900">
          <span>NET CHANGE IN CASH FOR PERIOD (I + II + III)</span>
          <span className="text-base">{formatINR(cashFlow.netChangeInCashPaise)}</span>
        </div>

        {/* Closing Cash */}
        <div className="p-4 bg-sky-950 text-white rounded-xl flex items-center justify-between shadow-md">
          <div>
            <span className="font-extrabold text-base block">CLOSING CASH & BANK BALANCE</span>
            <span className="text-sky-300 text-xs">Verified against bank records</span>
          </div>
          <span className="text-2xl font-black text-sky-400">{formatINR(cashFlow.closingCashPaise)}</span>
        </div>

        {/* Accounting Clarifications */}
        <div className="text-[11px] text-slate-400 pt-3 border-t border-slate-100 space-y-1">
          <p>• Critical: Profit is not cash. Delivered orders only enter cash flow when payment is actually settled into bank accounts.</p>
          <p>• Internal transfers between UpVolt bank accounts are non-operational balance shifts and do not create revenue or expense.</p>
        </div>
      </div>
    </div>
  );
};
