import { Router, Response } from 'express';
import { ImportService } from '../services/import.service';
import { uploadAttachment } from '../middleware/upload.middleware';
import { AuthenticatedRequest, preventReadOnlyMutations } from '../middleware/auth.middleware';

const router = Router();

// Get past import batches
router.get('/batches', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const batches = ImportService.getImportBatches();
    res.json({ batches });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Upload and preview import data
router.post('/preview', preventReadOnlyMutations, uploadAttachment.single('file'), (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'File is required.' });
      return;
    }

    const preview = ImportService.previewImport(req.file.buffer || require('fs').readFileSync(req.file.path), req.file.originalname);
    res.json({ fileName: req.file.originalname, ...preview });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Commit validated rows
router.post('/commit', preventReadOnlyMutations, (req: AuthenticatedRequest, res: Response) => {
  try {
    const { fileName, rows } = req.body;
    if (!rows || rows.length === 0) {
      res.status(400).json({ error: 'No rows provided to commit.' });
      return;
    }

    const result = ImportService.commitImport({
      fileName: fileName || 'order_import.csv',
      rows,
      createdBy: req.user?.id || 'system'
    });

    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
