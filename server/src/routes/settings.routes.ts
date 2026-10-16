import { Router, Response } from 'express';
import { db } from '../db';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.middleware';

const router = Router();

router.get('/', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const rows = db.prepare('SELECT key, value FROM company_settings').all() as any[];
    const settings: Record<string, string> = {};
    for (const r of rows) {
      settings[r.key] = r.value;
    }
    res.json(settings);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireRole(['CFO_ADMIN']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const updateStmt = db.prepare('INSERT OR REPLACE INTO company_settings (key, value) VALUES (?, ?)');
    for (const [key, value] of Object.entries(req.body)) {
      updateStmt.run(key, String(value));
    }
    res.json({ success: true, updated: req.body });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
