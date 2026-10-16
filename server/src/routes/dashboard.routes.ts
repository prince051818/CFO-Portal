import { Router, Response } from 'express';
import { FinancialService } from '../services/financial.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

const router = Router();

router.get('/metrics', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
    const metrics = FinancialService.getExecutiveDashboardMetrics({ startDate, endDate });
    res.json(metrics);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
