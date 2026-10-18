import { Router, Response } from 'express';
import { BillsService } from '../services/bills.service';
import { AuthenticatedRequest, requireRole, preventReadOnlyMutations } from '../middleware/auth.middleware';

const router = Router();

// List bills with filters
router.get('/', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status, approvalStatus, supplier, search, startDate, endDate, limit, offset } = req.query;
    const result = BillsService.getBills({
      status: status as string,
      approvalStatus: approvalStatus as string,
      supplier: supplier as string,
      search: search as string,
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

// Check potential duplicates
router.get('/check-duplicate', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { supplierName, totalPaise, billDate } = req.query;
    if (!supplierName || !totalPaise || !billDate) {
      res.json({ duplicates: [] });
      return;
    }
    const duplicates = BillsService.checkPossibleDuplicate(
      String(supplierName),
      parseInt(String(totalPaise)),
      String(billDate)
    );
    res.json({ duplicates });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get single bill
router.get('/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const bill = BillsService.getBillById(String(req.params.id));
    if (!bill) {
      res.status(404).json({ error: 'Bill not found.' });
      return;
    }
    res.json(bill);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create new bill (Finance staff, Founder, CFO)
router.post('/', preventReadOnlyMutations, (req: AuthenticatedRequest, res: Response) => {
  try {
    const bill = BillsService.createBill({
      ...req.body,
      createdBy: req.user?.id || 'system'
    });
    res.status(201).json(bill);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Update existing bill (Finance staff, Founder, CFO)
router.put('/:id', preventReadOnlyMutations, (req: AuthenticatedRequest, res: Response) => {
  try {
    const bill = BillsService.updateBill(String(req.params.id), {
      ...req.body,
      updatedBy: req.user?.id || 'system'
    });
    res.json(bill);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Approve bill (CFO or Founder only)
router.post('/:id/approve', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const bill = BillsService.approveBill(String(req.params.id), req.user?.id || 'system');
    res.json(bill);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Reverse bill (Requires reason and CFO/Founder authorization)
router.post('/:id/reverse', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const { reason } = req.body;
    const bill = BillsService.reverseBill(String(req.params.id), reason, req.user?.id || 'system');
    res.json(bill);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Delete bill permanently (with optional cascade of linked payments)
router.delete('/:id', preventReadOnlyMutations, (req: AuthenticatedRequest, res: Response) => {
  try {
    const cascade = req.query.cascade !== 'false';
    const result = BillsService.deleteBill(String(req.params.id), req.user?.id || 'system', cascade);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
