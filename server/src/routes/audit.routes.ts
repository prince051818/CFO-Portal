import { Router, Response } from 'express';
import { AuditService } from '../services/audit.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

const router = Router();

router.get('/', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { action, entityType, userId, startDate, endDate, limit, offset } = req.query;
    const result = AuditService.getLogs({
      action: action as string,
      entityType: entityType as string,
      userId: userId as string,
      startDate: startDate as string,
      endDate: endDate as string,
      limit: limit ? parseInt(limit as string) : undefined,
      offset: offset ? parseInt(offset as string) : undefined
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
