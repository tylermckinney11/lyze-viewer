import { useEffect, useState, useRef, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { DirectoryBrowser } from '../DirectoryBrowser/DirectoryBrowser';

// Use the bundled worker from pdfjs-dist
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.js',
  import.meta.url,
).toString();

interface SelectedFile {
  name: string;
  path: string;
}

export const DocumentViewer = () => {
  const [showBrowser, setShowBrowser] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [contextPrompt, setContextPrompt] = useState('');
  const [uploading, setUploading] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [loadedFiles, setLoadedFiles] = useState<SelectedFile[]>(() => {
    try { const s = sessionStorage.getItem('lyze-loaded-files'); return s ? JSON.parse(s) : []; } catch { return []; }
  });
  const [activeFilePath, setActiveFilePath] = useState<string | null>(() => sessionStorage.getItem('lyze-active-file') || null);
  const [activePage, setActivePage] = useState<number>(() => {
    const s = sessionStorage.getItem('lyze-active-page'); return s ? Number(s) || 1 : 1;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Array<{ file: string; filePath: string; page: number; snippet: string }>>([]);
  const [activeSearchIndex, setActiveSearchIndex] = useState<number>(0);
  const [activeTextContent, setActiveTextContent] = useState<string | null>(null);
  const [isFilePaneMinimized, setIsFilePaneMinimized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [pdfWidth, setPdfWidth] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleSearchRef = useRef<((overrideQuery?: string, autoNavigate?: boolean) => Promise<void>) | null>(null);
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const pdfScrollRef = useRef<HTMLDivElement>(null);

  // Track pdf pane width for responsive page sizing
  const pdfPaneRef = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => {
      setPdfWidth(entry.contentRect.width - 16);
    });
    ro.observe(node);
  }, []);

  const handleFullscreen = () => {
    const el = viewerContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleFileSelected = (files: SelectedFile[]) => {
    setLoadedFiles(files);
    setActiveFilePath(files[0]?.path ?? null);
    setActivePage(1);
    setActiveTextContent(null);
    setSearchResults([]);
    setUploadStatus(null);
  };

  const handleSearch = async (overrideQuery?: string, autoNavigate = false) => {
    const query = (overrideQuery ?? searchQuery).trim();
    if (!query) return;

    setSearching(true);
    try {
      const res = await fetch('http://localhost:3232/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, activePath: '' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Search failed');
      const results = Array.isArray(data.results) ? data.results : [];
      setSearchResults(results);
      setActiveSearchIndex(0);
      if (results.length === 0) {
        setUploadStatus(`⚠️ No results for "${query}". Make sure documents are initialized.`);
      } else if (autoNavigate) {
        jumpToResult(results[0].filePath, results[0].page);
      }
    } catch (err) {
      setUploadStatus(`⚠️ ${err instanceof Error ? err.message : 'Search failed'}`);
      setSearchResults([]);
      setActiveSearchIndex(0);
    } finally {
      setSearching(false);
    }
  };

  handleSearchRef.current = handleSearch;

  const handleInitialize = async () => {
    if (loadedFiles.length === 0) {
      setUploadStatus('⚠️ Load files from a directory first');
      return;
    }

    setInitializing(true);
    setUploadStatus(null);
    try {
      const res = await fetch('http://localhost:3232/api/search/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          files: loadedFiles,
          contextPrompt,
          model: localStorage.getItem('lyze-model') || 'llama3.2',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Initialization failed');
      setUploadStatus(`✓ ${data.message}`);
    } catch (err) {
      setUploadStatus(`⚠️ ${err instanceof Error ? err.message : 'Initialization failed'}`);
    } finally {
      setInitializing(false);
    }
  };

  const fetchTextPreview = async (filePath: string) => {
    try {
      const res = await fetch(`http://localhost:3232/api/files/raw?path=${encodeURIComponent(filePath)}`);
      if (!res.ok) throw new Error('Failed to read text file');
      const text = await res.text();
      setActiveTextContent(text);
    } catch (_err) {
      setActiveTextContent('Unable to preview this text file.');
    }
  };

  const isTextPreviewable = (filePath: string) =>
    filePath.toLowerCase().endsWith('.txt') || filePath.toLowerCase().endsWith('.csv');

  const isImageFile = (filePath: string) =>
    ['.png', '.jpg', '.jpeg'].some(ext => filePath.toLowerCase().endsWith(ext));

  const handlePickFile = (filePath: string) => {
    setActiveFilePath(filePath);
    setActivePage(1);
    setActiveTextContent(null);
    if (isTextPreviewable(filePath)) {
      fetchTextPreview(filePath);
    }
  };

  const jumpToResult = (filePath: string, page: number) => {
    setActiveFilePath(filePath);
    setActivePage(Math.max(1, page));
  };

  const navigateSearchResult = (direction: 1 | -1) => {
    if (searchResults.length === 0) return;
    const nextIndex = (activeSearchIndex + direction + searchResults.length) % searchResults.length;
    setActiveSearchIndex(nextIndex);
    const result = searchResults[nextIndex];
    jumpToResult(result.filePath, result.page);
  };

  const activeFile = loadedFiles.find((file) => file.path === activeFilePath) ?? loadedFiles[0];

  useEffect(() => {
    if (activeFile && isTextPreviewable(activeFile.path)) {
      fetchTextPreview(activeFile.path);
    }
  }, [activeFilePath, loadedFiles]);

  useEffect(() => {
    const handleNavigatePage = (event: Event) => {
      const custom = event as CustomEvent<{ page?: number }>;
      const page = custom.detail?.page;
      if (typeof page === 'number' && page > 0) {
        setActivePage(page);
      }
    };

    const handleSearchQuery = (event: Event) => {
      const custom = event as CustomEvent<{ query?: string }>;
      const query = custom.detail?.query?.trim();
      if (query) {
        setSearchQuery(query);
        handleSearchRef.current?.(query, true);
      }
    };

    const handleOpenReference = (event: Event) => {
      const custom = event as CustomEvent<{ fileName?: string; page?: number }>;
      const rawName = custom.detail?.fileName?.trim();
      const page = custom.detail?.page ?? 1;
      if (!rawName) return;

      // Strip any leading non-alphanumeric chars (e.g. "- " from markdown bullets)
      const fileName = rawName.replace(/^[^a-z0-9]+/i, '');

      const target = loadedFiles.find(
        (file) =>
          file.name === fileName ||
          file.path.endsWith(fileName) ||
          file.name.toLowerCase() === fileName.toLowerCase() ||
          file.name.toLowerCase().includes(fileName.toLowerCase())
      );

      if (target) {
        jumpToResult(target.path, page);
      }
    };

    window.addEventListener('lyze:navigate-page', handleNavigatePage as EventListener);
    window.addEventListener('lyze:search-query', handleSearchQuery as EventListener);
    window.addEventListener('lyze:open-reference', handleOpenReference as EventListener);
    return () => {
      window.removeEventListener('lyze:navigate-page', handleNavigatePage as EventListener);
      window.removeEventListener('lyze:search-query', handleSearchQuery as EventListener);
      window.removeEventListener('lyze:open-reference', handleOpenReference as EventListener);
    };
  }, [loadedFiles]);

  useEffect(() => {
    const saved = localStorage.getItem('lyze-context-prompt');
    if (saved) setContextPrompt(saved);
  }, []);

  useEffect(() => {
    localStorage.setItem('lyze-context-prompt', contextPrompt);
  }, [contextPrompt]);

  // Persist workspace state to sessionStorage
  useEffect(() => {
    sessionStorage.setItem('lyze-loaded-files', JSON.stringify(loadedFiles));
  }, [loadedFiles]);

  useEffect(() => {
    if (activeFilePath) sessionStorage.setItem('lyze-active-file', activeFilePath);
    else sessionStorage.removeItem('lyze-active-file');
  }, [activeFilePath]);

  useEffect(() => {
    sessionStorage.setItem('lyze-active-page', String(activePage));
    pdfScrollRef.current?.scrollTo({ top: 0 });
  }, [activePage]);

  const handleClearWorkspace = () => {
    if (!window.confirm('Clear entire workspace?\n\nThis will remove all loaded documents and chat history. This cannot be undone.')) return;
    setLoadedFiles([]);
    setActiveFilePath(null);
    setActivePage(1);
    setSearchQuery('');
    setSearchResults([]);
    setUploadStatus(null);
    setActiveTextContent(null);
    sessionStorage.removeItem('lyze-loaded-files');
    sessionStorage.removeItem('lyze-active-file');
    sessionStorage.removeItem('lyze-active-page');
    sessionStorage.removeItem('lyze-chat-messages');
    window.dispatchEvent(new CustomEvent('lyze:clear-workspace'));
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;

    // Release the input handle before any async work.
    if (fileInputRef.current) fileInputRef.current.value = '';

    setUploading(true);
    setUploadStatus(null);

    // Read all files into memory first to avoid OS handle issues in WSL2 / dev mode.
    const readResults = await Promise.all(
      selected.map(async (file) => {
        try {
          const buffer = await file.arrayBuffer();
          return { file, buffer, readError: null };
        } catch {
          return { file, buffer: null as ArrayBuffer | null, readError: true };
        }
      })
    );

    const uploadResults = await Promise.all(
      readResults.map(async ({ file, buffer, readError }) => {
        if (readError || !buffer) return { success: false, fileName: file.name, path: null };
        const blob = new Blob([buffer], { type: file.type || 'application/octet-stream' });
        const formData = new FormData();
        formData.append('file', blob, file.name);
        try {
          const res = await fetch('http://localhost:3232/api/documents/upload', {
            method: 'POST',
            body: formData,
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Upload failed');
          return { success: true, fileName: data.fileName as string, path: data.path as string };
        } catch {
          return { success: false, fileName: file.name, path: null };
        }
      })
    );

    const succeeded = uploadResults.filter((r) => r.success && r.path);
    const failed = uploadResults.filter((r) => !r.success);

    if (succeeded.length > 0) {
      const newFiles = succeeded.map((r) => ({ name: r.fileName, path: r.path! }));
      setLoadedFiles((prev) => {
        const existingPaths = new Set(prev.map((f) => f.path));
        return [...prev, ...newFiles.filter((f) => !existingPaths.has(f.path))];
      });
      setActiveFilePath(newFiles[0].path);
      const statusMsg = `✓ Uploaded ${succeeded.length} file(s): ${succeeded.map((r) => r.fileName).join(', ')}`;
      setUploadStatus(failed.length > 0 ? `${statusMsg} | ⚠️ Failed: ${failed.map((r) => r.fileName).join(', ')}` : statusMsg);
    } else {
      setUploadStatus(`⚠️ Upload failed: ${failed.map((r) => r.fileName).join(', ')}`);
    }

    setUploading(false);
  };

  return (
    <>
      <div className="w-full h-full bg-white dark:bg-gray-900 flex flex-col">
        {/* Button bar */}
        <div className="flex gap-2 p-3 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 flex-wrap">
          <button
            onClick={() => setShowBrowser(true)}
            className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 text-white rounded text-xs font-medium"
          >
            📁 Open Directory
          </button>
          <button
            onClick={handleUploadClick}
            disabled={uploading}
            className="px-3 py-1.5 bg-green-500 hover:bg-green-600 dark:bg-green-600 dark:hover:bg-green-700 text-white rounded text-xs font-medium disabled:opacity-50"
          >
            {uploading ? '⏳ Uploading...' : '📤 Upload'}
          </button>
          <button
            onClick={handleInitialize}
            disabled={initializing || loadedFiles.length === 0}
            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded text-xs font-medium disabled:opacity-50"
          >
            {initializing ? '⏳ Initialyzing...' : '🚀 InitiaLyze'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.doc,.docx,.png,.jpg,.jpeg,.csv,.xls,.xlsx"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            onClick={() => setShowContext(!showContext)}
            className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
              showContext
                ? 'bg-purple-500 hover:bg-purple-600 dark:bg-purple-600 dark:hover:bg-purple-700 text-white'
                : 'bg-gray-300 hover:bg-gray-400 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-white'
            }`}
          >
            ⚙️ Context
          </button>
        </div>

        {/* Upload status message */}
        {uploadStatus && (
          <div className={`px-3 py-2 text-xs ${uploadStatus.startsWith('✓') ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-100' : 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-100'}`}>
            {uploadStatus}
          </div>
        )}

        {loadedFiles.length > 0 && (
          <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSearch(undefined, true);
                  }
                }}
                placeholder="Search text in loaded docs (jumps to estimated page)"
                className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
              />
              <button
                onClick={() => {
                  handleSearch(undefined, true);
                }}
                disabled={searching || !searchQuery.trim()}
                className="px-3 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded text-sm disabled:opacity-50"
              >
                {searching ? 'Searching...' : 'Search'}
              </button>
              <button
                onClick={() => navigateSearchResult(-1)}
                disabled={searchResults.length === 0}
                className="px-3 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 rounded text-sm disabled:opacity-50"
              >
                Prev
              </button>
              <button
                onClick={() => navigateSearchResult(1)}
                disabled={searchResults.length === 0}
                className="px-3 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-gray-100 rounded text-sm disabled:opacity-50"
              >
                Next
              </button>
            </div>
            {searchResults.length > 0 && (
              <div className="mt-2 max-h-32 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded">
                {searchResults.map((result, idx) => (
                  <button
                    key={`${result.filePath}-${result.page}-${idx}`}
                    onClick={() => {
                      setActiveSearchIndex(idx);
                      jumpToResult(result.filePath, result.page);
                    }}
                    className={`w-full text-left px-3 py-2 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 ${idx === activeSearchIndex ? 'bg-blue-50 dark:bg-blue-950' : ''}`}
                  >
                    <div className="text-xs font-medium text-blue-700 dark:text-blue-300">
                      {result.file} - page {result.page} {idx === activeSearchIndex ? '(current)' : ''}
                    </div>
                    <div className="text-xs text-gray-600 dark:text-gray-300 truncate">{result.snippet}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Context editor - slides down */}
        {showContext && (
          <div className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 p-3">
            <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-2">Additional Context</p>
            <textarea
              value={contextPrompt}
              onChange={(e) => setContextPrompt(e.target.value)}
              className="w-full h-24 p-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 text-xs font-mono resize-none"
              placeholder="Add context about your documents here...
Example: Machine: 2006 SK250LC excavator"
            />
          </div>
        )}

        {/* Document viewer area */}
        <div className="flex-1 m-3 overflow-hidden">
          {loadedFiles.length > 0 ? (
            <div className="w-full h-full flex flex-col">
              <div className="flex items-center justify-between px-3 py-2 bg-gray-100 dark:bg-gray-800 rounded-t text-xs text-gray-600 dark:text-gray-400 font-medium">
                <span>📚 Loaded {loadedFiles.length} file(s)</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleFullscreen}
                    title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    className="px-2 py-1 bg-gray-600 hover:bg-gray-700 dark:bg-gray-700 dark:hover:bg-gray-600 text-white rounded text-xs font-medium"
                  >
                    {isFullscreen ? '⛶ Exit' : '⛶ Fullscreen'}
                  </button>
                  <button
                    onClick={handleClearWorkspace}
                    className="px-2 py-1 bg-red-500 hover:bg-red-600 dark:bg-red-600 dark:hover:bg-red-700 text-white rounded text-xs font-medium"
                  >
                    🗑️ Clear Workspace
                  </button>
                </div>
              </div>
              <div ref={viewerContainerRef} className="flex-1 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-b overflow-hidden flex">
                {!isFilePaneMinimized && (
                  <div className="w-[220px] shrink-0 border-r border-gray-200 dark:border-gray-700 overflow-y-auto">
                    {loadedFiles.map((file) => (
                      <button
                        key={file.path}
                        onClick={() => handlePickFile(file.path)}
                        className={`w-full text-left px-3 py-2 text-xs truncate border-b border-gray-100 dark:border-gray-800 ${activeFile?.path === file.path ? 'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-100' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'}`}
                      >
                        {file.name}
                      </button>
                    ))}
                  </div>
                )}
                {/* Collapse/expand divider */}
                <button
                  onClick={() => setIsFilePaneMinimized((prev) => !prev)}
                  className="w-4 shrink-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 border-r border-gray-200 dark:border-gray-700 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors cursor-col-resize select-none"
                  title={isFilePaneMinimized ? 'Show file list' : 'Hide file list'}
                >
                  <span className="text-[10px] leading-none">{isFilePaneMinimized ? '›' : '‹'}</span>
                </button>
                <div
                  ref={(node) => { (pdfScrollRef as React.MutableRefObject<HTMLDivElement | null>).current = node; pdfPaneRef(node); }}
                  className="flex-1 overflow-auto bg-gray-950 group/pdfpane"
                  style={{ scrollbarColor: '#4b5563 #111827', scrollbarWidth: 'thin' }}
                >
                  {activeFile && activeFile.path.toLowerCase().endsWith('.pdf') && (
                    <div className="flex flex-col items-center py-3">
                      {/* Sticky hoverable paginator */}
                      {numPages > 0 && (
                        <div className="sticky top-0 z-10 flex justify-center w-full py-1.5">
                          <div className="opacity-0 group-hover/pdfpane:opacity-100 transition-opacity duration-200 flex items-center gap-2 px-4 py-1.5 bg-gray-800/90 backdrop-blur-sm rounded-lg text-xs text-gray-300 select-none shadow-md">
                            <button
                              onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                              disabled={activePage <= 1}
                              className="px-2 py-1 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-40"
                            >← Prev</button>
                            <input
                              type="number"
                              min={1}
                              max={numPages}
                              value={activePage}
                              onChange={(e) => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v)) setActivePage(Math.min(numPages, Math.max(1, v)));
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                              }}
                              className="w-12 text-center px-1 py-0.5 rounded bg-gray-700 border border-gray-600 text-gray-100 focus:outline-none focus:border-indigo-400 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <span className="text-gray-400">of {numPages}</span>
                            <button
                              onClick={() => setActivePage((p) => Math.min(numPages, p + 1))}
                              disabled={activePage >= numPages}
                              className="px-2 py-1 rounded bg-gray-700 hover:bg-gray-600 disabled:opacity-40"
                            >Next →</button>
                          </div>
                        </div>
                      )}
                      <Document
                        file={`http://localhost:3232/api/files/raw?path=${encodeURIComponent(activeFile.path)}`}
                        onLoadSuccess={({ numPages: n }) => setNumPages(n)}
                        onLoadError={() => setNumPages(0)}
                        loading={<p className="text-gray-400 text-sm p-4">Loading PDF…</p>}
                        error={<p className="text-red-400 text-sm p-4">Failed to load PDF.</p>}
                      >
                        <Page
                          pageNumber={activePage}
                          width={pdfWidth > 0 ? pdfWidth : undefined}
                          renderTextLayer
                          renderAnnotationLayer
                        />
                      </Document>
                    </div>
                  )}
                  {activeFile && isTextPreviewable(activeFile.path) && (
                    <pre className="p-3 text-xs whitespace-pre-wrap text-gray-800 dark:text-gray-100">{activeTextContent ?? 'Loading text preview...'}</pre>
                  )}
                  {activeFile && isImageFile(activeFile.path) && (
                    <div className="flex items-center justify-center p-4">
                      <img
                        src={`http://localhost:3232/api/files/raw?path=${encodeURIComponent(activeFile.path)}`}
                        alt={activeFile.name}
                        className="max-w-full max-h-full object-contain"
                        style={{ imageRendering: 'auto' }}
                      />
                    </div>
                  )}
                  {activeFile && !activeFile.path.toLowerCase().endsWith('.pdf') && !isTextPreviewable(activeFile.path) && !isImageFile(activeFile.path) && (
                    <div className="p-4 text-sm text-gray-400">
                      No visual preview for <strong className="text-gray-200">{activeFile.name}</strong> — file is loaded for analysis and search.
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full h-full bg-gradient-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg">
              <div className="text-center text-gray-500 dark:text-gray-400">
                <p className="text-lg mb-2">📄 Document Viewer</p>
                <p className="text-sm mb-2">Upload a PDF or select from directory</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">Supports PDF, TXT, DOC, PNG, JPG, CSV, XLS, XLSX</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {showBrowser && <DirectoryBrowser onClose={() => setShowBrowser(false)} onSelect={handleFileSelected} />}
    </>
  );
};
