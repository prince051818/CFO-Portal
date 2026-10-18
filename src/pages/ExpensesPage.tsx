import React, { useState, useEffect } from 'react';
import { 
  Receipt, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  Eye, 
  Edit3,
  Trash2,
  RotateCcw, 
  CheckCircle, 
  Clock, 
  AlertCircle,
  Paperclip,
  Check,
  X,
  CreditCard
} from 'lucide-react';
import { BillAndExpense } from '../types';
import { apiFetch, getActiveRole } from '../api/client';
import { formatINR, formatDate, parseINRToPaise } from '../utils/formatters';
import { ExpenseFormModal } from './ExpenseFormModal';

export const ExpensesPage: React.FC = () => {
  const [bills, setBills] = useState<BillAndExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [billToEdit, setBillToEdit] = useState<BillAndExpense | null>(null);
  const [billToDelete, setBillToDelete] = useState<BillAndExpense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedBill, setSelectedBill] = useState<BillAndExpense | null>(null);

  // Settlement payment modal state
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleBankId, setSettleBankId] = useState('');
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'NEFT_RTGS' | 'UPI' | 'NET_BANKING' | 'CHEQUE'>('NEFT_RTGS');
  const [refNumber, setRefNumber] = useState('');

  // Reversal state
  const [isReverseModalOpen, setIsReverseModalOpen] = useState(false);
  const [reversalReason, setReversalReason] = useState('');

  // File upload state
  const [uploadingFile, setUploadingFile] = useState(false);
  const [attachments, setAttachments] = useState<any[]>([]);

  const userRole = getActiveRole();
  const canMutate = userRole !== 'OPERATIONS_READONLY' && userRole !== 'AUDITOR';
  const canReverse = userRole === 'CFO_ADMIN' || userRole === 'FOUNDER_MANAGEMENT';

  const fetchBills = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<{ bills: BillAndExpense[] }>(
        `/api/bills?status=${statusFilter}&search=${encodeURIComponent(search)}`
      );
      setBills(res.bills || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, [statusFilter, search]);

  useEffect(() => {
    apiFetch<{ bankAccounts: any[] }>('/api/accounts/bank-accounts')
      .then(res => {
        setBankAccounts(res.bankAccounts || []);
        if (res.bankAccounts?.length > 0) {
          setSettleBankId(res.bankAccounts[0].id);
        }
      })
      .catch(console.error);
  }, []);

  const openBillDetail = async (billId: string) => {
    try {
      const b = await apiFetch<BillAndExpense>(`/api/bills/${billId}`);
      setSelectedBill(b);

      const attRes = await apiFetch<{ attachments: any[] }>(`/api/attachments/BILL/${billId}`);
      setAttachments(attRes.attachments || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSettlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBill) return;

    const amountPaise = parseINRToPaise(settleAmount);
    if (amountPaise <= 0) return;

    try {
      await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          paymentDate: new Date().toISOString().split('T')[0],
          paymentType: 'SUPPLIER_PAYMENT',
          amountPaise,
          paymentMethod,
          bankAccountId: settleBankId,
          referenceNumber: refNumber || undefined,
          notes: `Settlement for ${selectedBill.billNumber} (${selectedBill.supplierName})`,
          allocations: [{ billId: selectedBill.id, amountPaise }]
        })
      });

      setIsSettleModalOpen(false);
      fetchBills();
      openBillDetail(selectedBill.id);
    } catch (err: any) {
      alert(err.message || 'Payment settlement failed');
    }
  };

  const handleReverseBill = async () => {
    if (!selectedBill || !reversalReason.trim()) return;
    try {
      await apiFetch(`/api/bills/${selectedBill.id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: reversalReason })
      });
      setIsReverseModalOpen(false);
      setReversalReason('');
      fetchBills();
      openBillDetail(selectedBill.id);
    } catch (err: any) {
      alert(err.message || 'Reversal failed');
    }
  };

  const handleDeleteBill = async () => {
    if (!billToDelete) return;
    try {
      setDeleting(true);
      await apiFetch(`/api/bills/${billToDelete.id}?cascade=true`, { method: 'DELETE' });
      const deletedId = billToDelete.id;
      setBillToDelete(null);
      if (selectedBill?.id === deletedId) {
        setSelectedBill(null);
      }
      fetchBills();
    } catch (err: any) {
      alert(err.message || 'Failed to delete expense record');
    } finally {
      setDeleting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedBill) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('entityType', 'BILL');
    formData.append('entityId', selectedBill.id);

    try {
      setUploadingFile(true);
      await apiFetch('/api/attachments/upload', {
        method: 'POST',
        body: formData
      });
      const attRes = await apiFetch<{ attachments: any[] }>(`/api/attachments/BILL/${selectedBill.id}`);
      setAttachments(attRes.attachments || []);
    } catch (err: any) {
      alert(err.message || 'File upload failed');
    } finally {
      setUploadingFile(false);
    }
  };

  const exportCSV = () => {
    const headers = ['Bill Number', 'Supplier', 'Bill Date', 'Due Date', 'Status', 'Subtotal', 'Tax', 'Total', 'Paid'];
    const rows = bills.map(b => [
      b.billNumber,
      `"${b.supplierName.replace(/"/g, '""')}"`,
      b.billDate,
      b.dueDate,
      b.status,
      (b.subtotalPaise / 100).toFixed(2),
      (b.taxPaise / 100).toFixed(2),
      (b.totalPaise / 100).toFixed(2),
      (b.paidPaise / 100).toFixed(2)
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `upvolt_bills_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Expenses & Supplier Bills</h1>
          <p className="text-xs text-slate-500">
            Record supplier payables, multi-split expenses, and settle payments without double counting costs
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {canMutate && (
            <button
              onClick={() => {
                setBillToEdit(null);
                setIsCreateModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Record Expense / Bill</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Status Filter Tabs */}
        <div className="flex items-center bg-white p-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 w-full sm:w-auto overflow-x-auto">
          {['ALL', 'UNPAID', 'PARTIALLY_PAID', 'PAID', 'REVERSED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md transition ${
                statusFilter === st ? 'bg-sky-600 text-white shadow-xs' : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search supplier, bill #, note..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Dense Financial Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Bill #</th>
                <th className="py-3.5 px-4">Supplier / Payee & Mention</th>
                <th className="py-3.5 px-4">Expense Date</th>
                <th className="py-3.5 px-4">Due Date</th>
                <th className="py-3.5 px-4 text-right">Total Amount</th>
                <th className="py-3.5 px-4 text-right">Paid Amount</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-center">Approval</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">Loading bills...</td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No expense or bill records found matching criteria.
                  </td>
                </tr>
              ) : (
                bills.map((bill) => (
                  <tr key={bill.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 font-mono font-semibold text-sky-700">
                      {bill.billNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{bill.supplierName}</div>
                      {bill.notes ? (
                        <div className="text-[11px] text-slate-500 truncate max-w-xs flex items-center gap-1.5 mt-0.5" title={bill.notes}>
                          <span className="px-1.5 py-0.2 rounded bg-sky-50 text-sky-700 font-semibold text-[9px] uppercase border border-sky-200 flex-shrink-0">
                            Mention
                          </span>
                          <span className="truncate text-slate-600">{bill.notes}</span>
                        </div>
                      ) : null}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">
                      {formatDate(bill.billDate)}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {formatDate(bill.dueDate)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900">
                      {formatINR(bill.totalPaise)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-emerald-600">
                      {formatINR(bill.paidPaise)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        bill.status === 'PAID' ? 'bg-emerald-100 text-emerald-800' :
                        bill.status === 'PARTIALLY_PAID' ? 'bg-amber-100 text-amber-800' :
                        bill.status === 'REVERSED' ? 'bg-rose-100 text-rose-800' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {bill.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        bill.approvalStatus === 'APPROVED' ? 'bg-sky-100 text-sky-800' :
                        bill.approvalStatus === 'REJECTED' ? 'bg-red-100 text-red-800' :
                        'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {bill.approvalStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => openBillDetail(bill.id)}
                        className="p-1 text-slate-500 hover:text-sky-600 hover:bg-slate-100 rounded inline-flex items-center"
                        title="View Detail & Settlements"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {canMutate && !bill.isReversed && (
                        <button
                          onClick={() => {
                            setBillToEdit(bill);
                            setIsCreateModalOpen(true);
                          }}
                          className="p-1 text-slate-500 hover:text-sky-600 hover:bg-slate-100 rounded ml-1.5 inline-flex items-center"
                          title="Edit Expense Mention, Date & Details"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {canMutate && (
                        <button
                          onClick={() => setBillToDelete(bill)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded ml-1.5 inline-flex items-center"
                          title="Delete Expense Record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bill Detail Drawer / Modal */}
      {selectedBill && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">{selectedBill.billNumber} — {selectedBill.supplierName}</h2>
                <p className="text-xs text-slate-400">Expense Date: {formatDate(selectedBill.billDate)} • Due: {formatDate(selectedBill.dueDate)}</p>
              </div>
              <button onClick={() => setSelectedBill(null)} className="p-1 rounded text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto text-xs">
              {/* Status and Total overview */}
              <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                <div>
                  <span className="text-[11px] text-slate-500 font-medium block">Total Recognized</span>
                  <span className="text-base font-bold text-slate-900">{formatINR(selectedBill.totalPaise)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 font-medium block">Settled (Paid)</span>
                  <span className="text-base font-bold text-emerald-600">{formatINR(selectedBill.paidPaise)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 font-medium block">Balance Outstanding</span>
                  <span className="text-base font-bold text-amber-600">
                    {formatINR(selectedBill.totalPaise - selectedBill.paidPaise)}
                  </span>
                </div>
              </div>

              {/* Expense Mention / Notes Card */}
              <div className="p-3 bg-sky-50/50 rounded-xl border border-sky-100">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-sky-950 uppercase tracking-wide">Expense Mention / Notes</span>
                  <span className="text-[10px] text-sky-600 font-medium">Expense Date: {formatDate(selectedBill.billDate)}</span>
                </div>
                <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {selectedBill.notes || 'No mention or notes recorded for this expense.'}
                </p>
              </div>

              {selectedBill.isReversed && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    <span>This bill has been REVERSED</span>
                  </div>
                  <p className="mt-1 text-[11px]">Reason: {selectedBill.reversalReason || 'No reason provided'}</p>
                </div>
              )}

              {/* Line Item Splits */}
              <div>
                <h4 className="font-bold text-slate-900 uppercase text-[11px] mb-2">Expense Line Splits</h4>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] uppercase font-bold">
                      <tr>
                        <th className="p-2.5">Category</th>
                        <th className="p-2.5">Description</th>
                        <th className="p-2.5 text-right">Tax (GST)</th>
                        <th className="p-2.5 text-right">Net Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedBill.splits?.map((split) => (
                        <tr key={split.id}>
                          <td className="p-2.5 font-semibold text-slate-900">{split.categoryName || split.categoryId}</td>
                          <td className="p-2.5 text-slate-600">{split.description}</td>
                          <td className="p-2.5 text-right text-slate-500">{formatINR(split.taxPaise)}</td>
                          <td className="p-2.5 text-right font-bold text-slate-900">{formatINR(split.amountPaise)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Attachments (Receipts & Delivery Challans) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-900 uppercase text-[11px]">Receipt & Invoice Attachments</h4>
                  {canMutate && (
                    <label className="flex items-center gap-1 text-[11px] font-bold text-sky-600 hover:text-sky-700 bg-sky-50 px-2.5 py-1 rounded cursor-pointer">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>{uploadingFile ? 'Uploading...' : 'Upload File'}</span>
                      <input type="file" onChange={handleFileUpload} className="hidden" />
                    </label>
                  )}
                </div>

                <div className="space-y-1.5">
                  {attachments.length === 0 ? (
                    <p className="text-slate-400 text-[11px]">No receipt attachment uploaded yet.</p>
                  ) : (
                    attachments.map(att => (
                      <div key={att.id} className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200">
                        <span className="font-medium text-slate-700 truncate">{att.originalName}</span>
                        <a
                          href={`/api/attachments/download/${att.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-600 font-bold hover:underline"
                        >
                          View / Download
                        </a>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  {canReverse && !selectedBill.isReversed && selectedBill.paidPaise === 0 && (
                    <button
                      onClick={() => setIsReverseModalOpen(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded text-rose-700 bg-rose-50 hover:bg-rose-100 font-semibold border border-rose-200 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reverse Bill</span>
                    </button>
                  )}
                  {canMutate && !selectedBill.isReversed && (
                    <button
                      onClick={() => {
                        setBillToEdit(selectedBill);
                        setIsCreateModalOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-lg font-bold border border-sky-200 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Mention & Date</span>
                    </button>
                  )}
                  {canMutate && (
                    <button
                      onClick={() => setBillToDelete(selectedBill)}
                      className="flex items-center gap-1.5 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg font-bold border border-rose-200 transition"
                      title="Delete this expense record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {canMutate && selectedBill.status !== 'PAID' && !selectedBill.isReversed && (
                    <button
                      onClick={() => {
                        setSettleAmount(((selectedBill.totalPaise - selectedBill.paidPaise) / 100).toFixed(2));
                        setIsSettleModalOpen(true);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-sm transition"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Settle / Record Payment</span>
                    </button>
                  )}
                  <button
                    onClick={() => setSelectedBill(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settle Payment Modal */}
      {isSettleModalOpen && selectedBill && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Record Payment Disbursement</h3>
            <p className="text-slate-500 text-[11px]">
              Settling {selectedBill.billNumber} ({selectedBill.supplierName}). Deducts bank cash without double-booking expense.
            </p>

            <form onSubmit={handleSettlePayment} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Disbursement Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Paid From Bank Account</label>
                <select
                  value={settleBankId}
                  onChange={(e) => setSettleBankId(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                >
                  {bankAccounts.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bankName} - {b.accountName} (Bal: {formatINR(b.currentBalancePaise)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="NEFT_RTGS">NEFT / RTGS</option>
                  <option value="UPI">UPI</option>
                  <option value="NET_BANKING">Net Banking</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">UTR / Bank Reference #</label>
                <input
                  type="text"
                  placeholder="e.g. HDFC26100123"
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsSettleModalOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg"
                >
                  Confirm Settlement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reverse Bill Modal */}
      {isReverseModalOpen && selectedBill && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-rose-700">Confirm Reversal of Bill</h3>
            <p className="text-slate-600">
              This will post an offsetting double-entry journal reversal for <strong>{selectedBill.billNumber}</strong> ({formatINR(selectedBill.totalPaise)}).
            </p>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Mandatory Reversal Reason</label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Vendor issued credit note, duplicate bill recorded by mistake, invoice canceled"
                value={reversalReason}
                onChange={(e) => setReversalReason(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setIsReverseModalOpen(false)}
                className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={handleReverseBill}
                disabled={!reversalReason.trim()}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg disabled:opacity-50"
              >
                Confirm Reversal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Bill Confirmation Modal */}
      {billToDelete && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-1">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Delete Expense Record?</h3>
              <p className="text-slate-600 text-xs mt-1">
                Are you sure you want to delete <strong>{billToDelete.billNumber}</strong> ({billToDelete.supplierName}) for {formatINR(billToDelete.totalPaise)}?
              </p>
            </div>

            {billToDelete.paidPaise > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px] leading-relaxed">
                <strong>Notice:</strong> This record has {formatINR(billToDelete.paidPaise)} in settled payments. Deleting this bill will also cancel those payment records and restore your bank balance.
              </div>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 text-[11px]">
              This will permanently remove this expense, its category splits, and its double-entry journal entry from the ledger.
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setBillToDelete(null)}
                className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteBill}
                disabled={deleting}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-lg shadow-sm transition disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Yes, Delete Expense'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expense Creation & Edit Modal */}
      <ExpenseFormModal
        isOpen={isCreateModalOpen}
        billToEdit={billToEdit}
        onClose={() => {
          setIsCreateModalOpen(false);
          setBillToEdit(null);
        }}
        onSuccess={() => {
          fetchBills();
          if (selectedBill) {
            openBillDetail(selectedBill.id);
          }
        }}
      />
    </div>
  );
};
