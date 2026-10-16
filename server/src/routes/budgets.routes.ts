import { Router, Response } from 'express';
import { db } from '../db';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/', (req: AuthenticatedRequest, res: Response) => {
  try {
    const period = (req.query.period as string) || new Date().toISOString().substring(0, 7);
    const budgets = db.prepare(`
      SELECT 
        b.id,
        b.period_month as periodMonth,
        b.category_id as categoryId,
        c.name as categoryName,
        b.budget_paise as budgetPaise,
        b.alert_threshold_percentage as alertThresholdPercentage,
        COALESCE(SUM(s.amount_paise), 0) as spentPaise
      FROM budgets b
      JOIN expense_categories c ON b.category_id = c.id
      LEFT JOIN expense_splits s ON s.category_id = c.id
      LEFT JOIN bills_and_expenses be ON s.bill_id = be.id AND be.is_reversed = 0 AND be.bill_date LIKE ?
      WHERE b.period_month = ?
      GROUP BY b.id, b.period_month, b.category_id, c.name, b.budget_paise, b.alert_threshold_percentage
      ORDER BY c.name ASC
    `).all(`${period}%`, period);

    res.json({ budgets, period });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { periodMonth, categoryId, budgetPaise, alertThresholdPercentage } = req.body;
    const id = 'bgt-' + Date.now();
    db.prepare(`
      INSERT OR REPLACE INTO budgets (id, period_month, category_id, budget_paise, alert_threshold_percentage)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, periodMonth, categoryId, budgetPaise, alertThresholdPercentage || 85);

    res.status(201).json({ id, periodMonth, categoryId, budgetPaise });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
