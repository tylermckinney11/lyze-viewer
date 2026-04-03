import { useCallback } from 'react';
import { useChatStore } from '../stores/chatStore';
import { streamSSE } from '../services/sse-stream';
import { v4 as uuidv4 } from 'uuid';

export const useChat = () => {
  const { addMessage, setStreamingText, setIsLoading, streamingText } = useChatStore();

  const sendMessage = useCallback(
    async (
      message: string,
      documentId: string,
      model: string
    ) => {
      setIsLoading(true);
      setStreamingText('');

      // Add user message
      addMessage({
        id: uuidv4(),
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
      });

      try {
        streamSSE(
          `/api/chat/analyze?documentId=${documentId}&model=${model}`,
          (token) => {
            setStreamingText(streamingText + token);
          },
          (error) => {
            console.error('Chat error:', error);
            setIsLoading(false);
          }
        );
      } catch (error) {
        console.error('Failed to send message:', error);
        setIsLoading(false);
      }
    },
    [addMessage, setStreamingText, setIsLoading, streamingText]
  );

  return { sendMessage, isLoading: useChatStore((s) => s.isLoading) };
};
