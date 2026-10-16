import { db, runInTransaction } from '../db';
import { Payment, PaymentType, PaymentMethod } from '../types';
import { LedgerService } from './ledger.service';

export interface PaymentAllocationInput {
  billId: string;
  amountPaise: number;
}

export interface CreatePaymentInput {
  paymentNumber?: string;
  paymentDate: string;
  paymentType: PaymentType;
  amountPaise: number;
  paymentMethod: PaymentMethod;
  bankAccountId: string;
  referenceNumber?: string;
  notes?: string;
  createdBy: string;
  allocations?: PaymentAllocationInput[];
}

export interface InternalTransferInput {
  transferDate: string;
  fromAccountId: string;
  toAccountId: string;
  amountPaise: number;
  referenceNumber?: string;
  notes?: string;
  createdBy: string;
}

export class PaymentsService {
  /**
   * Generates a sequential payment number
   */
  public static generatePaymentNumber(): string {
    const row = db.prepare('SELECT COUNT(*) as count FROM payments').get() as { count: number };
    const num = (row.count + 1).toString().padStart(5, '0');
    return `PAY-${new Date().getFullYear()}-${num}`;
  }

  /**
   * Records a cash payment/settlement and allocates across bills
   */
  public static createPayment(input: CreatePaymentInput): Payment {
    if (input.amountPaise <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }
    if (!input.paymentDate) {
      throw new Error('Payment date is required.');
    }

    const bank = db.prepare('SELECT * FROM bank_accounts WHERE id = ?').get(input.bankAccountId) as any;
    if (!bank) {
      throw new Error(`Bank account ${input.bankAccountId} not found.`);
    }

    const paymentId = 'pay-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const paymentNumber = input.paymentNumber?.trim() || this.generatePaymentNumber();

    return runInTransaction(() => {
      // 1. Insert payment record
      db.prepare(`
        INSERT INTO payments
        (id, payment_number, payment_date, payment_type, amount_paise, payment_method, bank_account_id, reference_number, notes, status, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED', ?)
      `).run(
        paymentId,
        paymentNumber,
        input.paymentDate,
        input.paymentType,
        input.amountPaise,
        input.paymentMethod,
        input.bankAccountId,
        input.referenceNumber || null,
        input.notes || null,
        input.createdBy
      );

      // 2. Process bill allocations if supplier payment
      let totalAllocatedPaise = 0;
      if (input.allocations && input.allocations.length > 0) {
        const insertAlloc = db.prepare(`
          INSERT INTO payment_allocations (id, payment_id, bill_id, allocated_amount_paise)
          VALUES (?, ?, ?, ?)
        `);

        for (const alloc of input.allocations) {
          totalAllocatedPaise += alloc.amountPaise;

          const allocId = 'alloc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
          insertAlloc.run(allocId, paymentId, alloc.billId, alloc.amountPaise);

          // Update bill paid_paise and status
          const bill = db.prepare('SELECT * FROM bills_and_expenses WHERE id = ?').get(alloc.billId) as any;
          if (!bill) throw new Error(`Bill ${alloc.billId} not found.`);

          const newPaidPaise = bill.paid_paise + alloc.amountPaise;
          if (newPaidPaise > bill.total_paise) {
            throw new Error(`Allocation of ₹${(alloc.amountPaise / 100).toFixed(2)} exceeds remaining unpaid balance on ${bill.bill_number}.`);
          }

          let newStatus = 'UNPAID';
          if (newPaidPaise >= bill.total_paise) {
            newStatus = 'PAID';
          } else if (newPaidPaise > 0) {
            newStatus = 'PARTIALLY_PAID';
          }

          db.prepare(`
            UPDATE bills_and_expenses
            SET paid_paise = ?, status = ?, updated_at = datetime('now')
            WHERE id = ?
          `).run(newPaidPaise, newStatus, alloc.billId);
        }
      }

      // 3. Update bank account balance (Deduction for payment, Addition for customer receipt)
      const balanceDelta = (input.paymentType === 'CUSTOMER_RECEIPT' || input.paymentType === 'OWNER_CONTRIBUTION')
        ? input.amountPaise
        : -input.amountPaise;

      db.prepare(`
        UPDATE bank_accounts
        SET current_balance_paise = current_balance_paise + ?
        WHERE id = ?
      `).run(balanceDelta, input.bankAccountId);

      // 4. Post Double-Entry Journal Entry
      // Bill Settlement: Debit Accounts Payable (acc-2010), Credit Bank (bank.gl_account_id)
      const journalLines = [];
      if (input.paymentType === 'SUPPLIER_PAYMENT') {
        journalLines.push(
          {
            accountId: 'acc-2010', // AP
            debitPaise: input.amountPaise,
            creditPaise: 0,
            memo: `Settlement of AP via ${paymentNumber}`
          },
          {
            accountId: bank.gl_account_id,
            debitPaise: 0,
            creditPaise: input.amountPaise,
            memo: `Disbursement from ${bank.account_name}`
          }
        );
      } else if (input.paymentType === 'CUSTOMER_RECEIPT') {
        // Customer Receipt: Debit Bank, Credit Accounts Receivable (acc-1100)
        journalLines.push(
          {
            accountId: bank.gl_account_id,
            debitPaise: input.amountPaise,
            creditPaise: 0,
            memo: `Customer Receipt ${paymentNumber}`
          },
          {
            accountId: 'acc-1100', // AR
            debitPaise: 0,
            creditPaise: input.amountPaise,
            memo: `Clear AR for ${input.referenceNumber || paymentNumber}`
          }
        );
      } else if (input.paymentType === 'OWNER_CONTRIBUTION') {
        // Founder Contribution: Debit Bank, Credit Equity (acc-3010) (Not Revenue!)
        journalLines.push(
          {
            accountId: bank.gl_account_id,
            debitPaise: input.amountPaise,
            creditPaise: 0,
            memo: `Capital Inflow: ${paymentNumber}`
          },
          {
            accountId: 'acc-3010', // Owner Capital
            debitPaise: 0,
            creditPaise: input.amountPaise,
            memo: `Founder Equity Infusion - ${input.notes || ''}`
          }
        );
      }

      if (journalLines.length > 0) {
        LedgerService.postJournalEntry({
          entryDate: input.paymentDate,
          description: `Payment: ${paymentNumber} [${input.paymentType}]`,
          referenceType: 'PAYMENT',
          referenceId: paymentId,
          createdBy: input.createdBy,
          lines: journalLines
        });
      }

      // 5. Audit Log
      db.prepare(`
        INSERT INTO audit_logs
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, 'Finance Exec', 'FINANCE_STAFF', 'CREATE_PAYMENT', 'PAYMENT', ?, ?)
      `).run(
        'aud-' + Date.now(),
        input.createdBy,
        paymentId,
        JSON.stringify({ paymentNumber, type: input.paymentType, amountPaise: input.amountPaise, bank: bank.account_name })
      );

      return this.getPaymentById(paymentId)!;
    });
  }

  /**
   * Internal Account Transfer (Moves funds between UpVolt accounts with ZERO revenue or expense)
   */
  public static createInternalTransfer(input: InternalTransferInput): string {
    if (input.fromAccountId === input.toAccountId) {
      throw new Error('Source and destination bank accounts cannot be the same.');
    }
    if (input.amountPaise <= 0) {
      throw new Error('Transfer amount must be greater than zero.');
    }

    const fromBank = db.prepare('SELECT * FROM bank_accounts WHERE id = ?').get(input.fromAccountId) as any;
    const toBank = db.prepare('SELECT * FROM bank_accounts WHERE id = ?').get(input.toAccountId) as any;

    if (!fromBank || !toBank) {
      throw new Error('One or both bank accounts do not exist.');
    }

    const transferId = 'tx-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const countRow = db.prepare('SELECT COUNT(*) as count FROM internal_transfers').get() as { count: number };
    const transferNumber = `TRF-${new Date().getFullYear()}-${(countRow.count + 1).toString().padStart(4, '0')}`;

    return runInTransaction(() => {
      // 1. Record transfer
      db.prepare(`
        INSERT INTO internal_transfers
        (id, transfer_number, transfer_date, from_account_id, to_account_id, amount_paise, reference_number, notes, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        transferId,
        transferNumber,
        input.transferDate,
        input.fromAccountId,
        input.toAccountId,
        input.amountPaise,
        input.referenceNumber || null,
        input.notes || null,
        input.createdBy
      );

      // 2. Adjust balances
      db.prepare('UPDATE bank_accounts SET current_balance_paise = current_balance_paise - ? WHERE id = ?')
        .run(input.amountPaise, input.fromAccountId);

      db.prepare('UPDATE bank_accounts SET current_balance_paise = current_balance_paise + ? WHERE id = ?')
        .run(input.amountPaise, input.toAccountId);

      // 3. Double-entry posting: Debit Destination Bank, Credit Source Bank
      LedgerService.postJournalEntry({
        entryDate: input.transferDate,
        description: `Internal Transfer: ${transferNumber} (${fromBank.bank_name} -> ${toBank.bank_name})`,
        referenceType: 'TRANSFER',
        referenceId: transferId,
        createdBy: input.createdBy,
        lines: [
          {
            accountId: toBank.gl_account_id,
            debitPaise: input.amountPaise,
            creditPaise: 0,
            memo: `Transfer in to ${toBank.account_name}`
          },
          {
            accountId: fromBank.gl_account_id,
            debitPaise: 0,
            creditPaise: input.amountPaise,
            memo: `Transfer out from ${fromBank.account_name}`
          }
        ]
      });

      // 4. Audit Log
      db.prepare(`
        INSERT INTO audit_logs
        (id, user_id, user_name, user_role, action, entity_type, entity_id, details_json)
        VALUES (?, ?, 'Finance Exec', 'FINANCE_STAFF', 'INTERNAL_TRANSFER', 'TRANSFER', ?, ?)
      `).run(
        'aud-' + Date.now(),
        input.createdBy,
        transferId,
        JSON.stringify({ transferNumber, from: fromBank.account_name, to: toBank.account_name, amount: input.amountPaise })
      );

      return transferId;
    });
  }

  public static getPaymentById(paymentId: string): Payment | null {
    const p = db.prepare(`
      SELECT 
        p.id,
        p.payment_number as paymentNumber,
        p.payment_date as paymentDate,
        p.payment_type as paymentType,
        p.amount_paise as amountPaise,
        p.payment_method as paymentMethod,
        p.bank_account_id as bankAccountId,
        b.account_name as bankAccountName,
        p.reference_number as referenceNumber,
        p.notes,
        p.status,
        p.created_by as createdBy,
        p.created_at as createdAt
      FROM payments p
      JOIN bank_accounts b ON p.bank_account_id = b.id
      WHERE p.id = ?
    `).get(paymentId) as any;

    return p || null;
  }

  public static getPayments(params?: {
    paymentType?: string;
    startDate?: string;
    endDate?: string;
    bankAccountId?: string;
    limit?: number;
    offset?: number;
  }): { payments: Payment[]; totalCount: number } {
    let whereClause = '1=1';
    const queryParams: any[] = [];

    if (params?.paymentType && params.paymentType !== 'ALL') {
      whereClause += ' AND p.payment_type = ?';
      queryParams.push(params.paymentType);
    }
    if (params?.bankAccountId) {
      whereClause += ' AND p.bank_account_id = ?';
      queryParams.push(params.bankAccountId);
    }
    if (params?.startDate) {
      whereClause += ' AND p.payment_date >= ?';
      queryParams.push(params.startDate);
    }
    if (params?.endDate) {
      whereClause += ' AND p.payment_date <= ?';
      queryParams.push(params.endDate);
    }

    const countRow = db.prepare(`SELECT COUNT(*) as count FROM payments p WHERE ${whereClause}`).get(...queryParams) as { count: number };
    const limit = params?.limit || 50;
    const offset = params?.offset || 0;

    const rows = db.prepare(`
      SELECT 
        p.id,
        p.payment_number as paymentNumber,
        p.payment_date as paymentDate,
        p.payment_type as paymentType,
        p.amount_paise as amountPaise,
        p.payment_method as paymentMethod,
        p.bank_account_id as bankAccountId,
        b.account_name as bankAccountName,
        p.reference_number as referenceNumber,
        p.notes,
        p.status,
        p.created_by as createdBy,
        p.created_at as createdAt
      FROM payments p
      JOIN bank_accounts b ON p.bank_account_id = b.id
      WHERE ${whereClause}
      ORDER BY p.payment_date DESC, p.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...queryParams, limit, offset) as unknown as Payment[];

    return {
      payments: rows,
      totalCount: countRow.count
    };
  }
}
