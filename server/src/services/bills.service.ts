import { db, runInTransaction } from '../db';
import { BillAndExpense, ExpenseSplit, ApprovalStatus, BillStatus } from '../types';
import { LedgerService } from './ledger.service';

export interface CreateSplitInput {
  categoryId: string;
  subcategory?: string;
  accountId?: string;
  description: string;
  amountPaise: number;
  taxPaise: number;
  projectId?: string;
}

export interface CreateBillInput {
  billNumber?: string;
  supplierName: string;
  billDate: string;
  dueDate: string;
  currency?: string;
  notes?: string;
  isRecurring?: boolean;
  recurringFrequency?: 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  createdBy: string;
  splits: CreateSplitInput[];
}

export interface UpdateBillInput {
  supplierName?: string;
  billNumber?: string;
  billDate?: string;
  dueDate?: string;
  currency?: string;
  notes?: string;
  isRecurring?: boolean;
  recurringFrequency?: 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  updatedBy: string;
  splits?: CreateSplitInput[];
}

export class BillsService {
  /**
   * Generates a sequential bill number
   */
  public static generateBillNumber(): string {
    const row = db.prepare('SELECT COUNT(*) as count FROM bills_and_expenses').get() as { count: number };
    const num = (row.count + 1).toString().padStart(5, '0');
    return `BILL-${new Date().getFullYear()}-${num}`;
  }

  /**
   * Checks for potential duplicate bills (same supplier, similar amount, recent date)
   */
  public static checkPossibleDuplicate(supplierName: string, totalPaise: number, billDate: string): Array<{ id: string; billNumber: string; billDate: string; totalPaise: number }> {
    return db.prepare(`
      SELECT id, bill_number as billNumber, bill_date as billDate, total_paise as totalPaise
      FROM bills_and_expenses
      WHERE LOWER(TRIM(supplier_name)) = LOWER(TRIM(?))
        AND total_paise = ?
        AND is_reversed = 0
        AND status != 'VOIDED'
        AND ABS(julianday(bill_date) - julianday(?)) <= 30
      LIMIT 3
    `).all(supplierName, totalPaise, billDate) as any[];
  }

  /**
   * Creates a new bill with multi-split categorization and posts double-entry recognition
   */
  public static createBill(input: CreateBillInput): BillAndExpense {
    if (!input.supplierName || input.supplierName.trim().length === 0) {
      throw new Error('Supplier / Payee name is required.');
    }
    if (!input.billDate) {
      throw new Error('Transaction / Bill date is required.');
    }
    if (!input.dueDate) {
      throw new Error('Due date is required.');
    }
    if (!input.splits || input.splits.length === 0) {
      throw new Error('At least one expense line split is required.');
    }

    const subtotalPaise = input.splits.reduce((sum, s) => sum + s.amountPaise, 0);
    const taxPaise = input.splits.reduce((sum, s) => sum + (s.taxPaise || 0), 0);
    const totalPaise = subtotalPaise + taxPaise;

    if (totalPaise <= 0) {
      throw new Error('Total bill amount must be greater than zero.');
    }

    const billId = 'bill-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const billNumber = input.billNumber?.trim() || this.generateBillNumber();

    return runInTransaction(() => {
      // 1. Insert main bill record
      db.prepare(`
        INSERT INTO bills_and_expenses
        (id, bill_number, supplier_name, bill_date, due_date, status, currency, subtotal_paise, tax_paise, total_paise, paid_paise, notes, is_recurring, recurring_frequency, approval_status, created_by)
        VALUES (?, ?, ?, ?, ?, 'UNPAID', ?, ?, ?, ?, 0, ?, ?, ?, 'PENDING', ?)
      `).run(
        billId,
        billNumber,
        input.supplierName.trim(),
        input.billDate,
        input.dueDate,
        input.currency || 'INR',
        subtotalPaise,
        taxPaise,
        totalPaise,
        input.notes || null,
        input.isRecurring ? 1 : 0,
        input.recurringFrequency || null,
        input.createdBy
      );

      // 2. Insert split lines and prepare double-entry ledger lines
      const journalLines: Array<{ accountId: string; debitPaise: number; creditPaise: number; memo: string }> = [];

      const insertSplit = db.prepare(`
        INSERT INTO expense_splits
        (id, bill_id, category_id, subcategory, account_id, description, amount_paise, tax_paise, project_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (const split of input.splits) {
        // Resolve account ID from category if not explicitly provided
        let targetAccountId: string = split.accountId || '';
        if (!targetAccountId) {
          const cat = db.prepare('SELECT default_account_id FROM expense_categories WHERE id = ?').get(split.categoryId) as any;
          targetAccountId = (cat?.default_account_id as string) || 'acc-6100'; // fallback to Misc Expense
        }

        const splitId = 'split-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
        insertSplit.run(
          splitId,
          billId,
          split.categoryId,
          split.subcategory || null,
          targetAccountId,
          split.description || input.supplierName,
          split.amountPaise,
          split.taxPaise || 0,
          split.projectId || null
        );

        // Debit Expense / Asset account
        journalLines.push({
          accountId: targetAccountId,
          debitPaise: split.amountPaise,
          creditPaise: 0,
          memo: `Bill ${billNumber} [${input.supplierName}]: ${split.description}`
        });

        // Debit GST Input / Tax if present
        if (split.taxPaise > 0) {
          journalLines.push({
            accountId: 'acc-2020', // Tax Account
            debitPaise: split.taxPaise,
            creditPaise: 0,
            memo: `GST on Bill ${billNumber} [${input.supplierName}]`
          });
        }
      }

      // Credit Accounts Payable (Liability) for full total
      journalLines.push({
        accountId: 'acc-2010', // AP
        debitPaise: 0,
        creditPaise: totalPaise,
        memo: `AP recognized for Bill ${billNumber} [${input.supplierName}]`
      });

      // Post balanced double-entry
      LedgerService.postJournalEntry({
        entryDate: input.billDate,
        description: `Bill Recognition: ${billNumber} - ${input.supplierName}`,
        referenceType: 'BILL',
        referenceId: billId,
        createdBy: input.createdBy,
        lines: journalLines
      });

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, ?, ?, 'CREATE_BILL', 'BILL', ?, ?)
      `).run(
        'aud-' + Date.now(),
        input.createdBy,
        'Finance User',
        'FINANCE_STAFF',
        billId,
        JSON.stringify({ billNumber, supplier: input.supplierName, totalPaise, splitsCount: input.splits.length })
      );

      return this.getBillById(billId)!;
    });
  }

  /**
   * Updates an existing bill's details, mention/notes, expense date, or line splits
   */
  public static updateBill(billId: string, input: UpdateBillInput): BillAndExpense {
    return runInTransaction(() => {
      const bill = db.prepare('SELECT * FROM bills_and_expenses WHERE id = ?').get(billId) as any;
      if (!bill) throw new Error(`Bill ${billId} not found.`);
      if (bill.is_reversed) throw new Error('Cannot edit a reversed bill.');

      const supplierName = input.supplierName?.trim() || bill.supplier_name;
      const billNumber = input.billNumber?.trim() || bill.bill_number;
      const billDate = input.billDate || bill.bill_date;
      const dueDate = input.dueDate || bill.due_date;
      const notes = input.notes !== undefined ? input.notes : bill.notes;
      const isRecurring = input.isRecurring !== undefined ? (input.isRecurring ? 1 : 0) : bill.is_recurring;
      const recurringFrequency = input.recurringFrequency !== undefined ? input.recurringFrequency : bill.recurring_frequency;
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

      let subtotalPaise = bill.subtotal_paise;
      let taxPaise = bill.tax_paise;
      let totalPaise = bill.total_paise;

      // If splits are provided, recalculate amounts and update expense splits & journal lines
      if (input.splits && input.splits.length > 0) {
        subtotalPaise = input.splits.reduce((sum, s) => sum + s.amountPaise, 0);
        taxPaise = input.splits.reduce((sum, s) => sum + (s.taxPaise || 0), 0);
        totalPaise = subtotalPaise + taxPaise;

        if (totalPaise <= 0) {
          throw new Error('Total bill amount must be greater than zero.');
        }

        if (bill.paid_paise > 0 && totalPaise < bill.paid_paise) {
          throw new Error(`Total amount (₹${(totalPaise / 100).toFixed(2)}) cannot be less than already settled amount (₹${(bill.paid_paise / 100).toFixed(2)}).`);
        }

        // 1. Delete old splits
        db.prepare('DELETE FROM expense_splits WHERE bill_id = ?').run(billId);

        // 2. Insert updated splits
        const insertSplit = db.prepare(`
          INSERT INTO expense_splits
          (id, bill_id, category_id, subcategory, account_id, description, amount_paise, tax_paise, project_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        const journalLines: Array<{ accountId: string; debitPaise: number; creditPaise: number; memo: string }> = [];

        for (const split of input.splits) {
          let targetAccountId: string = split.accountId || '';
          if (!targetAccountId) {
            const cat = db.prepare('SELECT default_account_id FROM expense_categories WHERE id = ?').get(split.categoryId) as any;
            targetAccountId = (cat?.default_account_id as string) || 'acc-6100';
          }

          const splitId = 'split-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
          insertSplit.run(
            splitId,
            billId,
            split.categoryId,
            split.subcategory || null,
            targetAccountId,
            split.description || supplierName,
            split.amountPaise,
            split.taxPaise || 0,
            split.projectId || null
          );

          journalLines.push({
            accountId: targetAccountId,
            debitPaise: split.amountPaise,
            creditPaise: 0,
            memo: `Bill ${billNumber} [${supplierName}]: ${split.description}`
          });

          if (split.taxPaise > 0) {
            journalLines.push({
              accountId: 'acc-2020',
              debitPaise: split.taxPaise,
              creditPaise: 0,
              memo: `GST on Bill ${billNumber} [${supplierName}]`
            });
          }
        }

        // Credit Accounts Payable
        journalLines.push({
          accountId: 'acc-2010',
          debitPaise: 0,
          creditPaise: totalPaise,
          memo: `AP recognized for Bill ${billNumber} [${supplierName}]`
        });

        // Update corresponding Journal Entry
        const origJe = db.prepare(`
          SELECT id FROM journal_entries
          WHERE reference_type = 'BILL' AND reference_id = ? AND is_reversed = 0
        `).get(billId) as any;

        if (origJe) {
          db.prepare(`
            UPDATE journal_entries
            SET entry_date = ?, description = ?
            WHERE id = ?
          `).run(billDate, `Bill Recognition: ${billNumber} - ${supplierName}`, origJe.id);

          db.prepare('DELETE FROM journal_lines WHERE journal_entry_id = ?').run(origJe.id);

          const insertLine = db.prepare(`
            INSERT INTO journal_lines 
            (id, journal_entry_id, account_id, debit_paise, credit_paise, memo)
            VALUES (?, ?, ?, ?, ?, ?)
          `);

          for (const line of journalLines) {
            const lineId = 'jl-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
            insertLine.run(lineId, origJe.id, line.accountId, line.debitPaise || 0, line.creditPaise || 0, line.memo || null);
          }
        }
      } else {
        // If splits not modified, update journal entry date and description
        const origJe = db.prepare(`
          SELECT id FROM journal_entries
          WHERE reference_type = 'BILL' AND reference_id = ? AND is_reversed = 0
        `).get(billId) as any;

        if (origJe) {
          db.prepare(`
            UPDATE journal_entries
            SET entry_date = ?, description = ?
            WHERE id = ?
          `).run(billDate, `Bill Recognition: ${billNumber} - ${supplierName}`, origJe.id);
        }
      }

      // Update status if total changed
      let newStatus = bill.status;
      if (bill.paid_paise >= totalPaise && totalPaise > 0) {
        newStatus = 'PAID';
      } else if (bill.paid_paise > 0) {
        newStatus = 'PARTIALLY_PAID';
      } else {
        newStatus = 'UNPAID';
      }

      // Update bills_and_expenses record
      db.prepare(`
        UPDATE bills_and_expenses
        SET supplier_name = ?, bill_number = ?, bill_date = ?, due_date = ?,
            notes = ?, is_recurring = ?, recurring_frequency = ?,
            subtotal_paise = ?, tax_paise = ?, total_paise = ?, status = ?,
            updated_at = ?
        WHERE id = ?
      `).run(
        supplierName,
        billNumber,
        billDate,
        dueDate,
        notes,
        isRecurring,
        recurringFrequency,
        subtotalPaise,
        taxPaise,
        totalPaise,
        newStatus,
        now,
        billId
      );

      // Audit Log
      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, ?, 'FINANCE_STAFF', 'UPDATE_BILL', 'BILL', ?, ?)
      `).run(
        'aud-' + Date.now(),
        input.updatedBy,
        'Finance User',
        billId,
        JSON.stringify({
          billNumber,
          supplierName,
          billDate,
          notes,
          totalPaise,
          previousNotes: bill.notes,
          previousDate: bill.bill_date
        })
      );

      return this.getBillById(billId)!;
    });
  }

  /**
   * Approves a pending bill
   */
  public static approveBill(billId: string, approvedBy: string): BillAndExpense {
    return runInTransaction(() => {
      const bill = db.prepare('SELECT * FROM bills_and_expenses WHERE id = ?').get(billId) as any;
      if (!bill) throw new Error(`Bill ${billId} not found.`);
      if (bill.is_reversed) throw new Error('Cannot approve a reversed bill.');

      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

      db.prepare(`
        UPDATE bills_and_expenses
        SET approval_status = 'APPROVED', approved_by = ?, approved_at = ?, updated_at = ?
        WHERE id = ?
      `).run(approvedBy, now, now, billId);

      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, ?, 'CFO_ADMIN', 'APPROVE_BILL', 'BILL', ?, ?)
      `).run(
        'aud-' + Date.now(),
        approvedBy,
        'CFO User',
        billId,
        JSON.stringify({ billNumber: bill.bill_number, amount: bill.total_paise })
      );

      return this.getBillById(billId)!;
    });
  }

  /**
   * Reverses a bill (preserves audit trail, offsets ledger, requires mandatory reason)
   */
  public static reverseBill(billId: string, reason: string, reversedBy: string): BillAndExpense {
    if (!reason || reason.trim().length < 5) {
      throw new Error('A valid reason (min 5 characters) is required to reverse a financial record.');
    }

    return runInTransaction(() => {
      const bill = db.prepare('SELECT * FROM bills_and_expenses WHERE id = ?').get(billId) as any;
      if (!bill) throw new Error(`Bill ${billId} not found.`);
      if (bill.is_reversed) throw new Error('This bill has already been reversed.');
      if (bill.paid_paise > 0) {
        throw new Error(`Cannot reverse bill ${bill.bill_number} because ₹${(bill.paid_paise / 100).toFixed(2)} has already been settled. Reallocate or refund payments first.`);
      }

      // Find original journal entry
      const originalJe = db.prepare(`
        SELECT id FROM journal_entries 
        WHERE reference_type = 'BILL' AND reference_id = ? AND is_reversed = 0
      `).get(billId) as any;

      if (originalJe) {
        LedgerService.reverseJournalEntry(originalJe.id, reason, reversedBy);
      }

      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);

      db.prepare(`
        UPDATE bills_and_expenses
        SET status = 'REVERSED', is_reversed = 1, reversed_at = ?, reversal_reason = ?, updated_at = ?
        WHERE id = ?
      `).run(now, reason.trim(), now, billId);

      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, ?, 'CFO_ADMIN', 'REVERSE_BILL', 'BILL', ?, ?)
      `).run(
        'aud-' + Date.now(),
        reversedBy,
        'Authorized Admin',
        billId,
        JSON.stringify({ billNumber: bill.bill_number, reason })
      );

      return this.getBillById(billId)!;
    });
  }

  /**
   * Permanently deletes a bill, its splits, and its journal entry.
   * If cascadePayments is true, any linked payment settlements are safely unlinked and reversed.
   */
  public static deleteBill(billId: string, deletedBy: string, cascadePayments: boolean = true): { success: boolean; message: string } {
    return runInTransaction(() => {
      const bill = db.prepare('SELECT * FROM bills_and_expenses WHERE id = ?').get(billId) as any;
      if (!bill) throw new Error(`Bill ${billId} not found.`);

      // Check if settled
      if (bill.paid_paise > 0) {
        if (!cascadePayments) {
          throw new Error(`Bill ${bill.bill_number} has ₹${(bill.paid_paise / 100).toFixed(2)} in linked payments. Enable cascade delete to remove the bill and its associated payment settlements.`);
        }

        // Find all payment allocations for this bill
        const allocs = db.prepare('SELECT payment_id, amount_paise FROM payment_allocations WHERE bill_id = ?').all(billId) as any[];
        for (const alloc of allocs) {
          const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(alloc.payment_id) as any;
          if (payment) {
            // Restore bank account balance
            db.prepare('UPDATE bank_accounts SET current_balance_paise = current_balance_paise + ? WHERE id = ?')
              .run(alloc.amount_paise, payment.bank_account_id);

            // Delete payment journal entry
            const pJe = db.prepare("SELECT id FROM journal_entries WHERE reference_type = 'PAYMENT' AND reference_id = ?").get(payment.id) as any;
            if (pJe) {
              db.prepare('DELETE FROM journal_lines WHERE journal_entry_id = ?').run(pJe.id);
              db.prepare('DELETE FROM journal_entries WHERE id = ?').run(pJe.id);
            }

            // Delete payment allocations and payment
            db.prepare('DELETE FROM payment_allocations WHERE payment_id = ?').run(payment.id);
            db.prepare('DELETE FROM payments WHERE id = ?').run(payment.id);
          }
        }
      }

      // Delete associated bill journal entry and lines
      const bJe = db.prepare("SELECT id FROM journal_entries WHERE reference_type = 'BILL' AND reference_id = ?").get(billId) as any;
      if (bJe) {
        db.prepare('DELETE FROM journal_lines WHERE journal_entry_id = ?').run(bJe.id);
        db.prepare('DELETE FROM journal_entries WHERE id = ?').run(bJe.id);
      }

      // Delete attachments
      db.prepare("DELETE FROM attachments WHERE entity_type = 'BILL' AND entity_id = ?").run(billId);

      // Delete expense splits
      db.prepare('DELETE FROM expense_splits WHERE bill_id = ?').run(billId);

      // Delete the bill record
      db.prepare('DELETE FROM bills_and_expenses WHERE id = ?').run(billId);

      // Audit log
      db.prepare(`
        INSERT INTO audit_logs 
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, ?, 'FINANCE_STAFF', 'DELETE_BILL', 'BILL', ?, ?)
      `).run(
        'aud-' + Date.now(),
        deletedBy,
        'Authorized User',
        billId,
        JSON.stringify({ billNumber: bill.bill_number, supplier: bill.supplier_name, totalPaise: bill.total_paise, cascaded: cascadePayments })
      );

      return { success: true, message: `Bill ${bill.bill_number} (${bill.supplier_name}) and its ledger records were permanently deleted.` };
    });
  }

  /**
   * Fetches a single bill with splits and payment history
   */
  public static getBillById(billId: string): BillAndExpense | null {
    const b = db.prepare(`
      SELECT 
        b.id,
        b.bill_number as billNumber,
        b.supplier_name as supplierName,
        b.bill_date as billDate,
        b.due_date as dueDate,
        b.status,
        b.currency,
        b.subtotal_paise as subtotalPaise,
        b.tax_paise as taxPaise,
        b.total_paise as totalPaise,
        b.paid_paise as paidPaise,
        b.notes,
        b.is_recurring as isRecurring,
        b.recurring_frequency as recurringFrequency,
        b.approval_status as approvalStatus,
        b.approved_by as approvedBy,
        b.approved_at as approvedAt,
        b.rejection_reason as rejectionReason,
        b.reversal_reason as reversalReason,
        b.is_reversed as isReversed,
        b.reversed_at as reversedAt,
        b.created_by as createdBy,
        b.created_at as createdAt,
        b.updated_at as updatedAt
      FROM bills_and_expenses b
      WHERE b.id = ?
    `).get(billId) as any;

    if (!b) return null;

    const splits = db.prepare(`
      SELECT 
        s.id,
        s.bill_id as billId,
        s.category_id as categoryId,
        c.name as categoryName,
        s.subcategory,
        s.account_id as accountId,
        s.description,
        s.amount_paise as amountPaise,
        s.tax_paise as taxPaise,
        s.project_id as projectId
      FROM expense_splits s
      JOIN expense_categories c ON s.category_id = c.id
      WHERE s.bill_id = ?
    `).all(billId) as unknown as ExpenseSplit[];

    const attachCount = db.prepare(`
      SELECT COUNT(*) as count FROM attachments WHERE entity_type = 'BILL' AND entity_id = ?
    `).get(billId) as { count: number };

    return {
      ...b,
      isRecurring: Boolean(b.isRecurring),
      isReversed: Boolean(b.isReversed),
      splits,
      attachmentsCount: attachCount.count
    };
  }

  /**
   * Retrieves list of bills with filtering, searching, and pagination
   */
  public static getBills(params?: {
    status?: string;
    approvalStatus?: string;
    supplier?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): { bills: BillAndExpense[]; totalCount: number } {
    let whereClause = '1=1';
    const queryParams: any[] = [];

    if (params?.status && params.status !== 'ALL') {
      whereClause += ' AND b.status = ?';
      queryParams.push(params.status);
    }
    if (params?.approvalStatus && params.approvalStatus !== 'ALL') {
      whereClause += ' AND b.approval_status = ?';
      queryParams.push(params.approvalStatus);
    }
    if (params?.supplier) {
      whereClause += ' AND LOWER(b.supplier_name) LIKE ?';
      queryParams.push(`%${params.supplier.toLowerCase()}%`);
    }
    if (params?.startDate) {
      whereClause += ' AND b.bill_date >= ?';
      queryParams.push(params.startDate);
    }
    if (params?.endDate) {
      whereClause += ' AND b.bill_date <= ?';
      queryParams.push(params.endDate);
    }
    if (params?.search) {
      whereClause += ' AND (b.bill_number LIKE ? OR LOWER(b.supplier_name) LIKE ? OR LOWER(b.notes) LIKE ?)';
      const s = `%${params.search.toLowerCase()}%`;
      queryParams.push(s, s, s);
    }

    const countRow = db.prepare(`
      SELECT COUNT(*) as count 
      FROM bills_and_expenses b 
      WHERE ${whereClause}
    `).get(...queryParams) as { count: number };

    const limit = params?.limit || 50;
    const offset = params?.offset || 0;

    const rows = db.prepare(`
      SELECT 
        b.id,
        b.bill_number as billNumber,
        b.supplier_name as supplierName,
        b.bill_date as billDate,
        b.due_date as dueDate,
        b.status,
        b.currency,
        b.subtotal_paise as subtotalPaise,
        b.tax_paise as taxPaise,
        b.total_paise as totalPaise,
        b.paid_paise as paidPaise,
        b.notes,
        b.is_recurring as isRecurring,
        b.recurring_frequency as recurringFrequency,
        b.approval_status as approvalStatus,
        b.approved_by as approvedBy,
        b.approved_at as approvedAt,
        b.rejection_reason as rejectionReason,
        b.reversal_reason as reversalReason,
        b.is_reversed as isReversed,
        b.reversed_at as reversedAt,
        b.created_by as createdBy,
        b.created_at as createdAt,
        b.updated_at as updatedAt
      FROM bills_and_expenses b
      WHERE ${whereClause}
      ORDER BY b.bill_date DESC, b.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...queryParams, limit, offset) as any[];

    const bills: BillAndExpense[] = rows.map(r => ({
      ...r,
      isRecurring: Boolean(r.isRecurring),
      isReversed: Boolean(r.isReversed)
    }));

    return {
      bills,
      totalCount: countRow.count
    };
  }
}
