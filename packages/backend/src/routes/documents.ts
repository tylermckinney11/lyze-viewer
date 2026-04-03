import { Router, Request, Response } from 'express';
import multer from 'multer';
import { promises as fs } from 'fs';
import { join, resolve } from 'path';

const router = Router();

const DOCS_DIR = resolve(process.cwd(), '../../Docs');
const UPLOADS_DIR = resolve(DOCS_DIR, 'uploads');

// Ensure Docs/uploads directory exists
fs.mkdir(UPLOADS_DIR, { recursive: true }).catch(() => {});

// Store uploads in Docs/uploads/
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    cb(null, file.originalname);
  },
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    const allowed = ['.pdf', '.txt', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.csv', '.xls', '.xlsx'];
    const ext = '.' + file.originalname.split('.').pop()?.toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, TXT, DOC, DOCX, PNG, JPG, CSV, XLS, XLSX files are allowed'));
    }
  },
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
});

// GET /api/documents - List all documents
router.get('/', (_req: Request, res: Response) => {
  res.json({ documents: [] });
});

// POST /api/documents/upload - Upload a document
router.post('/upload', (req: Request, res: Response) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ error: `Upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }
    return res.status(201).json({
      success: true,
      fileName: req.file.originalname,
      path: join('Docs', 'uploads', req.file.originalname),
      size: req.file.size,
    });
  });
});

// GET /api/documents/:id - Get document details
router.get('/:id', (_req: Request, res: Response) => {
  res.json({ document: null });
});

// DELETE /api/documents/:id - Delete document
router.delete('/:id', (_req: Request, res: Response) => {
  res.json({ success: true });
});

export default router;
