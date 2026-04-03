import { Router } from 'express';
import { promises as fs } from 'fs';
import { join, resolve, isAbsolute } from 'path';

const router = Router();

// Project root is 2 levels up from packages/backend
const PROJECT_ROOT = resolve(process.cwd(), '../..');

interface FileInfo {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
}

const resolveSafePath = (requestedPath: string): string | null => {
  const resolvedPath = isAbsolute(requestedPath)
    ? resolve(requestedPath)
    : resolve(join(PROJECT_ROOT, requestedPath));

  // Must stay within project root
  if (!resolvedPath.startsWith(PROJECT_ROOT)) {
    return null;
  }

  return resolvedPath;
};

// GET /api/files/root — returns the project root path
router.get('/root', (_req, res): void => {
  res.json({ root: PROJECT_ROOT });
});

// GET /api/files/list?path=/some/path
router.get('/list', async (req, res): Promise<void> => {
  try {
    const requestedPath = req.query.path as string || 'Docs';

    const resolvedPath = resolveSafePath(requestedPath);
    if (!resolvedPath) {
      res.status(400).json({ error: 'Invalid path' });
      return;
    }

    const basePath = requestedPath;
    const files: FileInfo[] = [];

    try {
      const entries = await fs.readdir(resolvedPath, { withFileTypes: true });
      
      // Add parent directory entry if not already at project root
      const isAtRoot = resolvedPath === PROJECT_ROOT;
      if (!isAtRoot) {
        const parentPath = resolve(resolvedPath, '..');
        if (parentPath.startsWith(PROJECT_ROOT)) {
          files.push({
            name: '..',
            path: parentPath,
            size: 0,
            isDirectory: true,
          });
        }
      }

      for (const entry of entries) {
        const fullPath = join(resolvedPath, entry.name);
        const stat = await fs.stat(fullPath);
        const entryRelPath = isAbsolute(basePath)
          ? join(basePath, entry.name)
          : join(basePath, entry.name);
        
        // Only include supported file types and directories
        const supportedExts = ['.pdf', '.txt', '.doc', '.docx', '.png', '.jpg', '.jpeg', '.csv', '.xls', '.xlsx'];
        if (entry.isDirectory() || supportedExts.some(ext => entry.name.toLowerCase().endsWith(ext))) {
          files.push({
            name: entry.name,
            path: entryRelPath,
            size: stat.size,
            isDirectory: entry.isDirectory(),
          });
        }
      }
      
      // Sort: directories first, then alphabetically
      files.sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) {
          return b.isDirectory ? 1 : -1;
        }
        return a.name.localeCompare(b.name);
      });

      res.json({ files, path: resolvedPath, root: PROJECT_ROOT });
    } catch (error: any) {
      res.status(404).json({ error: `Directory not found: ${basePath}` });
    }
  } catch (error) {
    console.error('Error listing files:', error);
    res.status(500).json({ error: 'Failed to list files' });
  }
});

// GET /api/files/raw?path=Docs/file.pdf
router.get('/raw', async (req, res): Promise<void> => {
  try {
    const requestedPath = req.query.path as string;

    if (!requestedPath) {
      res.status(400).json({ error: 'Missing file path' });
      return;
    }

    const resolvedPath = resolveSafePath(requestedPath);
    if (!resolvedPath) {
      res.status(400).json({ error: 'Invalid path' });
      return;
    }

    const stat = await fs.stat(resolvedPath);
    if (!stat.isFile()) {
      res.status(400).json({ error: 'Requested path is not a file' });
      return;
    }

    res.sendFile(resolvedPath);
  } catch (_error) {
    res.status(404).json({ error: 'File not found' });
  }
});

export default router;
