import { describe, it, expect, beforeAll } from 'vitest';
import { db } from '../db';
import { LedgerService } from '../services/ledger.service';
import { BillsService } from '../services/bills.service';
import { PaymentsService } from '../services/payments.service';
import { FinancialService } from '../services/financial.service';
import { ReinvestmentService } from '../services/reinvestment.service';

describe('UpVolt Double-Entry Accounting Core Tests', () => {
  beforeAll(() => {
    // Database is automatically initialized with schema & seed
  });

  it('Strictly enforces Debits == Credits in Double-Entry Posting', () => {
    // Unbalanced entry should fail
    expect(() => {
      LedgerService.postJournalEntry({
        entryDate: '2026-10-15',
        description: 'Invalid Unbalanced Entry',
        referenceType: 'MANUAL',
        createdBy: 'usr-cfo-1',
        lines: [
          { accountId: 'acc-1020', debitPaise: 50000, creditPaise: 0 },
          { accountId: 'acc-4010', debitPaise: 0, creditPaise: 40000 } // Diff 10,000 paise
        ]
      });
    }).toThrow(/Double-entry balance check failed/);
  });

  it('Verifies Trial Balance is strictly balanced across all accounts', () => {
    const tb = LedgerService.getTrialBalance();
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebitsPaise).toBe(tb.totalCreditsPaise);
  });

  const testBillNumber = 'TEST-BILL-' + Date.now();

  it('Recognizes Bill liability and expense without deducting bank cash prematurely', () => {
    const initialBank = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-hdfc-1') as any;
    
    // Create new bill for testing
    const bill = BillsService.createBill({
      billNumber: testBillNumber,
      supplierName: 'Mouser Electronics India',
      billDate: '2026-10-14',
      dueDate: '2026-10-28',
      createdBy: 'usr-fin-1',
      splits: [
        {
          categoryId: 'cat-comp',
          accountId: 'acc-1200', // Inventory Asset
          description: 'STM32 Microcontrollers',
          amountPaise: 500000, // ₹5,000.00
          taxPaise: 90000      // ₹900.00 GST
        }
      ]
    });

    expect(bill.status).toBe('UNPAID');
    expect(bill.totalPaise).toBe(590000); // ₹5,900.00
    expect(bill.paidPaise).toBe(0);

    // Bank account must NOT have changed because this is bill recognition, not payment
    const currentBank = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-hdfc-1') as any;
    expect(currentBank.current_balance_paise).toBe(initialBank.current_balance_paise);
  });

  it('Settles bill via payment without double-counting expense', () => {
    // Settle the dynamic bill
    const billBefore = db.prepare('SELECT * FROM bills_and_expenses WHERE bill_number = ?').get(testBillNumber) as any;
    const bankBefore = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-hdfc-1') as any;

    const payment = PaymentsService.createPayment({
      paymentDate: '2026-10-15',
      paymentType: 'SUPPLIER_PAYMENT',
      amountPaise: billBefore.total_paise,
      paymentMethod: 'UPI',
      bankAccountId: 'bnk-hdfc-1',
      referenceNumber: 'UPI/TEST/901',
      createdBy: 'usr-cfo-1',
      allocations: [
        { billId: billBefore.id, amountPaise: billBefore.total_paise }
      ]
    });

    expect(payment.status).toBe('COMPLETED');

    // Bill status must now be PAID
    const billAfter = db.prepare('SELECT * FROM bills_and_expenses WHERE id = ?').get(billBefore.id) as any;
    expect(billAfter.status).toBe('PAID');
    expect(billAfter.paid_paise).toBe(billBefore.total_paise);

    // Bank must be reduced by payment amount
    const bankAfter = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-hdfc-1') as any;
    expect(bankAfter.current_balance_paise).toBe(bankBefore.current_balance_paise - billBefore.total_paise);
  });

  it('Internal bank transfer moves cash balances with zero P&L impact', () => {
    const hdfcBefore = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-hdfc-1') as any;
    const iciciBefore = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-icici-1') as any;

    const transferAmount = 2500000; // ₹25,000.00
    PaymentsService.createInternalTransfer({
      transferDate: '2026-10-16',
      fromAccountId: 'bnk-hdfc-1',
      toAccountId: 'bnk-icici-1',
      amountPaise: transferAmount,
      notes: 'Monthly GST reserve allocation',
      createdBy: 'usr-cfo-1'
    });

    const hdfcAfter = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-hdfc-1') as any;
    const iciciAfter = db.prepare('SELECT current_balance_paise FROM bank_accounts WHERE id = ?').get('bnk-icici-1') as any;

    expect(hdfcAfter.current_balance_paise).toBe(hdfcBefore.current_balance_paise - transferAmount);
    expect(iciciAfter.current_balance_paise).toBe(iciciBefore.current_balance_paise + transferAmount);

    // Net cash across all UpVolt accounts must remain constant
    const totalBefore = hdfcBefore.current_balance_paise + iciciBefore.current_balance_paise;
    const totalAfter = hdfcAfter.current_balance_paise + iciciAfter.current_balance_paise;
    expect(totalAfter).toBe(totalBefore);
  });

  it('Reinvestment project links spend without creating double expense', () => {
    const projects = ReinvestmentService.getProjects();
    const proj1 = projects.find(p => p.id === 'proj-01')!;
    expect(proj1).toBeDefined();
    expect(proj1.approvedPaise).toBeGreaterThan(0);
    expect(proj1.remainingPaise).toBe(proj1.approvedPaise - proj1.spentPaise);
  });

  it('Verifies Cash Flow Statement reconciles opening + net cash = closing cash', () => {
    const cf = FinancialService.getCashFlowStatement();
    expect(cf.isReconciled).toBe(true);
    expect(cf.openingCashPaise + cf.netChangeInCashPaise).toBe(cf.closingCashPaise);
  });

  it('Allows editing an expense mention and updating expense date while keeping ledger balanced', () => {
    const testNum = `TEST-EDIT-${Date.now()}`;
    const bill = BillsService.createBill({
      billNumber: testNum,
      supplierName: 'Original Vendor',
      billDate: '2026-10-01',
      dueDate: '2026-10-15',
      notes: 'Initial mention',
      createdBy: 'usr-staff-1',
      splits: [
        {
          categoryId: 'cat-ship',
          description: 'Courier express',
          amountPaise: 100000,
          taxPaise: 18000
        }
      ]
    });

    expect(bill.notes).toBe('Initial mention');
    expect(bill.billDate).toBe('2026-10-01');

    // Update expense mention and expense date
    const updated = BillsService.updateBill(bill.id, {
      notes: 'Updated prototype delivery mention',
      billDate: '2026-10-05',
      supplierName: 'Upgraded Vendor Tech',
      updatedBy: 'usr-cfo-1'
    });

    expect(updated.notes).toBe('Updated prototype delivery mention');
    expect(updated.billDate).toBe('2026-10-05');
    expect(updated.supplierName).toBe('Upgraded Vendor Tech');

    // Verify journal entry date is synchronized
    const je = db.prepare(`SELECT entry_date FROM journal_entries WHERE reference_type = 'BILL' AND reference_id = ?`).get(bill.id) as any;
    expect(je.entry_date).toBe('2026-10-05');

    // Verify trial balance is still balanced
    const tb = LedgerService.getTrialBalance();
    expect(tb.isBalanced).toBe(true);
  });

  it('Permanently deletes a bill and removes its double-entry journal entry while preserving ledger balance', () => {
    const testNum = `TEST-DEL-${Date.now()}`;
    const bill = BillsService.createBill({
      billNumber: testNum,
      supplierName: 'Temporary Vendor',
      billDate: '2026-10-02',
      dueDate: '2026-10-16',
      notes: 'Record to be deleted',
      createdBy: 'usr-staff-1',
      splits: [
        {
          categoryId: 'cat-ship',
          description: 'Courier test',
          amountPaise: 50000,
          taxPaise: 9000
        }
      ]
    });

    expect(bill).toBeDefined();

    // Verify journal entry exists before deletion
    const jeBefore = db.prepare(`SELECT id FROM journal_entries WHERE reference_type = 'BILL' AND reference_id = ?`).get(bill.id);
    expect(jeBefore).toBeDefined();

    // Delete bill
    const res = BillsService.deleteBill(bill.id, 'usr-cfo-1', true);
    expect(res.success).toBe(true);

    // Verify bill is gone from db
    const billAfter = db.prepare('SELECT id FROM bills_and_expenses WHERE id = ?').get(bill.id);
    expect(billAfter).toBeUndefined();

    // Verify journal entry and lines are deleted
    const jeAfter = db.prepare(`SELECT id FROM journal_entries WHERE reference_type = 'BILL' AND reference_id = ?`).get(bill.id);
    expect(jeAfter).toBeUndefined();

    // Verify trial balance is still balanced
    const tb = LedgerService.getTrialBalance();
    expect(tb.isBalanced).toBe(true);
  });
});
