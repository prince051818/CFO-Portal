import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, AlertCircle, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../api/client';
import { formatINR, parseINRToPaise } from '../utils/formatters';

interface ExpenseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  billToEdit?: any | null;
}

interface SplitItem {
  categoryId: string;
  subcategory: string;
  description: string;
  amountRupees: string;
  taxRupees: string;
  projectId: string;
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({ isOpen, onClose, onSuccess, billToEdit }) => {
  const [supplierName, setSupplierName] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<'MONTHLY' | 'QUARTERLY' | 'YEARLY'>('MONTHLY');

  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);

  const [splits, setSplits] = useState<SplitItem[]>([
    { categoryId: '', subcategory: '', description: '', amountRupees: '', taxRupees: '', projectId: '' }
  ]);

  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      apiFetch<{ categories: Array<{ id: string; name: string }> }>('/api/categories')
        .then(res => {
          setCategories(res.categories || []);
          if (!billToEdit && res.categories?.length > 0 && !splits[0]?.categoryId) {
            setSplits([{ ...splits[0], categoryId: res.categories[0].id }]);
          }
        })
        .catch(console.error);

      apiFetch<{ projects: Array<{ id: string; name: string }> }>('/api/reinvestment/projects')
        .then(res => setProjects(res.projects || []))
        .catch(console.error);

      if (billToEdit) {
        setSupplierName(billToEdit.supplierName || '');
        setBillNumber(billToEdit.billNumber || '');
        setBillDate(billToEdit.billDate || new Date().toISOString().split('T')[0]);
        setDueDate(billToEdit.dueDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
        setNotes(billToEdit.notes || '');
        setIsRecurring(Boolean(billToEdit.isRecurring));
        setRecurringFrequency(billToEdit.recurringFrequency || 'MONTHLY');
        if (billToEdit.splits && billToEdit.splits.length > 0) {
          setSplits(billToEdit.splits.map((s: any) => ({
            categoryId: s.categoryId,
            subcategory: s.subcategory || '',
            description: s.description || '',
            amountRupees: (s.amountPaise / 100).toFixed(2),
            taxRupees: (s.taxPaise / 100).toFixed(2),
            projectId: s.projectId || ''
          })));
        }
      } else {
        setSupplierName('');
        setBillNumber('');
        setBillDate(new Date().toISOString().split('T')[0]);
        setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
        setNotes('');
        setIsRecurring(false);
        setRecurringFrequency('MONTHLY');
        setSplits([
          { categoryId: '', subcategory: '', description: '', amountRupees: '', taxRupees: '', projectId: '' }
        ]);
      }
      setDuplicateWarning(null);
      setError(null);
    }
  }, [isOpen, billToEdit]);

  // Check duplicate bills on blur
  const checkDuplicate = async () => {
    const totalPaise = splits.reduce((sum, s) => sum + parseINRToPaise(s.amountRupees) + parseINRToPaise(s.taxRupees), 0);
    if (!supplierName.trim() || totalPaise <= 0) return;

    try {
      const res = await apiFetch<{ duplicates: Array<{ billNumber: string; totalPaise: number; billDate: string }> }>(
        `/api/bills/check-duplicate?supplierName=${encodeURIComponent(supplierName)}&totalPaise=${totalPaise}&billDate=${billDate}`
      );
      if (res.duplicates && res.duplicates.length > 0) {
        setDuplicateWarning(
          `Notice: An existing bill (${res.duplicates[0].billNumber}) of ${formatINR(res.duplicates[0].totalPaise)} was already recorded for ${supplierName} on ${res.duplicates[0].billDate}. Please verify before saving.`
        );
      } else {
        setDuplicateWarning(null);
      }
    } catch {
      // ignore
    }
  };

  const handleAddSplit = () => {
    setSplits([
      ...splits,
      { categoryId: categories[0]?.id || '', subcategory: '', description: '', amountRupees: '', taxRupees: '', projectId: '' }
    ]);
  };

  const handleRemoveSplit = (index: number) => {
    if (splits.length === 1) return;
    setSplits(splits.filter((_, i) => i !== index));
  };

  const handleSplitChange = (index: number, field: keyof SplitItem, value: string) => {
    const newSplits = [...splits];
    newSplits[index][field] = value;

    // Auto-calculate 18% standard GST if amount entered and tax is empty
    if (field === 'amountRupees' && value) {
      const amt = parseFloat(value);
      if (!isNaN(amt) && !newSplits[index].taxRupees) {
        newSplits[index].taxRupees = (amt * 0.18).toFixed(2);
      }
    }

    setSplits(newSplits);
  };

  const totalSubtotalPaise = splits.reduce((sum, s) => sum + parseINRToPaise(s.amountRupees), 0);
  const totalTaxPaise = splits.reduce((sum, s) => sum + parseINRToPaise(s.taxRupees), 0);
  const grandTotalPaise = totalSubtotalPaise + totalTaxPaise;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!supplierName.trim()) {
      setError('Supplier or Payee name is required.');
      return;
    }
    if (grandTotalPaise <= 0) {
      setError('Total bill amount must be greater than zero.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        supplierName,
        billNumber: billNumber || undefined,
        billDate,
        dueDate,
        notes,
        isRecurring,
        recurringFrequency: isRecurring ? recurringFrequency : undefined,
        splits: splits.map(s => ({
          categoryId: s.categoryId,
          subcategory: s.subcategory || undefined,
          description: s.description || `${supplierName} Expense`,
          amountPaise: parseINRToPaise(s.amountRupees),
          taxPaise: parseINRToPaise(s.taxRupees),
          projectId: s.projectId || undefined
        }))
      };

      if (billToEdit) {
        await apiFetch(`/api/bills/${billToEdit.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await apiFetch('/api/bills', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || (billToEdit ? 'Failed to update bill.' : 'Failed to record bill.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">
              {billToEdit ? `Edit Expense & Supplier Bill (${billToEdit.billNumber})` : 'Record Expense & Supplier Bill'}
            </h2>
            <p className="text-xs text-slate-400">
              {billToEdit ? 'Modify expense date, mention notes, supplier, or line items' : 'Post balanced double-entry liability & cost recognition'}
            </p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs font-semibold text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {duplicateWarning && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs font-semibold text-amber-800 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>{duplicateWarning}</span>
            </div>
          )}

          {/* Supplier & Bill Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Supplier / Payee Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Mouser, Delhivery, AWS, Tech Hub"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                onBlur={checkDuplicate}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Bill / Invoice Reference # (Optional)
              </label>
              <input
                type="text"
                placeholder="Auto-generated if empty"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Expense Date (When was expense incurred?) <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                onBlur={checkDuplicate}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Due Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Line Item Splits */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase">Expense Categorization & Splits</h3>
                <p className="text-[11px] text-slate-400">One bill can be split across multiple categories or reinvestment projects</p>
              </div>
              <button
                type="button"
                onClick={handleAddSplit}
                className="flex items-center gap-1 text-xs font-bold text-sky-600 hover:text-sky-700 bg-sky-50 px-2.5 py-1 rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Split Line</span>
              </button>
            </div>

            {splits.map((split, index) => (
              <div key={index} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Category</label>
                    <select
                      value={split.categoryId}
                      onChange={(e) => handleSplitChange(index, 'categoryId', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Subcategory / Tag</label>
                    <input
                      type="text"
                      placeholder="e.g. STM32, Courier, Fuel"
                      value={split.subcategory}
                      onChange={(e) => handleSplitChange(index, 'subcategory', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none"
                    >
                    </input>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Link to Reinvestment Project</label>
                    <select
                      value={split.projectId}
                      onChange={(e) => handleSplitChange(index, 'projectId', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none"
                    >
                      <option value="">None (Standard Opex / Asset)</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Item Description</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 500x ESP32 microcontrollers"
                      value={split.description}
                      onChange={(e) => handleSplitChange(index, 'description', e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Amount (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={split.amountRupees}
                      onChange={(e) => handleSplitChange(index, 'amountRupees', e.target.value)}
                      onBlur={checkDuplicate}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none font-medium"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Tax / GST (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="18% auto"
                      value={split.taxRupees}
                      onChange={(e) => handleSplitChange(index, 'taxRupees', e.target.value)}
                      onBlur={checkDuplicate}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none font-medium"
                    />
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    {splits.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSplit(index)}
                        className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Grand Totals Summary Card */}
          <div className="bg-slate-900 text-white p-4 rounded-xl flex items-center justify-between text-xs">
            <div>
              <span className="text-slate-400">Subtotal: {formatINR(totalSubtotalPaise)}</span>
              <span className="mx-2 text-slate-600">•</span>
              <span className="text-slate-400">Total Tax / GST: {formatINR(totalTaxPaise)}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[11px] font-medium">Grand Total Payable</span>
              <span className="text-lg font-bold text-sky-400">{formatINR(grandTotalPaise)}</span>
            </div>
          </div>

          {/* Notes & Recurring */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Expense Mention / Notes / Remarks
              </label>
              <textarea
                rows={2}
                placeholder="Mention specific purpose, project notes, quotation reference, delivery remarks..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <span className="text-[10px] text-slate-400 block mt-0.5">Reference mention or memo attached to this expense</span>
            </div>

            <div className="flex flex-col justify-center space-y-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <span>Recurring Monthly / Quarterly Expense</span>
              </label>

              {isRecurring && (
                <select
                  value={recurringFrequency}
                  onChange={(e) => setRecurringFrequency(e.target.value as any)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Saving...' : (billToEdit ? 'Save Changes & Update Ledger' : 'Record Bill & Post to Ledger')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
