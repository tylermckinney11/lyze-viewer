export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  tokenCount?: number;
  compressed?: boolean;
}

export interface Conversation {
  id: string;
  documentId: string;
  messages: Message[];
  contextPrompt: string;
  machineInfo: MachineInfo;
  compressedMessages?: CompressedMessage[];
  useCompression: boolean;
  maxMessages: number;
  createdAt: string;
  updatedAt: string;
}

export interface MachineInfo {
  model?: string;
  serialNumber?: string;
  issue?: string;
  currentFindings?: string;
}

export interface CompressedMessage {
  id: string;
  summary: string;
  messageCount: number;
  timestamp: string;
}
