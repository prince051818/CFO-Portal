import { Router, Response } from 'express';
import { db } from '../db';
import { AuthenticatedRequest, requireRole, preventReadOnlyMutations } from '../middleware/auth.middleware';

const router = Router();

router.get('/', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const categories = db.prepare(`
      SELECT 
        c.id, c.code, c.name, c.description, c.default_account_id as defaultAccountId, c.is_active as isActive,
        a.name as defaultAccountName
      FROM expense_categories c
      LEFT JOIN accounts a ON c.default_account_id = a.id
      ORDER BY c.name ASC
    `).all();

    const subcategories = db.prepare('SELECT id, category_id as categoryId, name FROM expense_subcategories WHERE is_active = 1').all();

    res.json({ categories, subcategories });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireRole(['CFO_ADMIN', 'FINANCE_STAFF']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { code, name, description, defaultAccountId } = req.body;
    if (!name || !code) {
      res.status(400).json({ error: 'Category code and name are required.' });
      return;
    }
    const id = 'cat-' + Date.now();
    db.prepare(`
      INSERT INTO expense_categories (id, code, name, description, default_account_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(id, code.toUpperCase(), name, description || null, defaultAccountId || 'acc-6100');

    res.status(201).json({ id, code, name, description, defaultAccountId });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
