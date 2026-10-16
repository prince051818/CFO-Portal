import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save, ShieldAlert, CheckCircle, RefreshCw } from 'lucide-react';
import { apiFetch, getActiveRole } from '../api/client';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const userRole = getActiveRole();
  const isCFO = userRole === 'CFO_ADMIN';

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const data = await apiFetch<Record<string, string>>('/api/settings');
      setSettings(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleChange = (key: string, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCFO) return;

    try {
      setSaving(true);
      await apiFetch('/api/settings', {
        method: 'POST',
        body: JSON.stringify(settings)
      });
      setSuccessMsg('Company settings and accounting policies updated successfully!');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      alert(err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 space-y-3">
        <RefreshCw className="w-8 h-8 text-sky-600 animate-spin" />
        <p className="text-xs font-semibold text-slate-500">Loading company configuration...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Company Settings & Fiscal Policy</h1>
          <p className="text-xs text-slate-500">
            Configure Indian GST rates, fiscal calendar cycle, and inventory valuation assumptions
          </p>
        </div>

        {!isCFO && (
          <div className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 text-xs font-semibold border border-amber-200 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <span>Only CFO / Admin can modify accounting policies</span>
          </div>
        )}
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide border-b border-slate-100 pb-2">
            Regional & Entity Identity
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Company Legal Name</label>
              <input
                type="text"
                disabled={!isCFO}
                value={settings['company_name'] || ''}
                onChange={(e) => handleChange('company_name', e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Functional Currency</label>
              <input
                type="text"
                disabled
                value="INR (Indian Rupee - ₹)"
                className="w-full p-2 border border-slate-300 rounded-lg bg-slate-50 font-medium text-slate-500"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Standard GST Tax Rate (%)</label>
              <input
                type="number"
                step="0.1"
                disabled={!isCFO}
                value={settings['default_gst_rate'] || '18.0'}
                onChange={(e) => handleChange('default_gst_rate', e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg disabled:bg-slate-50 font-bold"
              />
              <span className="text-[11px] text-slate-400 mt-0.5 block">Configurable standard rate for electronic goods & services</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Indian Fiscal Year Cycle</label>
              <select
                disabled={!isCFO}
                value={settings['fiscal_year_start_month'] || '4'}
                onChange={(e) => handleChange('fiscal_year_start_month', e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg disabled:bg-slate-50 bg-white"
              >
                <option value="4">April 1 – March 31 (Indian Standard)</option>
                <option value="1">January 1 – December 31 (Calendar)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-slate-200">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide border-b border-slate-100 pb-2">
            Accounting Assumptions & Policies
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Primary Reporting Basis</label>
              <select
                disabled={!isCFO}
                value={settings['accounting_basis'] || 'ACCRUAL'}
                onChange={(e) => handleChange('accounting_basis', e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg disabled:bg-slate-50 bg-white"
              >
                <option value="ACCRUAL">Accrual Basis (Expenses recognized upon bill receipt)</option>
                <option value="CASH">Cash Basis (Expenses recognized upon bank settlement)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Inventory Valuation Policy</label>
              <select
                disabled={!isCFO}
                value={settings['inventory_valuation_method'] || 'FIFO'}
                onChange={(e) => handleChange('inventory_valuation_method', e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg disabled:bg-slate-50 bg-white"
              >
                <option value="FIFO">FIFO (First-In, First-Out)</option>
                <option value="WEIGHTED_AVERAGE">Weighted Average Cost</option>
              </select>
            </div>
          </div>
        </div>

        {isCFO && (
          <div className="flex items-center justify-end pt-4 border-t border-slate-200">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-lg shadow-sm transition disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Policies...' : 'Save Settings'}</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
