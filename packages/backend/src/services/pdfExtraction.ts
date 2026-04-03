import { promises as fs } from 'fs';
import { createRequire } from 'module';
import { createCanvas } from 'canvas';
import { createHash } from 'crypto';
import { join, resolve } from 'path';
import Tesseract from 'tesseract.js';
import * as XLSX from 'xlsx';

const require = createRequire(import.meta.url);
const pdfjs = require('../../../../node_modules/pdfjs-dist/legacy/build/pdf.js');

const CACHE_DIR = resolve(process.cwd(), '../../.text-cache');

export interface ExtractedDocumentText {
  content: string;
  pageCount: number;
  usedOcr: boolean;
}

const OCR_SCALE = 1.5;
const MIN_CHARS_PER_PAGE = 30;
const NUM_OCR_WORKERS = 4;

/**
 * Extract text from every page of a PDF using pdfjs text layer first,
 * then OCR for any pages that lack sufficient text.
 * Every page gets a [[PAGE:N]] marker for accurate search mapping.
 * Results are cached to disk so OCR doesn't need to re-run on restarts.
 */
export const extractDocumentText = async (fullPath: string): Promise<ExtractedDocumentText> => {
  const lower = fullPath.toLowerCase();

  if (lower.endsWith('.txt')) {
    return {
      content: await fs.readFile(fullPath, 'utf-8'),
      pageCount: 1,
      usedOcr: false,
    };
  }

  if (lower.endsWith('.csv')) {
    const text = await fs.readFile(fullPath, 'utf-8');
    return { content: text, pageCount: 1, usedOcr: false };
  }

  if (lower.endsWith('.xls') || lower.endsWith('.xlsx')) {
    const buffer = await fs.readFile(fullPath);
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const parts: string[] = [];
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(sheet);
      parts.push(`[Sheet: ${sheetName}]\n${csv}`);
    }
    return { content: parts.join('\n\n'), pageCount: workbook.SheetNames.length, usedOcr: false };
  }

  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    const imageBuffer = await fs.readFile(fullPath);
    const worker = await Tesseract.createWorker('eng');
    try {
      const result = await worker.recognize(imageBuffer);
      const text = result.data.text.replace(/\s+/g, ' ').trim();
      return { content: text, pageCount: 1, usedOcr: true };
    } finally {
      await worker.terminate();
    }
  }

  if (!lower.endsWith('.pdf')) {
    return { content: '', pageCount: 1, usedOcr: false };
  }

  // Check disk cache first
  const buffer = await fs.readFile(fullPath);
  const fileHash = createHash('sha256').update(buffer).digest('hex').slice(0, 16);
  const cacheFile = join(CACHE_DIR, `${fileHash}.json`);

  try {
    const cached = JSON.parse(await fs.readFile(cacheFile, 'utf-8'));
    if (cached.content && cached.pageCount) {
      console.log(`[pdfExtraction] Cache hit for ${fullPath}`);
      return { content: cached.content, pageCount: cached.pageCount, usedOcr: cached.usedOcr ?? false };
    }
  } catch {
    // No cache, proceed with extraction
  }

  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  }).promise;

  const pageCount: number = pdf.numPages;
  const pageTexts: string[] = new Array(pageCount).fill('');
  const ocrNeeded: number[] = [];

  // ---- Pass 1: fast text-layer extraction for every page ----
  for (let i = 1; i <= pageCount; i++) {
    try {
      const page = await pdf.getPage(i);
      const tc = await page.getTextContent();
      const text = tc.items
        .map((it: { str?: string }) => it.str ?? '')
        .join(' ')
        .trim();
      if (text.length >= MIN_CHARS_PER_PAGE) {
        pageTexts[i - 1] = text;
      } else {
        ocrNeeded.push(i);
      }
    } catch {
      ocrNeeded.push(i);
    }
  }

  console.log(
    `[pdfExtraction] ${fullPath}: ${pageCount} pages, ` +
    `${pageCount - ocrNeeded.length} text-extracted, ${ocrNeeded.length} need OCR`
  );

  // ---- Pass 2: OCR pages that have no/insufficient text ----
  let usedOcr = false;

  if (ocrNeeded.length > 0) {
    usedOcr = true;
    const workerCount = Math.min(NUM_OCR_WORKERS, ocrNeeded.length);
    const workers: Tesseract.Worker[] = [];

    for (let w = 0; w < workerCount; w++) {
      workers.push(await Tesseract.createWorker('eng'));
    }

    try {
      // Process in parallel batches
      for (let batch = 0; batch < ocrNeeded.length; batch += workerCount) {
        const chunk = ocrNeeded.slice(batch, batch + workerCount);
        const results = await Promise.all(
          chunk.map(async (pageNum, idx) => {
            const page = await pdf.getPage(pageNum);
            const viewport = page.getViewport({ scale: OCR_SCALE });
            const canvas = createCanvas(
              Math.ceil(viewport.width),
              Math.ceil(viewport.height)
            );
            const ctx = canvas.getContext('2d');
            await page.render({ canvasContext: ctx as never, viewport }).promise;
            const image = canvas.toBuffer('image/png');
            const worker = workers[idx % workers.length];
            const result = await worker.recognize(image);
            return {
              pageNum,
              text: result.data.text.replace(/\s+/g, ' ').trim(),
            };
          })
        );

        for (const { pageNum, text } of results) {
          pageTexts[pageNum - 1] = text;
        }

        const done = Math.min(batch + workerCount, ocrNeeded.length);
        if (done % 20 === 0 || done === ocrNeeded.length) {
          console.log(`[pdfExtraction] OCR progress: ${done}/${ocrNeeded.length} pages`);
        }
      }
    } finally {
      await Promise.all(workers.map((w) => w.terminate()));
    }
  }

  // ---- Combine with [[PAGE:N]] markers ----
  const content = pageTexts
    .map((text, idx) => (text ? `[[PAGE:${idx + 1}]]\n${text}` : ''))
    .filter(Boolean)
    .join('\n\n');

  const result = { content, pageCount, usedOcr };

  // Cache to disk
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(cacheFile, JSON.stringify(result));
    console.log(`[pdfExtraction] Cached extraction for ${fullPath}`);
  } catch (err) {
    console.warn('[pdfExtraction] Cache write failed:', err);
  }

  return result;
};
