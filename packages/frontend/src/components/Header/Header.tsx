import { useEffect, useRef, useState } from 'react';
import { useSettingsStore } from '../../stores/settingsStore';
import { DEFAULT_OLLAMA_HOST } from '@lyze-viewer/shared';

const HelpModal = ({ onClose }: { onClose: () => void }) => (
  <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[100]" onMouseDown={onClose}>
    <div
      className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-lg mx-4 p-6 overflow-y-auto"
      style={{ maxHeight: '90vh' }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">🔍 How to use Lyze Viewer</h2>
        <button onClick={onClose} className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-xl leading-none">✕</button>
      </div>
      <ol className="space-y-5 text-sm text-gray-700 dark:text-gray-300">
        <li className="flex gap-3">
          <span className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs">1</span>
          <div>
            <p className="font-semibold text-gray-900 dark:text-white mb-1">Load Documents</p>
            <p>Click <strong>📁 Open Directory</strong> to browse and load files from the server, or click <strong>📤 Upload</strong> to upload a file from your computer.</p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Tip: drop files directly into the <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">Docs/</code> folder on the server for the fastest workflow.</p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs">2</span>
          <div>
            <p className="font-semibold text-gray-900 dark:text-white mb-1">Add Custom Context (optional)</p>
            <p>Click <strong>⚙️ Context</strong> and describe the machine, project, or situation. Example: <em>"industrial equipment maintenance manual, hydraulic systems"</em>. This is sent with every question for more accurate answers.</p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs">3</span>
          <div>
            <p className="font-semibold text-gray-900 dark:text-white mb-1">Initialize / Analyze</p>
            <p>Click <strong>🚀 Initial Analyze</strong>. The AI reads and indexes all loaded documents. This may take a minute depending on file size and your hardware. You only need to do this once per session.</p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex-shrink-0 w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-xs">4</span>
          <div>
            <p className="font-semibold text-gray-900 dark:text-white mb-1">Search or Ask Questions</p>
            <p>Use the <strong>search bar</strong> under your documents to jump directly to pages containing a keyword. Use the <strong>💬 Chat panel</strong> on the right to ask natural-language questions about the content.</p>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="flex-shrink-0 w-7 h-7 rounded-full bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold text-xs">★</span>
          <div>
            <p className="font-semibold text-gray-900 dark:text-white mb-1">Choose your Ollama Model</p>
            <p>Use the <strong>Model</strong> dropdown in the top-right header to switch between any models you have installed in Ollama. Larger models (e.g. llama3.1:70b) give better answers but are slower.</p>
          </div>
        </li>
      </ol>
      <button
        onClick={onClose}
        className="mt-6 w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
      >
        Got it
      </button>
    </div>
  </div>
);

export const Header = () => {
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState(localStorage.getItem('lyze-model') || 'llama3.2');
  const [showSettings, setShowSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const settingsRef = useRef<HTMLDivElement>(null);

  const { ollamaUrl, setOllamaUrl } = useSettingsStore();

  // Close popover when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadModels = async (host?: string) => {
    const useHost = host ?? ollamaUrl;
    try {
      const res = await fetch('http://localhost:3232/api/models', {
        headers: { 'X-Ollama-Host': useHost },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.models) && data.models.length > 0) {
        setModels(data.models);
        if (!data.models.includes(selectedModel)) {
          setSelectedModel(data.models[0]);
        }
      }
    } catch {
      // Keep default fallback when backend/ollama is unavailable.
    }
  };

  useEffect(() => { loadModels(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    localStorage.setItem('lyze-model', selectedModel);
  }, [selectedModel]);

  const openSettings = () => {
    setUrlInput(ollamaUrl);
    setTestStatus('idle');
    setShowSettings(true);
  };

  const handleSave = () => {
    const url = urlInput.trim() || DEFAULT_OLLAMA_HOST;
    setOllamaUrl(url);
    loadModels(url);
    setShowSettings(false);
    setTestStatus('idle');
  };

  const handleTest = async () => {
    setTestStatus('testing');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('http://localhost:3232/api/models', {
        headers: { 'X-Ollama-Host': urlInput.trim() || DEFAULT_OLLAMA_HOST },
        signal: controller.signal,
      });
      clearTimeout(timeout);
      setTestStatus(res.ok ? 'ok' : 'fail');
    } catch (_err) {
      clearTimeout(timeout);
      setTestStatus('fail');
    }
  };

  return (
    <>
    <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex justify-between items-center">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          🔍 Lyze Viewer
        </h1>
      </div>

      <div className="flex items-center gap-2">
        <label className="text-xs text-gray-500 dark:text-gray-400">Model</label>
        <select
          value={selectedModel}
          onChange={(e) => setSelectedModel(e.target.value)}
          className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
        >
          {models.length === 0 && <option value={selectedModel}>{selectedModel}</option>}
          {models.map((model) => (
            <option key={model} value={model}>{model}</option>
          ))}
        </select>

        {/* Settings gear */}
        <div className="relative" ref={settingsRef}>
          <button
            onClick={openSettings}
            title="Ollama settings"
            className="p-1.5 text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 rounded hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          >
            ⚙️
          </button>

          {showSettings && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 p-4">
              <p className="text-sm font-semibold text-gray-800 dark:text-white mb-3">Ollama Server</p>

              <label className="text-xs text-gray-500 dark:text-gray-400 mb-1 block">Host URL</label>
              <input
                type="text"
                value={urlInput}
                onChange={(e) => { setUrlInput(e.target.value); setTestStatus('idle'); }}
                placeholder={DEFAULT_OLLAMA_HOST}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 font-mono mb-3"
              />

              <div className="flex items-center gap-2">
                <button
                  onClick={handleTest}
                  disabled={testStatus === 'testing'}
                  className="flex-1 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 disabled:opacity-50"
                >
                  {testStatus === 'testing' ? 'Testing…' : 'Test'}
                </button>
                <button
                  onClick={handleSave}
                  className="flex-1 px-3 py-1.5 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
                  Save
                </button>
              </div>

              {testStatus === 'ok' && (
                <p className="mt-2 text-xs text-green-600 dark:text-green-400">✓ Connected successfully</p>
              )}
              {testStatus === 'fail' && (
                <p className="mt-2 text-xs text-red-600 dark:text-red-400">✗ Could not reach Ollama at this address</p>
              )}

              <p className="mt-3 text-xs text-gray-400 dark:text-gray-500 font-mono truncate">
                Current: {ollamaUrl}
              </p>

              <button
                onClick={() => { setShowSettings(false); setShowHelp(true); }}
                className="mt-3 w-full text-left text-xs text-blue-600 dark:text-blue-400 hover:underline"
              >
                ❓ How do I use Lyze Viewer?
              </button>
            </div>
          )}
        </div>
      </div>
    </header>

    {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}
    </>
  );
};
