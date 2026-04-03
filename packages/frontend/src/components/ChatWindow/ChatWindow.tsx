import { useState, useRef, useEffect, useCallback } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const renderInlineAssistantContent = (text: string) => {
  const pageRegex = /\bpage\s+(\d{1,4})\b/gi;
  const sectionRegex = /\bsection\s+([a-z0-9.\-]+)/gi;

  const parts: Array<{ type: 'text' | 'page' | 'section'; value: string; page?: number }> = [];
  let last = 0;

  const combined: Array<{ index: number; length: number; type: 'page' | 'section'; value: string; page?: number }> = [];

  for (const match of text.matchAll(pageRegex)) {
    combined.push({
      index: match.index || 0,
      length: match[0].length,
      type: 'page',
      value: match[0],
      page: Number(match[1]),
    });
  }

  for (const match of text.matchAll(sectionRegex)) {
    combined.push({
      index: match.index || 0,
      length: match[0].length,
      type: 'section',
      value: match[0],
    });
  }

  combined.sort((a, b) => a.index - b.index);

  for (const token of combined) {
    if (token.index < last) continue;
    if (token.index > last) {
      parts.push({ type: 'text', value: text.slice(last, token.index) });
    }
    parts.push({ type: token.type, value: token.value, page: token.page });
    last = token.index + token.length;
  }

  if (last < text.length) {
    parts.push({ type: 'text', value: text.slice(last) });
  }

  if (parts.length === 0) {
    parts.push({ type: 'text', value: text });
  }

  return (
    <span>
      {parts.map((part, idx) => {
        if (part.type === 'text') {
          return <span key={`text-${idx}`}>{part.value}</span>;
        }

        if (part.type === 'page' && part.page) {
          return (
            <button
              key={`page-${idx}`}
              onClick={() => {
                window.dispatchEvent(new CustomEvent('lyze:navigate-page', { detail: { page: part.page } }));
              }}
              className="mx-1 inline-flex px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-200"
            >
              {part.value}
            </button>
          );
        }

        return (
          <button
            key={`section-${idx}`}
            onClick={() => {
              window.dispatchEvent(new CustomEvent('lyze:search-query', { detail: { query: part.value } }));
            }}
            className="mx-1 inline-flex px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-200"
          >
            {part.value}
          </button>
        );
      })}
    </span>
  );
};

const renderAssistantContent = (text: string) => {
  const filePageRegex = /([A-Za-z0-9][A-Za-z0-9 _().-]*\.(?:pdf|txt|docx?))\s*[-–]\s*page\s+(\d{1,4})/i;

  return (
    <div className="space-y-1 whitespace-pre-wrap">
      {text.split('\n').map((line, idx) => {
        const match = line.match(filePageRegex);

        if (match) {
          const fileName = match[1].trim();
          const page = Number(match[2]);

          return (
            <button
              key={`file-ref-${idx}`}
              onClick={() => {
                window.dispatchEvent(new CustomEvent('lyze:open-reference', { detail: { fileName, page } }));
              }}
              className="block text-left underline decoration-blue-400 text-blue-700 dark:text-blue-300"
            >
              {line}
            </button>
          );
        }

        return <div key={`line-${idx}`}>{renderInlineAssistantContent(line)}</div>;
      })}
    </div>
  );
};

export const ChatWindow = () => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try { const s = sessionStorage.getItem('lyze-chat-messages'); return s ? JSON.parse(s) : []; } catch { return []; }
  });
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const ollamaUrl = useSettingsStore((s) => s.ollamaUrl);

  // Auto-resize textarea as content grows
  const growTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    sessionStorage.setItem('lyze-chat-messages', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    const handleClear = () => setMessages([]);
    window.addEventListener('lyze:clear-workspace', handleClear);
    return () => window.removeEventListener('lyze:clear-workspace', handleClear);
  }, []);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMessage: ChatMessage = { role: 'user', content: trimmed };
    const priorMessages = [...messages];
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    // Reset textarea height after clearing
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    try {
      const res = await fetch('http://localhost:3232/api/chat/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Ollama-Host': ollamaUrl,
        },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: priorMessages.slice(-20),
          model: localStorage.getItem('lyze-model') || 'llama3.2',
          contextPrompt: localStorage.getItem('lyze-context-prompt') || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Chat request failed');
      }
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: data.answer || 'No response returned by model.',
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        // User stopped — add a note so they know it was cancelled
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: '⏹ Response stopped.' },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: `Error: ${error instanceof Error ? error.message : 'Unknown error'}` },
        ]);
      }
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleClearChat = () => {
    if (!window.confirm('Clear chat history?\n\nThis will remove all messages in this conversation.')) return;
    setMessages([]);
    sessionStorage.removeItem('lyze-chat-messages');
  };

  return (
    <div className="w-full h-full bg-white dark:bg-gray-900 p-4 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">💬 Chat</h2>
        <button
          onClick={handleClearChat}
          disabled={messages.length === 0}
          className="px-2 py-1 text-xs bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 rounded disabled:opacity-40"
        >
          Clear Chat
        </button>
      </div>
      <div className="flex-1 border border-gray-200 dark:border-gray-700 rounded-lg p-3 mb-3 bg-gray-50 dark:bg-gray-800 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
            <p>No messages yet. Upload a document and ask a question to get started.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {messages.map((message, idx) => (
              <div
                key={`${message.role}-${idx}`}
                className={`text-sm border rounded px-3 py-2 ${message.role === 'user' ? 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100' : 'bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-800 dark:text-gray-100'}`}
              >
                {message.role === 'assistant' ? renderAssistantContent(message.content) : message.content}
              </div>
            ))}
            {loading && (
              <div className="text-sm bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded px-3 py-2 text-gray-500 dark:text-gray-300">
                Thinking...
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          rows={1}
          placeholder="Ask a question… (Enter to send, Shift+Enter for new line)"
          value={input}
          onChange={(e) => { setInput(e.target.value); growTextarea(); }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none overflow-hidden leading-5"
          style={{ minHeight: '36px', maxHeight: '160px' }}
        />
        {loading ? (
          <button
            onClick={handleStop}
            className="flex-shrink-0 px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-md text-sm font-medium"
          >
            ⏹ Stop
          </button>
        ) : (
          <button
            onClick={handleSend}
            className="flex-shrink-0 px-4 py-2 bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 text-white rounded-md text-sm font-medium disabled:opacity-50"
            disabled={!input.trim()}
          >
            Send
          </button>
        )}
      </div>
    </div>
  );
};
