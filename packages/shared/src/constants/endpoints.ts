export const API_ENDPOINTS = {
  documents: {
    list: '/api/documents',
    upload: '/api/documents/upload',
    get: (id: string) => `/api/documents/${id}`,
    delete: (id: string) => `/api/documents/${id}`,
  },
  chat: {
    analyze: '/api/chat/analyze',
    history: (documentId: string) => `/api/chat/history/${documentId}`,
  },
  models: {
    list: '/api/models',
  },
  search: {
    query: '/api/search',
  },
  health: '/api/health',
};

export const API_TIMEOUT = 30000; // 30 seconds
