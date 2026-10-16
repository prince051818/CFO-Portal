import { Router, Response } from 'express';
import { PaymentsService } from '../services/payments.service';
import { AuthenticatedRequest, preventReadOnlyMutations } from '../middleware/auth.middleware';

const router = Router();

// List payments
router.get('/', (req: AuthenticatedRequest, res: Response) => {
  try {
    const { paymentType, startDate, endDate, bankAccountId, limit, offset } = req.query;
    const result = PaymentsService.getPayments({
      paymentType: paymentType as string,
      startDate: startDate as string,
      endDate: endDate as string,
      bankAccountId: bankAccountId as string,
      limit: limit ? parseInt(limit as string) : undefined,
      offset: offset ? parseInt(offset as string) : undefined
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Create payment
router.post('/', preventReadOnlyMutations, (req: AuthenticatedRequest, res: Response) => {
  try {
    const payment = PaymentsService.createPayment({
      ...req.body,
      createdBy: req.user?.id || 'system'
    });
    res.status(201).json(payment);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Internal transfer between UpVolt bank accounts
router.post('/transfer', preventReadOnlyMutations, (req: AuthenticatedRequest, res: Response) => {
  try {
    const transferId = PaymentsService.createInternalTransfer({
      ...req.body,
      createdBy: req.user?.id || 'system'
    });
    res.status(201).json({ success: true, transferId });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
