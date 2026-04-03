import { IndexedDocument } from './analysisMemory';

export interface DocumentSearchResult {
  file: string;
  filePath: string;
  page: number;
  snippet: string;
}

/**
 * Extract full text for a specific page from a document using [[PAGE:N]] markers.
 */
export const getPageText = (doc: IndexedDocument, page: number): string => {
  const startMarker = `[[PAGE:${page}]]`;
  const startIdx = doc.content.indexOf(startMarker);
  if (startIdx === -1) return '';

  const textStart = startIdx + startMarker.length;
  // Find next page marker or end of content
  const nextMarkerMatch = doc.content.indexOf('[[PAGE:', textStart);
  const textEnd = nextMarkerMatch !== -1 ? nextMarkerMatch : doc.content.length;
  return doc.content.slice(textStart, textEnd).replace(/\s+/g, ' ').trim();
};

const normalizeForSearch = (value: string): string =>
  value
    .toLowerCase()
    .replace(/\[\[PAGE:\d+\]\]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const inferPageNumber = (content: string, index: number, pageCount: number): number => {
  const markerMatches = [...content.slice(0, index).matchAll(/\[\[PAGE:(\d+)\]\]/g)];
  if (markerMatches.length > 0) {
    const lastMatch = markerMatches[markerMatches.length - 1];
    return Number(lastMatch[1]);
  }

  return Math.max(
    1,
    Math.min(
      pageCount || 1,
      Math.floor((index / Math.max(1, content.length)) * (pageCount || 1)) + 1
    )
  );
};

const buildQueryVariants = (rawQuery: string, terms: string[]): string[] => {
  const variants = [
    rawQuery,
    terms.join(' '),
    rawQuery.replace(/[-_/]+/g, ' '),
    rawQuery.replace(/[^a-z0-9]/g, ''),
    normalizeForSearch(rawQuery),
    // Also search for individual meaningful terms (4+ chars) so questions get matches
    ...terms.filter((t) => t.length >= 4),
  ];

  return [...new Set(variants.map((v) => v.trim()).filter((v) => v.length >= 2))];
};

export const searchDocuments = (
  documents: IndexedDocument[],
  query: string,
  preferredPath?: string,
  limit = 20
): DocumentSearchResult[] => {
  const rawQuery = query.trim().toLowerCase();
  if (!rawQuery) return [];

  const stopWords = new Set([
    'what', 'which', 'where', 'when', 'why', 'how', 'the', 'and', 'for', 'with',
    'from', 'that', 'this', 'your', 'have', 'page', 'file', 'check', 'first',
    'should', 'would', 'could', 'please', 'into', 'about', 'there', 'they', 'them'
  ]);

  const terms = rawQuery
    .split(/[^a-z0-9]+/)
    .map((term) => term.trim())
    .filter((term) => term && !stopWords.has(term) && (term.length > 2 || /\d/.test(term) || rawQuery.length <= 4));

  const queryVariants = buildQueryVariants(rawQuery, terms);

  const orderedDocs = preferredPath
    ? [
        ...documents.filter((doc) => doc.path === preferredPath),
        ...documents.filter((doc) => doc.path !== preferredPath),
      ]
    : documents;

  const perDocResults: DocumentSearchResult[][] = [];

  for (const doc of orderedDocs) {
    const docResults: DocumentSearchResult[] = [];
    const seenPages = new Set<number>();
    const contentLower = doc.content.toLowerCase();

    // Use the raw query as primary search term for exact matching
    const searchVariants = queryVariants.filter(v => contentLower.includes(v));
    // If no exact matches, try normalized
    const effectiveVariants = searchVariants.length > 0
      ? searchVariants
      : queryVariants;

    for (const variant of effectiveVariants) {
      let cursor = 0;

      while (true) {
        const index = contentLower.indexOf(variant, cursor);
        if (index === -1) break;

        const page = inferPageNumber(doc.content, index, doc.pageCount || 1);

        if (!seenPages.has(page)) {
          seenPages.add(page);
          const start = Math.max(0, index - 100);
          const end = Math.min(doc.content.length, index + variant.length + 150);
          const snippet = doc.content
            .slice(start, end)
            .replace(/\[\[PAGE:\d+\]\]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          docResults.push({ file: doc.name, filePath: doc.path, page, snippet });
        }

        cursor = index + Math.max(variant.length, 1);
      }
    }

    // Fallback: normalized search if nothing found
    if (docResults.length === 0) {
      const normalizedContent = normalizeForSearch(doc.content);
      for (const variant of queryVariants) {
        const normalizedVariant = normalizeForSearch(variant);
        if (!normalizedVariant) continue;

        let cursor = 0;
        while (true) {
          const index = normalizedContent.indexOf(normalizedVariant, cursor);
          if (index === -1) break;

          const page = Math.max(
            1,
            Math.min(
              doc.pageCount || 1,
              Math.floor((index / Math.max(1, normalizedContent.length)) * (doc.pageCount || 1)) + 1
            )
          );

          if (!seenPages.has(page)) {
            seenPages.add(page);
            const start = Math.max(0, index - 80);
            const end = Math.min(normalizedContent.length, index + normalizedVariant.length + 140);
            const snippet = normalizedContent.slice(start, end).trim();
            docResults.push({ file: doc.name, filePath: doc.path, page, snippet });
          }

          cursor = index + Math.max(normalizedVariant.length, 1);
        }
      }
    }

    perDocResults.push(docResults);
  }

  const merged: DocumentSearchResult[] = [];
  let row = 0;
  let added = true;

  while (merged.length < limit && added) {
    added = false;
    for (const docResults of perDocResults) {
      if (row < docResults.length) {
        merged.push(docResults[row]);
        added = true;
        if (merged.length >= limit) break;
      }
    }
    row += 1;
  }

  return merged;
};
