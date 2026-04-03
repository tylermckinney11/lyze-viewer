export interface IndexedDocument {
  name: string;
  path: string;
  content: string;
  pageCount: number;
}

interface AnalysisState {
  model: string;
  contextPrompt: string;
  summary: string;
  documents: IndexedDocument[];
  initializedAt: string | null;
}

const state: AnalysisState = {
  model: 'llama3.2',
  contextPrompt: '',
  summary: '',
  documents: [],
  initializedAt: null,
};

export const setAnalysisState = (next: Partial<AnalysisState>) => {
  if (typeof next.model === 'string') state.model = next.model;
  if (typeof next.contextPrompt === 'string') state.contextPrompt = next.contextPrompt;
  if (typeof next.summary === 'string') state.summary = next.summary;
  if (Array.isArray(next.documents)) state.documents = next.documents;
  if (typeof next.initializedAt === 'string' || next.initializedAt === null) {
    state.initializedAt = next.initializedAt;
  }
};

export const getAnalysisState = (): AnalysisState => ({
  model: state.model,
  contextPrompt: state.contextPrompt,
  summary: state.summary,
  documents: state.documents,
  initializedAt: state.initializedAt,
});

export const hasIndexedDocuments = (): boolean => state.documents.length > 0;
