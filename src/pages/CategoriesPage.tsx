import React, { useState, useEffect } from 'react';
import { Layers, Plus, CheckCircle, RefreshCw } from 'lucide-react';
import { apiFetch, getActiveRole } from '../api/client';

export const CategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<any[]>([]);
  const [subcategories, setSubcategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');

  const userRole = getActiveRole();
  const canManage = userRole === 'CFO_ADMIN' || userRole === 'FINANCE_STAFF';

  const fetchCats = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<any>('/api/categories');
      setCategories(res.categories || []);
      setSubcategories(res.subcategories || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCats();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;

    try {
      await apiFetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ code, name, description })
      });
      setIsModalOpen(false);
      setName('');
      setCode('');
      setDescription('');
      fetchCats();
    } catch (err: any) {
      alert(err.message || 'Failed to create category');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Expense Categories & Cost Centers</h1>
          <p className="text-xs text-slate-500">
            Define classification tags and link them to General Ledger chart of accounts
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Category</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-3 text-center py-12 text-slate-400 text-xs">Loading categories...</div>
        ) : (
          categories.map((c) => {
            const subs = subcategories.filter(s => s.categoryId === c.id);
            return (
              <div key={c.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 font-mono text-[10px] font-bold">
                    {c.code}
                  </span>
                  <span className="text-emerald-600 font-semibold text-[10px] flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Active
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{c.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{c.description || 'Standard cost allocation'}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">GL Account: </span>
                  <span>{c.defaultAccountName || 'General Expense (acc-6100)'}</span>
                </div>

                {subs.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Subcategories:</span>
                    <div className="flex flex-wrap gap-1">
                      {subs.map(s => (
                        <span key={s.id} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px]">
                          {s.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Add Expense Category</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Category Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. LOGISTICS, PACKAGING"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg uppercase"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Courier & Freight Remittances"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Cost purpose..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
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
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
