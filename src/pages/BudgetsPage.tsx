import React, { useState, useEffect } from 'react';
import { Target, Plus, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';
import { apiFetch, getActiveRole } from '../api/client';
import { formatINR, parseINRToPaise } from '../utils/formatters';

interface BudgetsPageProps {
  period: string;
}

export const BudgetsPage: React.FC<BudgetsPageProps> = ({ period }) => {
  const [budgets, setBudgets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<any[]>([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [budgetRupees, setBudgetRupees] = useState('');
  const [threshold, setThreshold] = useState('85');

  const userRole = getActiveRole();
  const canManage = userRole === 'CFO_ADMIN' || userRole === 'FOUNDER_MANAGEMENT';

  const fetchBudgets = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<{ budgets: any[] }>(`/api/budgets?period=${period}`);
      setBudgets(res.budgets || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBudgets();
    apiFetch<{ categories: any[] }>('/api/categories')
      .then(res => {
        setCategories(res.categories || []);
        if (res.categories?.length > 0) setSelectedCategory(res.categories[0].id);
      })
      .catch(console.error);
  }, [period]);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = parseINRToPaise(budgetRupees);
    if (!selectedCategory || paise <= 0) return;

    try {
      await apiFetch('/api/budgets', {
        method: 'POST',
        body: JSON.stringify({
          periodMonth: period.substring(0, 7),
          categoryId: selectedCategory,
          budgetPaise: paise,
          alertThresholdPercentage: parseInt(threshold) || 85
        })
      });

      setIsModalOpen(false);
      setBudgetRupees('');
      fetchBudgets();
    } catch (err: any) {
      alert(err.message || 'Failed to save budget limit');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Department Budgets & Spending Limits</h1>
          <p className="text-xs text-slate-500">
            Set and monitor monthly operating spending thresholds for period: {period}
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Set Category Budget</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-3 text-center py-12 text-slate-400 text-xs">Loading budgets...</div>
        ) : budgets.length === 0 ? (
          <div className="col-span-3 text-center py-12 text-slate-400 text-xs">No budgets defined for {period}.</div>
        ) : (
          budgets.map((b) => {
            const percent = b.budgetPaise > 0 ? Math.round((b.spentPaise / b.budgetPaise) * 100) : 0;
            const isExceeded = percent >= 100;
            const isWarning = percent >= b.alertThresholdPercentage && !isExceeded;

            return (
              <div key={b.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm">{b.categoryName}</h3>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    isExceeded ? 'bg-red-100 text-red-800' :
                    isWarning ? 'bg-amber-100 text-amber-800' :
                    'bg-emerald-100 text-emerald-800'
                  }`}>
                    {isExceeded ? 'EXCEEDED' : isWarning ? 'WARNING' : 'HEALTHY'}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Utilization:</span>
                    <span className="font-bold text-slate-800">{percent}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isExceeded ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    ></div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="text-slate-500">Spent: <strong>{formatINR(b.spentPaise)}</strong></span>
                    <span className="text-slate-700 font-bold">Limit: {formatINR(b.budgetPaise)}</span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span>Alert Threshold: {b.alertThresholdPercentage}%</span>
                  <span>Month: {b.periodMonth}</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Set Budget Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Set Monthly Category Budget</h3>
            <p className="text-slate-500 text-[11px]">Configure spending guardrails for {period}.</p>

            <form onSubmit={handleSaveBudget} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Expense Category</label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly Budget Limit (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={budgetRupees}
                  onChange={(e) => setBudgetRupees(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Alert Trigger Threshold (%)</label>
                <input
                  type="number"
                  min="50"
                  max="100"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg"
                >
                  Save Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
