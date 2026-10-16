import { Router, Response } from 'express';
import { ReinvestmentService } from '../services/reinvestment.service';
import { AuthenticatedRequest, requireRole, preventReadOnlyMutations } from '../middleware/auth.middleware';

const router = Router();

// List all reinvestment projects
router.get('/projects', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const projects = ReinvestmentService.getProjects();
    res.json({ projects });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create new reinvestment project (CFO / Founder)
router.post('/projects', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const project = ReinvestmentService.createProject(req.body);
    res.status(201).json(project);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Link spending to reinvestment project
router.post('/projects/:id/link-spend', preventReadOnlyMutations, (req: AuthenticatedRequest, res: Response) => {
  try {
    ReinvestmentService.linkSpending({
      ...req.body,
      projectId: req.params.id
    });
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Release unused allocation
router.post('/projects/:id/release', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { reason } = req.body;
    ReinvestmentService.releaseUnusedAllocation(String(req.params.id), reason || 'Released unspent allocation');
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
