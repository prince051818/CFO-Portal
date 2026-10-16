import { Router, Response } from 'express';
import { FinancialService } from '../services/financial.service';
import { LedgerService } from '../services/ledger.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

const router = Router();

// Profit and Loss Statement
router.get('/profit-and-loss', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate, basis } = req.query as { startDate?: string; endDate?: string; basis?: 'ACCRUAL' | 'CASH' };
    const pnl = FinancialService.getProfitAndLoss({ startDate, endDate }, basis || 'ACCRUAL');
    res.json(pnl);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Cash Flow Statement
router.get('/cash-flow', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
    const cashFlow = FinancialService.getCashFlowStatement({ startDate, endDate });
    res.json(cashFlow);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Double-Entry Trial Balance
router.get('/trial-balance', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const tb = LedgerService.getTrialBalance();
    res.json(tb);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
