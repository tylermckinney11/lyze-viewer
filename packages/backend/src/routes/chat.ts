import { Router, Request, Response } from 'express';
import { getAnalysisState } from '../services/analysisMemory';
import { generateWithOllama, resolveModelName } from '../services/ollama';
import { searchDocuments, getPageText } from '../services/documentSearch';

const router = Router();

// POST /api/chat/analyze - Stream chat analysis
router.post('/analyze', async (req: Request, res: Response) => {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Message is required' });
      return;
    }

    // Parse conversation history for context
    const historyMessages = Array.isArray(req.body?.history) ? req.body.history : [];
    const conversationContext = historyMessages
      .filter((m: any) => m && typeof m.role === 'string' && typeof m.content === 'string')
      .slice(-10)
      .map((m: any) => {
        const prefix = m.role === 'user' ? 'User' : 'Assistant';
        const content = m.content.length > 500 ? m.content.slice(0, 500) + '...' : m.content;
        return `${prefix}: ${content}`;
      })
      .join('\n');

    const state = getAnalysisState();
    const hostOverride = req.headers['x-ollama-host'] as string | undefined;
    const requestedModel = typeof req.body?.model === 'string' && req.body.model.trim()
      ? req.body.model.trim()
      : state.model || '';
    const model = await resolveModelName(requestedModel, hostOverride);
    const contextPrompt = typeof req.body?.contextPrompt === 'string' && req.body.contextPrompt.trim()
      ? req.body.contextPrompt.trim()
      : state.contextPrompt;

    const documentContext = state.documents
      .slice(0, 6)
      .map((doc, idx) => `[${idx + 1}] ${doc.name} (${doc.pageCount} pages)\n${doc.content.slice(0, 8000)}`)
      .join('\n\n');
    // Extract meaningful keywords from the question
    const allStopWords = new Set(['what','which','where','when','will','would','could','should',
      'does','have','that','this','with','from','about','them','they','there','your','into',
      'please','much','many','need','want','know','tell','help','find','show','give','make',
      'like','just','also','very','only','some','more','than','then','been','most','such',
      'each','other','were','being','over','same','down','after','before','between','under']);
    const keyTerms = message
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t: string) => t.length >= 3 && !allStopWords.has(t));

    // Search for each key term individually to get broad coverage
    const allResults: Array<{ file: string; filePath: string; page: number; snippet: string }> = [];
    for (const term of keyTerms.slice(0, 6)) {
      allResults.push(...searchDocuments(state.documents, term, undefined, 50));
    }

    // Score each result by how many query terms appear in its page text
    const scored: Array<{ ref: typeof allResults[0]; score: number; pageText: string }> = [];
    const seenPages = new Set<string>();

    for (const ref of allResults) {
      const pgKey = `${ref.filePath}:${ref.page}`;
      if (seenPages.has(pgKey)) continue;
      seenPages.add(pgKey);

      const doc = state.documents.find((d) => d.path === ref.filePath);
      if (!doc) continue;

      const pageText = getPageText(doc, ref.page);
      const textLower = (pageText || ref.snippet).toLowerCase();
      let score = 0;
      for (const term of keyTerms) {
        if (textLower.includes(term)) score += 1;
      }
      scored.push({ ref, score, pageText: pageText || ref.snippet });
    }

    // Sort by score (most matching terms first)
    scored.sort((a, b) => b.score - a.score);
    const topResults = scored.slice(0, 20);

    // Build context with full page text for highest scoring results
    let referencePrompt = '';
    if (topResults.length > 0) {
      const pageTexts: string[] = [];
      let totalChars = 0;
      const MAX_CONTEXT = 24000;

      for (const { ref, pageText } of topResults) {
        if (totalChars + pageText.length > MAX_CONTEXT) {
          const remaining = MAX_CONTEXT - totalChars;
          if (remaining > 200) {
            pageTexts.push(`[${ref.file} - page ${ref.page}]:\n${pageText.slice(0, remaining)}`);
          }
          break;
        }
        pageTexts.push(`[${ref.file} - page ${ref.page}]:\n${pageText}`);
        totalChars += pageText.length;
      }

      referencePrompt = `RELEVANT DOCUMENT EXCERPTS (from actual indexed PDFs — this is real content from the documents):\n\n${pageTexts.join('\n\n')}`;
    }

    const uniqueRefs = topResults.slice(0, 10).map((s) => s.ref);

    const prompt = [
      'You are a technical excavator manual assistant with DIRECT ACCESS to indexed documents.',
      'You have the actual text from the PDFs loaded below. NEVER say you cannot access the documents.',
      'Answer ONLY using the document excerpts and text provided. Quote directly when possible.',
      'CRITICAL: Only reference page numbers that appear in the RELEVANT DOCUMENT EXCERPTS below.',
      'Do NOT guess or make up page numbers. Format references as: filename.pdf - page N',
      contextPrompt ? `Machine Context:\n${contextPrompt}` : '',
      conversationContext ? `PREVIOUS CONVERSATION:\n${conversationContext}\n\n(Continue the conversation naturally, referencing prior exchanges when relevant.)` : '',
      referencePrompt,
      documentContext ? `Document overview (first pages of each):\n${documentContext}` : '',
      state.summary ? `Summary:\n${state.summary}` : '',
      `User Question: ${message}`,
    ].join('\n\n');

    const answer = await generateWithOllama(model, prompt, hostOverride);
    const referenceText = uniqueRefs.length > 0
      ? `Relevant references:\n${uniqueRefs.slice(0, 10).map((ref) => `- ${ref.file} - page ${ref.page}`).join('\n')}`
      : '';

    res.json({
      answer: `${referenceText ? `${referenceText}\n\n` : ''}${answer}`,
      model,
      indexedCount: state.documents.length,
      initializedAt: state.initializedAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Chat analysis failed';
    res.status(500).json({ error: message });
  }
});

// GET /api/chat/history/:documentId - Get chat history
router.get('/history/:documentId', (_req: Request, res: Response) => {
  res.json({ messages: [] });
});

export default router;
