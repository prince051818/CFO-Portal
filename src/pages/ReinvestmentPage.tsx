import React, { useState, useEffect } from 'react';
import { 
  PieChart as PieChartIcon, 
  Plus, 
  Target, 
  CheckCircle2, 
  Link as LinkIcon, 
  RotateCcw, 
  RefreshCw,
  AlertCircle,
  HelpCircle,
  Clock
} from 'lucide-react';
import { ReinvestmentProject } from '../types';
import { apiFetch, getActiveRole } from '../api/client';
import { formatINR, formatDate, parseINRToPaise } from '../utils/formatters';

export const ReinvestmentPage: React.FC = () => {
  const [projects, setProjects] = useState<ReinvestmentProject[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Project State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<any>('NEW_INVENTORY_FUNDING');
  const [plannedRupees, setPlannedRupees] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [owner, setOwner] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Link Spend State
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [bills, setBills] = useState<any[]>([]);
  const [selectedBillId, setSelectedBillId] = useState('');
  const [linkAmountRupees, setLinkAmountRupees] = useState('');
  const [linkMemo, setLinkMemo] = useState('');

  const userRole = getActiveRole();
  const canManage = userRole === 'CFO_ADMIN' || userRole === 'FOUNDER_MANAGEMENT';

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<{ projects: ReinvestmentProject[] }>('/api/reinvestment/projects');
      setProjects(res.projects || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
    apiFetch<{ bills: any[] }>('/api/bills?limit=50').then(res => setBills(res.bills || [])).catch(console.error);
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const plannedPaise = parseINRToPaise(plannedRupees);
    if (!name.trim() || plannedPaise <= 0) return;

    try {
      setSubmitting(true);
      await apiFetch('/api/reinvestment/projects', {
        method: 'POST',
        body: JSON.stringify({
          name,
          category,
          plannedPaise,
          targetDate: targetDate || new Date(Date.now() + 60 * 86400000).toISOString().split('T')[0],
          owner: owner || 'Operations Lead',
          notes
        })
      });

      setIsCreateOpen(false);
      setName('');
      setPlannedRupees('');
      setNotes('');
      fetchProjects();
    } catch (err: any) {
      alert(err.message || 'Failed to create reinvestment project');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLinkSpend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId) return;
    const amountPaise = parseINRToPaise(linkAmountRupees);
    if (amountPaise <= 0) return;

    try {
      await apiFetch(`/api/reinvestment/projects/${selectedProjectId}/link-spend`, {
        method: 'POST',
        body: JSON.stringify({
          billId: selectedBillId || undefined,
          linkedAmountPaise: amountPaise,
          memo: linkMemo || 'Linked spending to reinvestment project'
        })
      });

      setIsLinkOpen(false);
      setSelectedProjectId(null);
      setLinkAmountRupees('');
      setLinkMemo('');
      fetchProjects();
    } catch (err: any) {
      alert(err.message || 'Failed to link spending');
    }
  };

  const handleReleaseAllocation = async (projectId: string) => {
    const reason = prompt('Please enter the reason for releasing unspent allocation back to the pool:');
    if (!reason || reason.trim().length === 0) return;

    try {
      await apiFetch(`/api/reinvestment/projects/${projectId}/release`, {
        method: 'POST',
        body: JSON.stringify({ reason })
      });
      fetchProjects();
    } catch (err: any) {
      alert(err.message || 'Failed to release allocation');
    }
  };

  const totalPlanned = projects.reduce((sum, p) => sum + p.plannedPaise, 0);
  const totalApproved = projects.reduce((sum, p) => sum + p.approvedPaise, 0);
  const totalSpent = projects.reduce((sum, p) => sum + p.spentPaise, 0);
  const totalRemaining = projects.reduce((sum, p) => sum + p.remainingPaise, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Profit Allocation & Reinvestment</h1>
          <p className="text-xs text-slate-500">
            Allocate retained earnings for inventory funding, lab gear, and growth without creating false expenses
          </p>
        </div>

        {canManage && (
          <button
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Reinvestment Project</span>
          </button>
        )}
      </div>

      {/* Reinvestment Fund Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">Total Planned Pool</span>
          <span className="text-xl font-extrabold text-slate-900 mt-1 block">{formatINR(totalPlanned)}</span>
          <span className="text-[11px] text-slate-400">Target allocation cap</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-purple-600 uppercase block">Approved Allocation</span>
          <span className="text-xl font-extrabold text-purple-900 mt-1 block">{formatINR(totalApproved)}</span>
          <span className="text-[11px] text-slate-400">Authorized by CFO/Founder</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-emerald-600 uppercase block">Actually Spent</span>
          <span className="text-xl font-extrabold text-emerald-700 mt-1 block">{formatINR(totalSpent)}</span>
          <span className="text-[11px] text-slate-400">Linked to verified records</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-[11px] font-bold text-sky-600 uppercase block">Remaining Unspent</span>
          <span className="text-xl font-extrabold text-sky-700 mt-1 block">{formatINR(totalRemaining)}</span>
          <span className="text-[11px] text-slate-400">Available for project use</span>
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-3 text-center py-12 text-slate-400 text-xs">Loading projects...</div>
        ) : projects.length === 0 ? (
          <div className="col-span-3 text-center py-12 text-slate-400 text-xs">No reinvestment projects configured.</div>
        ) : (
          projects.map((proj) => {
            const percentSpent = proj.approvedPaise > 0 ? Math.round((proj.spentPaise / proj.approvedPaise) * 100) : 0;
            return (
              <div key={proj.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                      {proj.category.replace(/_/g, ' ')}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      proj.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'
                    }`}>
                      {proj.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm leading-tight">{proj.name}</h3>
                  <p className="text-[11px] text-slate-400">Lead: {proj.owner} • Target: {formatDate(proj.targetDate)}</p>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Utilization:</span>
                    <span className="font-bold text-slate-800">{percentSpent}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div 
                      className="bg-purple-600 h-full rounded-full transition-all"
                      style={{ width: `${Math.min(100, percentSpent)}%` }}
                    ></div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] pt-1">
                    <span className="text-slate-400">Spent: <strong>{formatINR(proj.spentPaise)}</strong></span>
                    <span className="text-slate-600 font-bold">Remaining: {formatINR(proj.remainingPaise)}</span>
                  </div>
                </div>

                {/* Card Actions */}
                {canManage && proj.status !== 'COMPLETED' && (
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                    <button
                      onClick={() => {
                        setSelectedProjectId(proj.id);
                        setIsLinkOpen(true);
                      }}
                      className="flex items-center gap-1 font-bold text-purple-600 hover:text-purple-700"
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                      <span>Link Spend</span>
                    </button>

                    {proj.remainingPaise > 0 && (
                      <button
                        onClick={() => handleReleaseAllocation(proj.id)}
                        className="text-[11px] font-semibold text-slate-400 hover:text-rose-600"
                        title="Release remaining unspent allocation back to general retained pool"
                      >
                        Release Unspent
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Link Spend Modal */}
      {isLinkOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Attribute Spend to Reinvestment Project</h3>
            <p className="text-slate-500 text-[11px]">
              Links an existing bill or expense to track budget consumption without duplicating costs on the P&L.
            </p>

            <form onSubmit={handleLinkSpend} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Recorded Bill / Expense</label>
                <select
                  value={selectedBillId}
                  onChange={(e) => {
                    setSelectedBillId(e.target.value);
                    const b = bills.find(x => x.id === e.target.value);
                    if (b) setLinkAmountRupees((b.totalPaise / 100).toFixed(2));
                  }}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Choose an existing bill...</option>
                  {bills.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.billNumber} — {b.supplierName} ({formatINR(b.totalPaise)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount to Attribute (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={linkAmountRupees}
                  onChange={(e) => setLinkAmountRupees(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Memo / Purpose</label>
                <input
                  type="text"
                  placeholder="e.g. Sourcing batch for student kit production"
                  value={linkMemo}
                  onChange={(e) => setLinkMemo(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsLinkOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-lg"
                >
                  Confirm Attribute
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Project Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Create Reinvestment Project</h3>
            <p className="text-slate-500 text-[11px]">
              Set up a dedicated growth or inventory initiative funded from retained earnings.
            </p>

            <form onSubmit={handleCreateProject} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Project Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bulk Raspberry Pi Sourcing Pool"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="NEW_INVENTORY_FUNDING">New Inventory Funding</option>
                  <option value="MARKETING_SCALE">Marketing & Outreach Scale</option>
                  <option value="WEBSITE_TECH">Website & Technology Platform</option>
                  <option value="TOOLS_LAB_EQUIPMENT">Tools & Lab Equipment</option>
                  <option value="HIRING_STIPENDS">Hiring & Intern Stipends</option>
                  <option value="EDUCATION_CAMPUS_PARTNERSHIPS">Campus Partnerships</option>
                  <option value="CONTINGENCY_RESERVE">Contingency Reserve</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Planned Allocation (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={plannedRupees}
                  onChange={(e) => setPlannedRupees(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Project Lead / Owner</label>
                <input
                  type="text"
                  placeholder="e.g. Priya Patel (Co-Founder)"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Completion Date</label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
