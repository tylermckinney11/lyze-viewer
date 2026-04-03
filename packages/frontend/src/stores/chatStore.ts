import { create } from 'zustand';
import { Message, MachineInfo } from '@lyze-viewer/shared';

interface ChatStore {
  messages: Message[];
  isLoading: boolean;
  streamingText: string;
  contextPrompt: string;
  machineInfo: MachineInfo;
  useCompression: boolean;
  maxMessages: number;
  addMessage: (message: Message) => void;
  setStreamingText: (text: string) => void;
  setIsLoading: (loading: boolean) => void;
  setContextPrompt: (prompt: string) => void;
  setMachineInfo: (info: MachineInfo) => void;
  toggleCompression: () => void;
  setMaxMessages: (max: number) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  isLoading: false,
  streamingText: '',
  contextPrompt: '',
  machineInfo: {},
  useCompression: false,
  maxMessages: 20,
  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),
  setStreamingText: (text) => set({ streamingText: text }),
  setIsLoading: (loading) => set({ isLoading: loading }),
  setContextPrompt: (prompt) => set({ contextPrompt: prompt }),
  setMachineInfo: (info) => set({ machineInfo: info }),
  toggleCompression: () =>
    set((state) => ({
      useCompression: !state.useCompression,
    })),
  setMaxMessages: (max) => set({ maxMessages: max }),
  clearMessages: () => set({ messages: [] }),
}));
