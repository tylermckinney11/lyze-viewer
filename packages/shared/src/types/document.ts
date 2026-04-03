export interface Document {
  id: string;
  filename: string;
  contentHash: string;
  uploadedAt: string;
  size: number;
  pageCount?: number;
  processed?: boolean;
}

export interface DocumentMetadata {
  filename: string;
  uploadedAt: string;
  size: number;
  contentHash: string;
}

export interface Chunk {
  id: string;
  documentId: string;
  content: string;
  pageNumber?: number;
  chunkIndex: number;
  tokenCount: number;
}
