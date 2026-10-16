import { Router, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { db } from '../db';
import { uploadAttachment } from '../middleware/upload.middleware';
import { AuthenticatedRequest, preventReadOnlyMutations } from '../middleware/auth.middleware';

const router = Router();

// Upload attachment for a bill or payment
router.post('/upload', preventReadOnlyMutations, uploadAttachment.single('file'), (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'File is required.' });
      return;
    }

    const { entityType, entityId } = req.body;
    if (!entityType || !entityId) {
      res.status(400).json({ error: 'entityType and entityId are required.' });
      return;
    }

    const attachId = 'att-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    db.prepare(`
      INSERT INTO attachments
      (id, entity_type, entity_id, file_name, original_name, mime_type, file_size_bytes, file_path, uploaded_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      attachId,
      entityType,
      entityId,
      req.file.filename,
      req.file.originalname,
      req.file.mimetype,
      req.file.size,
      req.file.path,
      req.user?.id || 'system'
    );

    res.status(201).json({
      id: attachId,
      fileName: req.file.filename,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// List attachments for entity
router.get('/:entityType/:entityId', (_req: AuthenticatedRequest, res: Response) => {
  try {
    const entityType = String(_req.params.entityType);
    const entityId = String(_req.params.entityId);
    const attachments = db.prepare(`
      SELECT id, entity_type as entityType, entity_id as entityId, file_name as fileName, 
             original_name as originalName, mime_type as mimeType, file_size_bytes as fileSizeBytes, 
             uploaded_by as uploadedBy, uploaded_at as uploadedAt
      FROM attachments
      WHERE entity_type = ? AND entity_id = ?
      ORDER BY uploaded_at DESC
    `).all(entityType.toUpperCase(), entityId);

    res.json({ attachments });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Securely download attachment
router.get('/download/:id', (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    const attach = db.prepare('SELECT * FROM attachments WHERE id = ?').get(id) as any;
    if (!attach) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }

    if (!fs.existsSync(attach.file_path)) {
      res.status(404).json({ error: 'File not found on storage disk.' });
      return;
    }

    res.setHeader('Content-Disposition', `inline; filename="${attach.original_name}"`);
    res.setHeader('Content-Type', attach.mime_type);
    fs.createReadStream(attach.file_path).pipe(res);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
