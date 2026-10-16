import { Router, Response } from 'express';
import { db } from '../db';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

const router = Router();

// Current active session/user
router.get('/me', (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: req.user });
});

// List demo users for quick role-switching in header
router.get('/users', (_req, res: Response) => {
  const users = db.prepare('SELECT id, name, email, role, is_active as isActive FROM users').all();
  res.json({ users });
});

export default router;
