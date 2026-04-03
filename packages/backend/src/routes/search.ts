import { Router, Request, Response } from 'express';
import { join, resolve, isAbsolute } from 'path';
import { generateWithOllama, resolveModelName } from '../services/ollama';
import { getAnalysisState, setAnalysisState } from '../services/analysisMemory';
import { searchDocuments } from '../services/documentSearch';
import { extractDocumentText } from '../services/pdfExtraction';

const router = Router();
const PROJECT_ROOT = resolve(process.cwd(), '../..');

interface InitializeFile {
  name: string;
  path: string;
}

// Accepts both absolute paths (from DirectoryBrowser) and relative paths (from upload).
const toSafeAbsolutePath = (inputPath: string): string | null => {
  if (inputPath.includes('..')) return null;
  const full = isAbsolute(inputPath) ? resolve(inputPath) : resolve(join(PROJECT_ROOT, inputPath));
  // Must be inside the project root
  if (!full.startsWith(PROJECT_ROOT + '/') && full !== PROJECT_ROOT) return null;
  return full;
};



// POST /api/search/initialize - Initialize folder analysis
router.post('/initialize', (req: Request, res: Response) => {
  (async () => {
    try {
      const files = (Array.isArray(req.body?.files) ? req.body.files : []) as InitializeFile[];
      const requestedModel = typeof req.body?.model === 'string' && req.body.model.trim() ? req.body.model.trim() : '';
      const model = await resolveModelName(requestedModel);
      const contextPrompt = typeof req.body?.contextPrompt === 'string' ? req.body.contextPrompt : '';

      const documents: Array<{ name: string; path: string; content: string; pageCount: number }> = [];
      const skipped: string[] = [];

      for (const file of files) {
        if (!file?.path || !file?.name) continue;
        const fullPath = toSafeAbsolutePath(file.path);
        if (!fullPath) {
          skipped.push(file.path);
          continue;
        }

        try {
          const parsed = await extractDocumentText(fullPath);
          const content = parsed.content;
          if (content.trim().length > 0) {
            documents.push({
              name: file.name,
              path: file.path,
              content,
              pageCount: parsed.pageCount,
            });
          } else {
            documents.push({
              name: file.name,
              path: file.path,
              content: `Text extraction unavailable for ${file.name}. Use this document by filename/path reference.`,
              pageCount: 1,
            });
            skipped.push(file.path);
          }
        } catch (_err) {
          documents.push({
            name: file.name,
            path: file.path,
            content: `Failed to parse ${file.name}, but keep it in analysis scope by path reference.`,
            pageCount: 1,
          });
          skipped.push(file.path);
        }
      }

      // Save documents immediately — search works as soon as text is extracted.
      setAnalysisState({
        model,
        contextPrompt,
        summary: '',
        documents,
        initializedAt: new Date().toISOString(),
      });

      res.json({
        success: true,
        indexedCount: documents.length,
        skippedCount: skipped.length,
        skipped,
        message: `Initialized analysis with ${documents.length} parsed file(s)`,
      });

      // Generate summary in background (non-blocking — used only to enrich chat context).
      if (documents.length > 0) {
        const bgPrompt = [
          'Create a concise technical index of the following documents.',
          'List key systems, topics, and procedures. Be brief.',
          contextPrompt ? `Context:\n${contextPrompt}` : '',
          'Documents:',
          ...documents.map((d, idx) => `[Doc ${idx + 1}] ${d.name}\n${d.content.slice(0, 3000)}`),
        ].filter(Boolean).join('\n');

        generateWithOllama(model, bgPrompt, undefined, 90_000)
          .then((summary) => setAnalysisState({ summary }))
          .catch(() => { /* summary is optional — chat works without it */ });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Initialization failed';
      res.status(500).json({ error: message });
    }
  })();
});

// POST /api/search - Search documents
router.post('/', (req: Request, res: Response) => {
  try {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query) {
      res.status(400).json({ error: 'Search query is required', results: [] });
      return;
    }

    const activePath = typeof req.body?.activePath === 'string' ? req.body.activePath : '';
    const state = getAnalysisState();
    const results = searchDocuments(state.documents, query, activePath, 200);
    res.json({ results });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Search failed';
    res.status(500).json({ error: message, results: [] });
  }
});

export default router;
