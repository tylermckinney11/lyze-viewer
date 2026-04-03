import axios, { AxiosInstance } from 'axios';
import { DEFAULT_BACKEND_URL } from '@lyze-viewer/shared';

const apiClient: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || DEFAULT_BACKEND_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Ollama host header from localStorage on every request so the backend
// can forward requests to the user-configured Ollama instance.
apiClient.interceptors.request.use((reqConfig) => {
  try {
    const stored = localStorage.getItem('lyze-settings');
    if (stored) {
      const parsed = JSON.parse(stored) as { state?: { ollamaUrl?: string } };
      const url = parsed?.state?.ollamaUrl;
      if (url) reqConfig.headers['X-Ollama-Host'] = url;
    }
  } catch {
    // ignore
  }
  return reqConfig;
});

export default apiClient;
