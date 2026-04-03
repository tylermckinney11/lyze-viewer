import { z } from 'zod';

export const DocumentSchema = z.object({
  id: z.string().uuid(),
  filename: z.string(),
  contentHash: z.string(),
  uploadedAt: z.string().datetime(),
  size: z.number().positive(),
  pageCount: z.number().optional(),
  processed: z.boolean().optional(),
});

export const MessageSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  timestamp: z.string().datetime(),
  tokenCount: z.number().optional(),
  compressed: z.boolean().optional(),
});

export const MachineInfoSchema = z.object({
  model: z.string().optional(),
  serialNumber: z.string().optional(),
  issue: z.string().optional(),
  currentFindings: z.string().optional(),
});

export const SearchQuerySchema = z.object({
  documentId: z.string().uuid(),
  query: z.string().min(1),
  limit: z.number().positive().default(10),
  useSemanticSearch: z.boolean().optional(),
});
