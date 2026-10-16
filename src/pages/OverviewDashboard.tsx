import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  Wallet, 
  Receipt, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowUpRight, 
  ArrowDownRight, 
  RefreshCw,
  PieChart as PieChartIcon,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { DashboardMetrics } from '../types';
import { apiFetch } from '../api/client';
import { formatINR, formatDate } from '../utils/formatters';

interface OverviewDashboardProps {
  period: string;
  onNavigateTab: (tab: string) => void;
}

const COLORS = ['#0284c7', '#0d9488', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b', '#10b981'];

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({ period, onNavigateTab }) => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMetrics = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiFetch<DashboardMetrics>(`/api/dashboard/metrics?period=${period}`);
      setMetrics(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch executive dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, [period]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 space-y-4">
        <RefreshCw className="w-8 h-8 text-sky-600 animate-spin" />
        <p className="text-sm font-medium text-slate-500">Loading UpVolt financial ledger facts...</p>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700">
        <div className="flex items-center gap-2 font-semibold">
          <AlertTriangle className="w-5 h-5 text-red-600" />
          <span>Error loading financial data</span>
        </div>
        <p className="mt-1 text-sm">{error}</p>
        <button
          onClick={fetchMetrics}
          className="mt-3 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-semibold hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Banner / Data Freshness */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Executive Finance Overview</h1>
          <p className="text-xs text-slate-500">
            Source of Truth: Double-entry journal & external order portal facts for {metrics.periodLabel}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Delivered Orders: <strong>{metrics.dataFreshness.totalDeliveredOrders}</strong></span>
          </div>
          <button
            onClick={fetchMetrics}
            className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-3 py-1.5 rounded-lg border border-sky-200 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Net Revenue */}
        <div 
          onClick={() => onNavigateTab('pnl')}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-sky-300 hover:shadow-md transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Net Sales Revenue</span>
            <div className="p-2 rounded-lg bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white transition">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(metrics.revenuePaise)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>COGS: {formatINR(metrics.cogsPaise)}</span>
            <span className="text-sky-600 font-semibold group-hover:underline flex items-center">
              P&L View <ChevronRight className="w-3 h-3 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Gross Profit */}
        <div 
          onClick={() => onNavigateTab('pnl')}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-emerald-300 hover:shadow-md transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gross Profit</span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {formatINR(metrics.grossProfitPaise)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>Gross Margin: <strong className="text-emerald-600">{metrics.grossMarginPercentage}%</strong></span>
            <span className="text-emerald-600 font-semibold group-hover:underline flex items-center">
              Breakdown <ChevronRight className="w-3 h-3 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Operating Expenses */}
        <div 
          onClick={() => onNavigateTab('expenses')}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-amber-300 hover:shadow-md transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Operating Expenses</span>
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700">
            {formatINR(metrics.operatingExpensesPaise)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>Excludes Asset Purchases</span>
            <span className="text-amber-600 font-semibold group-hover:underline flex items-center">
              Bills List <ChevronRight className="w-3 h-3 ml-0.5" />
            </span>
          </div>
        </div>

        {/* Net Operating Profit */}
        <div 
          onClick={() => onNavigateTab('pnl')}
          className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-indigo-300 hover:shadow-md transition cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Net Operating Profit</span>
            <div className={`p-2 rounded-lg ${metrics.netOperatingProfitPaise >= 0 ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600'}`}>
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className={`mt-2 text-2xl font-extrabold ${metrics.netOperatingProfitPaise >= 0 ? 'text-indigo-900' : 'text-rose-600'}`}>
            {formatINR(metrics.netOperatingProfitPaise)}
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>Net Margin: <strong>{metrics.netProfitMarginPercentage}%</strong></span>
            <span className="text-indigo-600 font-semibold group-hover:underline flex items-center">
              Reconcile <ChevronRight className="w-3 h-3 ml-0.5" />
            </span>
          </div>
        </div>
      </div>

      {/* Secondary Financial Metrics: Cash, Payables, Receivables, Reinvestment */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Real Cash Balance */}
        <div 
          onClick={() => onNavigateTab('accounts')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 text-slate-500 text-xs font-bold">
            <Wallet className="w-4 h-4 text-sky-600" />
            <span>TOTAL CASH IN BANKS</span>
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatINR(metrics.totalCashBalancePaise)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Across HDFC, ICICI & Petty Cash</p>
        </div>

        {/* Accounts Payable */}
        <div 
          onClick={() => onNavigateTab('payables-receivables')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 text-slate-500 text-xs font-bold">
            <Clock className="w-4 h-4 text-amber-500" />
            <span>ACCOUNTS PAYABLE (BILLS)</span>
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatINR(metrics.accountsPayablePaise)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Unsettled supplier invoices</p>
        </div>

        {/* Accounts Receivable */}
        <div 
          onClick={() => onNavigateTab('payables-receivables')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 text-slate-500 text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            <span>ACCOUNTS RECEIVABLE</span>
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatINR(metrics.accountsReceivablePaise)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Delivered orders pending settlement</p>
        </div>

        {/* Reinvestment Fund */}
        <div 
          onClick={() => onNavigateTab('reinvestment')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center gap-2 text-slate-500 text-xs font-bold">
            <PieChartIcon className="w-4 h-4 text-purple-500" />
            <span>REINVESTMENT POOL</span>
          </div>
          <div className="mt-1 text-xl font-bold text-purple-900">
            {formatINR(metrics.reinvestment.totalApprovedPaise)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Spent: {formatINR(metrics.reinvestment.totalSpentPaise)} | Rem: {formatINR(metrics.reinvestment.totalRemainingPaise)}
          </p>
        </div>
      </div>

      {/* Charts Section: Monthly Trend & Expense Category Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Area Chart (2 Cols) */}
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">6-Month Financial Trajectory</h2>
              <p className="text-xs text-slate-400">Revenue, Operating Expenses & Net Margin trends</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-sky-600">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500"></span> Revenue
              </span>
              <span className="flex items-center gap-1.5 text-amber-600">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Expenses
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.monthlyTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={11} 
                  tickLine={false}
                  tickFormatter={(val) => `₹${val / 100000}L`} 
                />
                <Tooltip 
                  formatter={(val: number) => [formatINR(val), '']}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="revenuePaise" name="Revenue" stroke="#0284c7" strokeWidth={2} fillOpacity={1} fill="url(#colorRev)" />
                <Area type="monotone" dataKey="expensesPaise" name="Expenses" stroke="#f59e0b" strokeWidth={2} fillOpacity={1} fill="url(#colorExp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Category Donut Breakdown (1 Col) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Operating Cost Distribution</h2>
            <p className="text-xs text-slate-400">Recognized expenses by business function</p>
            <div className="h-44 mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.categoryBreakdown}
                    dataKey="amountPaise"
                    nameKey="categoryName"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={65}
                    paddingAngle={3}
                  >
                    {metrics.categoryBreakdown.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val: number) => [formatINR(val), 'Amount']}
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="space-y-1.5 mt-2 overflow-y-auto max-h-36 pr-1">
            {metrics.categoryBreakdown.slice(0, 4).map((c, i) => (
              <div key={c.categoryId} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 truncate text-slate-600">
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }}></span>
                  <span className="truncate">{c.categoryName}</span>
                </span>
                <span className="font-semibold text-slate-900 flex-shrink-0">{c.percentage}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Actionable Insights: Upcoming Bills & Budget Warnings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Bills Widget */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Upcoming & Overdue Payables</h2>
              <p className="text-xs text-slate-400">Supplier bills awaiting settlement</p>
            </div>
            <button
              onClick={() => onNavigateTab('expenses')}
              className="text-xs font-semibold text-sky-600 hover:text-sky-800"
            >
              View All Bills
            </button>
          </div>

          <div className="space-y-3">
            {metrics.upcomingBills.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No outstanding bills due for settlement.</p>
            ) : (
              metrics.upcomingBills.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{bill.supplierName}</div>
                    <div className="text-slate-400 text-[11px]">{bill.billNumber} • Due {formatDate(bill.dueDate)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-slate-900">{formatINR(bill.remainingPaise)}</div>
                    {bill.isOverdue ? (
                      <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-semibold text-[10px]">Overdue</span>
                    ) : (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 font-semibold text-[10px]">Pending</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Budget Health Warnings */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Budget Health & Variance</h2>
              <p className="text-xs text-slate-400">Monthly limits and threshold warnings</p>
            </div>
            <button
              onClick={() => onNavigateTab('budgets')}
              className="text-xs font-semibold text-sky-600 hover:text-sky-800"
            >
              Adjust Limits
            </button>
          </div>

          <div className="space-y-3">
            {metrics.budgetAlerts.map((b, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{b.categoryName}</span>
                  <span className="text-slate-500 text-[11px]">
                    {formatINR(b.spentPaise)} / {formatINR(b.budgetPaise)} ({b.percentageUsed}%)
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all ${
                      b.status === 'EXCEEDED' ? 'bg-red-500' : b.status === 'WARNING' ? 'bg-amber-500' : 'bg-sky-500'
                    }`}
                    style={{ width: `${Math.min(100, b.percentageUsed)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
