import { Router, Request, Response } from 'express';
import { listOllamaModels } from '../services/ollama';

const router = Router();

// GET /api/models - List available Ollama models
// Accepts optional X-Ollama-Host header to override the configured host
router.get('/', async (req: Request, res: Response) => {
  try {
    const hostOverride = req.headers['x-ollama-host'] as string | undefined;
    const models = await listOllamaModels(hostOverride);
    res.json({ models });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch models';
    res.status(502).json({ error: message, models: [] });
  }
});

export default router;
