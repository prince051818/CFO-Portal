import { Router, Response } from 'express';
import { db } from '../db';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

const router = Router();

// List bank and cash accounts with balances
router.get('/bank-accounts', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const bankAccounts = db.prepare(`
      SELECT 
        b.id,
        b.account_name as accountName,
        b.account_number_masked as accountNumberMasked,
        b.bank_name as bankName,
        b.account_type as accountType,
        b.currency,
        b.opening_balance_paise as openingBalancePaise,
        b.current_balance_paise as currentBalancePaise,
        b.gl_account_id as glAccountId,
        a.name as glAccountName,
        b.is_active as isActive
      FROM bank_accounts b
      JOIN accounts a ON b.gl_account_id = a.id
      ORDER BY b.account_type ASC, b.account_name ASC
    `).all();

    res.json({ bankAccounts });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Chart of accounts
router.get('/chart-of-accounts', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const accounts = db.prepare(`
      SELECT 
        id, code, name, type, sub_type as subType, normal_balance as normalBalance, description, is_active as isActive
      FROM accounts
      ORDER BY code ASC
    `).all();

    res.json({ accounts });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
