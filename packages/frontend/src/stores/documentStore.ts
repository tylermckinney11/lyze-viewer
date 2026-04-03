import { create } from 'zustand';
import { Document } from '@lyze-viewer/shared';

interface DocumentStore {
  activeDocument: Document | null;
  documentList: Document[];
  currentPage: number;
  setActiveDocument: (doc: Document | null) => void;
  setDocumentList: (docs: Document[]) => void;
  setCurrentPage: (page: number) => void;
}

export const useDocumentStore = create<DocumentStore>((set) => ({
  activeDocument: null,
  documentList: [],
  currentPage: 1,
  setActiveDocument: (doc) => set({ activeDocument: doc, currentPage: 1 }),
  setDocumentList: (docs) => set({ documentList: docs }),
  setCurrentPage: (page) => set({ currentPage: page }),
}));
