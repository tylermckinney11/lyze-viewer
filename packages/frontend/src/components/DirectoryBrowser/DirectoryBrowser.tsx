import { useState, useEffect } from 'react';

interface FileInfo {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
}

interface DirectoryBrowserProps {
  onClose: () => void;
  onSelect: (files: FileInfo[]) => void;
}

const API = 'http://localhost:3232';

export const DirectoryBrowser = ({ onClose, onSelect }: DirectoryBrowserProps) => {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [currentPath, setCurrentPath] = useState('');
  const [projectRoot, setProjectRoot] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API}/api/files/root`)
      .then((r) => r.json())
      .then(({ root }) => {
        setProjectRoot(root);
        loadDirectory(`${root}/Docs`, root).catch(() => loadDirectory(root, root));
      })
      .catch(() => {
        setError('Cannot reach backend. Make sure the server is running on port 3232.');
        setLoading(false);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadDirectory = async (path: string, root?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/files/list?path=${encodeURIComponent(path)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setFiles(data.files ?? []);
      setCurrentPath(data.path);
      if (root) setProjectRoot(root);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load directory');
      setFiles([]);
    } finally {
      setLoading(false);
    }
  };

  const breadcrumbs = (() => {
    if (!currentPath || !projectRoot) return [];
    const rel = currentPath.startsWith(projectRoot)
      ? currentPath.slice(projectRoot.length).replace(/^\//, '')
      : currentPath;
    const parts = rel ? rel.split('/') : [];
    const crumbs: { label: string; path: string }[] = [
      { label: '⌂ project root', path: projectRoot },
    ];
    let acc = projectRoot;
    for (const part of parts) {
      acc = `${acc}/${part}`;
      crumbs.push({ label: part, path: acc });
    }
    return crumbs;
  })();

  const supportedFiles = files.filter((f) => !f.isDirectory && f.name !== '..');

  const fileTypeIcon = (name: string) => {
    const ext = name.split('.').pop()?.toLowerCase();
    if (['png', 'jpg', 'jpeg'].includes(ext ?? '')) return '🖼️';
    if (ext === 'pdf') return '📄';
    return '📝';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
      <div
        className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl flex flex-col w-full mx-4"
        style={{ maxWidth: 640, maxHeight: '82vh' }}
      >
        {/* Header */}
        <div className="flex justify-between items-center px-5 pt-5 pb-3 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">📁 Open Folder</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-xl leading-none"
          >
            ✕
          </button>
        </div>

        {/* Breadcrumbs */}
        <div className="flex items-center gap-1 px-5 py-2 bg-gray-50 dark:bg-gray-800 text-xs font-mono flex-wrap border-b border-gray-200 dark:border-gray-700 min-h-[36px]">
          {breadcrumbs.map((crumb, i) => (
            <span key={crumb.path} className="flex items-center gap-1">
              {i > 0 && <span className="text-gray-400">/</span>}
              <button
                onClick={() => loadDirectory(crumb.path)}
                className="text-blue-600 dark:text-blue-400 hover:underline truncate max-w-[140px]"
                title={crumb.path}
              >
                {crumb.label}
              </button>
            </span>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="mx-5 mt-3 p-3 bg-red-100 dark:bg-red-900 border border-red-300 dark:border-red-600 rounded text-sm text-red-800 dark:text-red-100">
            ⚠️ {error}
          </div>
        )}

        {/* File list */}
        <div className="flex-1 overflow-y-auto mx-5 my-3 border border-gray-200 dark:border-gray-700 rounded-lg min-h-0">
          {loading ? (
            <div className="p-6 text-center text-gray-400 text-sm">Loading…</div>
          ) : files.length === 0 && !error ? (
            <div className="p-6 text-center text-gray-400 text-sm">This folder is empty</div>
          ) : (
            files.map((file) => (
              <button
                key={file.path}
                onClick={() => { if (file.isDirectory) loadDirectory(file.path); }}
                className={`w-full text-left flex items-center gap-3 px-4 py-2.5 border-b border-gray-100 dark:border-gray-800 last:border-0 transition-colors ${
                  file.isDirectory
                    ? 'hover:bg-blue-50 dark:hover:bg-gray-800 text-blue-700 dark:text-blue-400 font-medium cursor-pointer'
                    : 'text-gray-800 dark:text-gray-200 cursor-default'
                }`}
              >
                <span className="text-base leading-none flex-shrink-0">
                  {file.isDirectory ? (file.name === '..' ? '⬆️' : '📁') : fileTypeIcon(file.name)}
                </span>
                <span className="truncate flex-1 text-sm">
                  {file.name === '..' ? 'Up one level' : file.name}
                </span>
                {!file.isDirectory && (
                  <span className="text-xs text-gray-400 flex-shrink-0">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                )}
                {file.isDirectory && file.name !== '..' && (
                  <span className="text-xs text-gray-400 flex-shrink-0">›</span>
                )}
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 pb-5 pt-2 border-t border-gray-200 dark:border-gray-700">
          {supportedFiles.length > 0 && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
              {supportedFiles.length} supported file{supportedFiles.length !== 1 ? 's' : ''} in this folder (PDF, images, text, Word)
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              Cancel
            </button>
            <button
              onClick={() => { onSelect(supportedFiles); onClose(); }}
              disabled={supportedFiles.length === 0}
              className="px-4 py-2 text-sm bg-blue-600 hover:bg-blue-700 text-white rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Load {supportedFiles.length > 0 ? `${supportedFiles.length} file${supportedFiles.length !== 1 ? 's' : ''}` : 'Files'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
