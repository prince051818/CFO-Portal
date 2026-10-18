import { Router, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { DatabaseService } from '../services/database.service';
import { AuthenticatedRequest, requireRole } from '../middleware/auth.middleware';
import { uploadAttachment } from '../middleware/upload.middleware';

const router = Router();

// Get database health stats
router.get('/stats', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const stats = DatabaseService.getDatabaseStats();
    res.json(stats);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// List all relational tables with row counts and schema
router.get('/tables', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const tables = DatabaseService.getTables();
    res.json({ tables });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Browse table records
router.get('/tables/:name', (req: AuthenticatedRequest, res: Response) => {
  try {
    const tableName = String(req.params.name);
    const limit = req.query.limit ? parseInt(String(req.query.limit)) : 50;
    const offset = req.query.offset ? parseInt(String(req.query.offset)) : 0;

    const data = DatabaseService.getTableData(tableName, limit, offset);
    res.json(data);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Download full .db database backup snapshot (CFO / Admin only)
router.get('/backup', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (_req: AuthenticatedRequest, res: Response) => {
  try {
    const dbPath = DatabaseService.getBackupFilePath();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFileName = `upvolt_cfo_backup_${timestamp}.db`;

    res.setHeader('Content-Disposition', `attachment; filename="${backupFileName}"`);
    res.setHeader('Content-Type', 'application/x-sqlite3');
    fs.createReadStream(dbPath).pipe(res);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Restore database from backup file (CFO / Admin only)
router.post('/restore', requireRole(['CFO_ADMIN']), uploadAttachment.single('file'), (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'A valid .db backup file is required.' });
      return;
    }

    DatabaseService.restoreFromBackup(req.file.path);
    res.json({ success: true, message: 'Database successfully restored from backup snapshot.' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Raw DDL schema viewer
router.get('/schema-sql', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const candidates = [
      path.join(__dirname, '..', 'db', 'schema.sql'),
      path.join(__dirname, '..', '..', 'src', 'db', 'schema.sql'),
      path.join(process.cwd(), 'server', 'src', 'db', 'schema.sql')
    ];
    const found = candidates.find(p => fs.existsSync(p));
    if (!found) {
      res.status(404).json({ error: 'Schema file not found.' });
      return;
    }
    const sql = fs.readFileSync(found, 'utf-8');
    res.json({ sql });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Clear all transactional demo data (CFO or Founder only)
router.post('/clear-data', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (req: AuthenticatedRequest, res: Response) => {
  try {
    const resetBankBalances = req.body?.resetBankBalances !== false;
    const result = DatabaseService.clearAllData({ resetBankBalances });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Re-seed demo data for testing (CFO or Founder only)
router.post('/reseed-demo', requireRole(['CFO_ADMIN', 'FOUNDER_MANAGEMENT']), (_req: AuthenticatedRequest, res: Response) => {
  try {
    const result = DatabaseService.reseedDemoData();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
