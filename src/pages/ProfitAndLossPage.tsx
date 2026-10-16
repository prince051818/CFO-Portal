import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  Download, 
  Printer, 
  HelpCircle, 
  RefreshCw,
  Layers,
  ChevronDown
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatINR } from '../utils/formatters';

interface ProfitAndLossPageProps {
  period: string;
}

export const ProfitAndLossPage: React.FC<ProfitAndLossPageProps> = ({ period }) => {
  const [basis, setBasis] = useState<'ACCRUAL' | 'CASH'>('ACCRUAL');
  const [pnlData, setPnlData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchPnl = async () => {
    try {
      setLoading(true);
      const data = await apiFetch<any>(`/api/reports/profit-and-loss?period=${period}&basis=${basis}`);
      setPnlData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPnl();
  }, [period, basis]);

  if (loading || !pnlData) {
    return (
      <div className="flex flex-col items-center justify-center h-80 space-y-3">
        <RefreshCw className="w-8 h-8 text-sky-600 animate-spin" />
        <p className="text-xs font-semibold text-slate-500">Calculating Profit & Loss statement...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Basis Toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Statement of Profit & Loss</h1>
          <p className="text-xs text-slate-500">
            Period: {pnlData.period.startDate} to {pnlData.period.endDate} • Currency: INR (₹)
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Basis Toggle */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setBasis('ACCRUAL')}
              className={`px-3 py-1.5 rounded-md transition ${
                basis === 'ACCRUAL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Accrual Basis
            </button>
            <button
              onClick={() => setBasis('CASH')}
              className={`px-3 py-1.5 rounded-md transition ${
                basis === 'CASH' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Cash Basis
            </button>
          </div>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Formal P&L Statement Layout */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6 max-w-4xl mx-auto">
        <div className="text-center border-b border-slate-200 pb-5">
          <h2 className="text-base font-extrabold text-slate-900">UpVolt Technologies Private Limited</h2>
          <p className="text-xs text-slate-500 font-medium">Income Statement ({basis} Accounting Method)</p>
          <p className="text-[11px] text-slate-400 mt-0.5">All monetary figures in Indian Rupees (₹)</p>
        </div>

        {/* 1. Operating Revenue */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 uppercase tracking-wide border-b border-slate-200 pb-1">
            <span>I. Operating Revenue</span>
            <span>Amount (₹)</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 pl-4">
            <div className="flex items-center justify-between py-1">
              <span>Gross Component Sales</span>
              <span className="font-medium">{formatINR(pnlData.revenue.grossSalesPaise)}</span>
            </div>
            <div className="flex items-center justify-between py-1 text-rose-600">
              <span>Less: Sales Discounts & Returns</span>
              <span>({formatINR(pnlData.revenue.discountPaise)})</span>
            </div>
            <div className="flex items-center justify-between py-1.5 font-bold text-slate-900 border-t border-slate-100">
              <span>Net Sales Revenue (A)</span>
              <span>{formatINR(pnlData.revenue.netSalesPaise)}</span>
            </div>
          </div>
        </div>

        {/* 2. Cost of Goods Sold */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 uppercase tracking-wide border-b border-slate-200 pb-1">
            <span>II. Cost of Goods Sold (COGS)</span>
            <span>Amount (₹)</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 pl-4">
            <div className="flex items-center justify-between py-1">
              <span>Electronic Component Purchase Cost (Delivered facts)</span>
              <span className="font-medium">{formatINR(pnlData.costOfGoodsSold.componentsCostPaise)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 font-bold text-slate-900 border-t border-slate-100">
              <span>Total Cost of Goods Sold (B)</span>
              <span>{formatINR(pnlData.costOfGoodsSold.totalCogsPaise)}</span>
            </div>
          </div>
        </div>

        {/* GROSS PROFIT */}
        <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between text-xs">
          <div>
            <span className="font-extrabold text-emerald-950 text-sm block">GROSS PROFIT (A - B)</span>
            <span className="text-emerald-700 text-[11px]">Gross Margin: {pnlData.grossProfitMargin}</span>
          </div>
          <span className="text-lg font-extrabold text-emerald-800">{formatINR(pnlData.grossProfitPaise)}</span>
        </div>

        {/* 3. Operating Expenses */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900 uppercase tracking-wide border-b border-slate-200 pb-1">
            <span>III. Operating Expenses</span>
            <span>Amount (₹)</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 pl-4">
            {pnlData.operatingExpenses.map((exp: any) => (
              <div key={exp.categoryId} className="flex items-center justify-between py-1">
                <span>{exp.categoryName}</span>
                <span className="font-medium">{formatINR(exp.amountPaise)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between py-1.5 font-bold text-slate-900 border-t border-slate-100">
              <span>Total Operating Expenses (C)</span>
              <span>{formatINR(pnlData.totalOperatingExpensesPaise)}</span>
            </div>
          </div>
        </div>

        {/* OPERATING PROFIT (EBITDA) */}
        <div className="p-3 bg-slate-100 rounded-xl flex items-center justify-between text-xs font-bold text-slate-900">
          <span>OPERATING PROFIT (Gross Profit - C)</span>
          <span className="text-base">{formatINR(pnlData.operatingProfitPaise)}</span>
        </div>

        {/* Tax Provision */}
        <div className="flex items-center justify-between text-xs text-slate-600 pl-4">
          <span>Estimated Income Tax Provision (15% applicable rate)</span>
          <span className="font-medium text-rose-600">({formatINR(pnlData.taxProvisionPaise)})</span>
        </div>

        {/* NET PROFIT */}
        <div className="p-4 bg-sky-950 text-white rounded-xl flex items-center justify-between shadow-md">
          <div>
            <span className="font-extrabold text-base block">NET PROFIT AFTER TAX</span>
            <span className="text-sky-300 text-xs">Net Margin: {pnlData.netProfitMargin}</span>
          </div>
          <span className="text-2xl font-black text-sky-400">{formatINR(pnlData.netProfitPaise)}</span>
        </div>

        <div className="text-[11px] text-slate-400 pt-3 border-t border-slate-100 space-y-1">
          <p>
            • Note: Operating expenses exclude inventory purchases (which are balance sheet assets until goods are sold).
          </p>
          <p>
            • Note: Profit allocation to reinvestment reserves is an equity movement, not a P&L expense deduction.
          </p>
        </div>
      </div>
    </div>
  );
};
