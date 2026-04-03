import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_OLLAMA_HOST } from '@lyze-viewer/shared';

interface SettingsStore {
  ollamaUrl: string;
  selectedModel: string;
  theme: 'light' | 'dark';
  connectedToOllama: boolean;
  setOllamaUrl: (url: string) => void;
  setSelectedModel: (model: string) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setConnectedToOllama: (connected: boolean) => void;
}

export const useSettingsStore = create<SettingsStore>(
  persist(
    (set) => ({
      ollamaUrl: DEFAULT_OLLAMA_HOST,
      selectedModel: '',
      theme: 'light',
      connectedToOllama: false,
      setOllamaUrl: (url: string) => set({ ollamaUrl: url }),
      setSelectedModel: (model: string) => set({ selectedModel: model }),
      setTheme: (theme: 'light' | 'dark') => set({ theme }),
      setConnectedToOllama: (connected: boolean) => set({ connectedToOllama: connected }),
    }),
    {
      name: 'lyze-settings',
    }
  ) as any
);
