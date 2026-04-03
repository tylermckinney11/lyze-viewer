export interface SearchQuery {
  documentId: string;
  query: string;
  limit?: number;
  useSemanticSearch?: boolean;
}

export interface SearchResult {
  id: string;
  chunkId: string;
  content: string;
  pageNumber?: number;
  relevance: number;
  snippet: string;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  totalCount: number;
}
