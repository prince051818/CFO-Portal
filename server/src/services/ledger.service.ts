import { db, runInTransaction } from '../db';

export interface JournalLineInput {
  accountId: string;
  debitPaise: number;
  creditPaise: number;
  memo?: string;
}

export interface JournalEntryInput {
  entryNumber?: string;
  entryDate: string;
  description: string;
  referenceType: 'BILL' | 'PAYMENT' | 'SALES_ORDER' | 'TRANSFER' | 'MANUAL' | 'REVERSAL';
  referenceId?: string;
  createdBy: string;
  lines: JournalLineInput[];
}

export class LedgerService {
  /**
   * Generates a unique sequential entry number
   */
  private static generateEntryNumber(): string {
    const countRow = db.prepare('SELECT COUNT(*) as count FROM journal_entries').get() as { count: number };
    const num = (countRow.count + 1).toString().padStart(6, '0');
    return `JE-${new Date().getFullYear()}-${num}`;
  }

  /**
   * Posts a balanced double-entry journal entry.
   * Enforces Debits == Credits strictly.
   */
  public static postJournalEntry(input: JournalEntryInput): string {
    const totalDebits = input.lines.reduce((sum, l) => sum + (l.debitPaise || 0), 0);
    const totalCredits = input.lines.reduce((sum, l) => sum + (l.creditPaise || 0), 0);

    if (totalDebits !== totalCredits) {
      throw new Error(`Double-entry balance check failed! Total Debits (₹${(totalDebits / 100).toFixed(2)}) must equal Total Credits (₹${(totalCredits / 100).toFixed(2)}). Difference: ₹${(Math.abs(totalDebits - totalCredits) / 100).toFixed(2)}`);
    }

    if (input.lines.length < 2) {
      throw new Error('A journal entry must contain at least two journal lines (minimum one debit and one credit).');
    }

    const entryId = 'je-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
    const entryNumber = input.entryNumber || this.generateEntryNumber();

    return runInTransaction(() => {
      db.prepare(`
        INSERT INTO journal_entries 
        (id, entry_number, entry_date, description, reference_type, reference_id, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        entryId,
        entryNumber,
        input.entryDate,
        input.description,
        input.referenceType,
        input.referenceId || null,
        input.createdBy
      );

      const insertLine = db.prepare(`
        INSERT INTO journal_lines 
        (id, journal_entry_id, account_id, debit_paise, credit_paise, memo)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      for (const line of input.lines) {
        if (line.debitPaise > 0 && line.creditPaise > 0) {
          throw new Error('A single journal line cannot contain both debit and credit. Use separate lines.');
        }
        if (line.debitPaise === 0 && line.creditPaise === 0) {
          continue; // skip zero lines
        }

        const lineId = 'jl-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7);
        insertLine.run(lineId, entryId, line.accountId, line.debitPaise || 0, line.creditPaise || 0, line.memo || null);
      }

      return entryId;
    });
  }

  /**
   * Reverses an existing journal entry with a balanced offsetting reversal entry
   */
  public static reverseJournalEntry(originalEntryId: string, reason: string, reversedBy: string): string {
    return runInTransaction(() => {
      const orig = db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(originalEntryId) as any;
      if (!orig) {
        throw new Error(`Original journal entry ${originalEntryId} not found.`);
      }
      if (orig.is_reversed) {
        throw new Error(`Journal entry ${orig.entry_number} has already been reversed.`);
      }

      const lines = db.prepare('SELECT * FROM journal_lines WHERE journal_entry_id = ?').all(originalEntryId) as any[];

      // Invert debits and credits for reversal
      const reversalLines: JournalLineInput[] = lines.map(line => ({
        accountId: line.account_id,
        debitPaise: line.credit_paise,
        creditPaise: line.debit_paise,
        memo: `Reversal of ${orig.entry_number}: ${line.memo || ''}`
      }));

      const reversalEntryId = this.postJournalEntry({
        entryDate: new Date().toISOString().split('T')[0],
        description: `REVERSAL of ${orig.entry_number} - ${reason}`,
        referenceType: 'REVERSAL',
        referenceId: originalEntryId,
        createdBy: reversedBy,
        lines: reversalLines
      });

      db.prepare(`
        UPDATE journal_entries 
        SET is_reversed = 1, reversed_by_entry_id = ?, reversal_reason = ? 
        WHERE id = ?
      `).run(reversalEntryId, reason, originalEntryId);

      return reversalEntryId;
    });
  }

  /**
   * Calculates trial balance and verifies debits == credits across the entire ledger
   */
  public static getTrialBalance(): {
    accounts: Array<{ code: string; name: string; type: string; debitPaise: number; creditPaise: number }>;
    totalDebitsPaise: number;
    totalCreditsPaise: number;
    isBalanced: boolean;
  } {
    const rows = db.prepare(`
      SELECT 
        a.code,
        a.name,
        a.type,
        COALESCE(SUM(jl.debit_paise), 0) as total_debit,
        COALESCE(SUM(jl.credit_paise), 0) as total_credit
      FROM accounts a
      LEFT JOIN journal_lines jl ON a.id = jl.account_id
      LEFT JOIN journal_entries je ON jl.journal_entry_id = je.id
      WHERE je.is_reversed = 0 OR je.is_reversed IS NULL
      GROUP BY a.id, a.code, a.name, a.type
      ORDER BY a.code ASC
    `).all() as any[];

    let totalDebitsPaise = 0;
    let totalCreditsPaise = 0;

    const accounts = rows.map(r => {
      totalDebitsPaise += r.total_debit;
      totalCreditsPaise += r.total_credit;
      return {
        code: r.code,
        name: r.name,
        type: r.type,
        debitPaise: r.total_debit,
        creditPaise: r.total_credit
      };
    });

    return {
      accounts,
      totalDebitsPaise,
      totalCreditsPaise,
      isBalanced: totalDebitsPaise === totalCreditsPaise
    };
  }
}
