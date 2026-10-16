import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  ArrowLeftRight, 
  Wallet, 
  Plus, 
  CheckCircle2, 
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { BankAccount } from '../types';
import { apiFetch, getActiveRole } from '../api/client';
import { formatINR, parseINRToPaise } from '../utils/formatters';

export const BankAccountsPage: React.FC = () => {
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);

  // Internal Transfer Modal State
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [fromAccount, setFromAccount] = useState('');
  const [toAccount, setToAccount] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const userRole = getActiveRole();
  const canMutate = userRole !== 'OPERATIONS_READONLY' && userRole !== 'AUDITOR';

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const res = await apiFetch<{ bankAccounts: BankAccount[] }>('/api/accounts/bank-accounts');
      setBankAccounts(res.bankAccounts || []);
      if (res.bankAccounts?.length >= 2) {
        setFromAccount(res.bankAccounts[0].id);
        setToAccount(res.bankAccounts[1].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTransferError(null);

    const amountPaise = parseINRToPaise(transferAmount);
    if (amountPaise <= 0) {
      setTransferError('Amount must be greater than zero.');
      return;
    }
    if (fromAccount === toAccount) {
      setTransferError('Source and destination accounts must be different.');
      return;
    }

    try {
      setSubmitting(true);
      await apiFetch('/api/payments/transfer', {
        method: 'POST',
        body: JSON.stringify({
          transferDate: new Date().toISOString().split('T')[0],
          fromAccountId: fromAccount,
          toAccountId: toAccount,
          amountPaise,
          referenceNumber: reference || undefined,
          notes: notes || undefined
        })
      });

      setIsTransferModalOpen(false);
      setTransferAmount('');
      setReference('');
      setNotes('');
      fetchAccounts();
    } catch (err: any) {
      setTransferError(err.message || 'Transfer failed');
    } finally {
      setSubmitting(false);
    }
  };

  const totalLiquidCash = bankAccounts.reduce((sum, b) => sum + b.currentBalancePaise, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Bank & Cash Accounts</h1>
          <p className="text-xs text-slate-500">
            Real liquid funds reconciliation & internal transfers without fake income/expense booking
          </p>
        </div>

        <div className="flex items-center gap-3">
          {canMutate && (
            <button
              onClick={() => setIsTransferModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-sky-600 hover:bg-sky-700 rounded-lg shadow-sm transition"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Internal Fund Transfer</span>
            </button>
          )}
        </div>
      </div>

      {/* Total Liquidity Banner */}
      <div className="p-5 bg-slate-900 text-white rounded-xl flex items-center justify-between shadow-md">
        <div>
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider block">Total Liquid Operating Reserves</span>
          <span className="text-2xl font-black text-sky-400">{formatINR(totalLiquidCash)}</span>
        </div>
        <div className="text-right text-xs text-slate-400">
          <span>{bankAccounts.length} Verified Accounts</span>
          <p className="text-[11px] text-emerald-400 mt-0.5">Direct GL Linked</p>
        </div>
      </div>

      {/* Bank Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {bankAccounts.map((account) => (
          <div key={account.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                  {account.accountType}
                </span>
                <h3 className="text-sm font-bold text-slate-900 mt-1.5">{account.accountName}</h3>
                <p className="text-xs text-slate-400">{account.bankName} • {account.accountNumberMasked}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-sky-50 text-sky-600">
                <Building2 className="w-5 h-5" />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <span className="text-[11px] font-semibold text-slate-500 uppercase block">Current Balance</span>
              <span className="text-xl font-extrabold text-slate-900">{formatINR(account.currentBalancePaise)}</span>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center justify-between">
              <span>GL: {account.glAccountName || 'Bank Asset A/c'}</span>
              <span className="text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Active
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Internal Transfer Modal */}
      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Internal Account Transfer</h3>
            <p className="text-slate-500 text-[11px]">
              Transfers shift balances between UpVolt accounts. Zero revenue or expense impact is created.
            </p>

            {transferError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>{transferError}</span>
              </div>
            )}

            <form onSubmit={handleTransfer} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">From Source Account</label>
                <select
                  value={fromAccount}
                  onChange={(e) => setFromAccount(e.target.value)}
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
                <label className="block font-bold text-slate-700 mb-1">To Destination Account</label>
                <select
                  value={toAccount}
                  onChange={(e) => setToAccount(e.target.value)}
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
                <label className="block font-bold text-slate-700 mb-1">Transfer Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Reference / UTR #</label>
                <input
                  type="text"
                  placeholder="e.g. IMPS/HDFC-ICICI/OCT"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Internal Note</label>
                <input
                  type="text"
                  placeholder="e.g. Monthly GST reserve transfer"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-3 py-1.5 rounded text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg disabled:opacity-50"
                >
                  {submitting ? 'Transferring...' : 'Execute Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
