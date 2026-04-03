import { useState } from 'react';
import { DirectoryBrowser } from '../DirectoryBrowser/DirectoryBrowser';
import { ContextPrompt } from '../ContextPrompt/ContextPromptEditor';

export const LeftSidebar = () => {
  const [showBrowser, setShowBrowser] = useState(false);
  const [activeTab, setActiveTab] = useState<'upload' | 'context'>('upload');

  return (
    <>
      <div className="w-full h-full bg-white dark:bg-gray-900 flex flex-col">
        {/* Tab buttons */}
        <div className="border-b border-gray-200 dark:border-gray-700 flex">
          <button
            onClick={() => setActiveTab('upload')}
            className={`flex-1 px-4 py-3 font-medium text-sm transition-colors ${
              activeTab === 'upload'
                ? 'border-b-2 border-blue-500 text-blue-600 dark:text-blue-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            📁 Upload & Browse
          </button>
          <button
            onClick={() => setActiveTab('context')}
            className={`flex-1 px-4 py-3 font-medium text-sm transition-colors ${
              activeTab === 'context'
                ? 'border-b-2 border-blue-500 text-blue-600 dark:text-blue-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            ⚙️ Context
          </button>
        </div>

        {/* Content area */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === 'upload' && (
            <div className="space-y-4">
              {/* Upload section */}
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Upload Document</h3>
                <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 text-center cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 transition-colors bg-gray-50 dark:bg-gray-800">
                  <div className="text-3xl mb-2">📄</div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Drag & drop files here
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                    or click to browse
                  </p>
                </div>
              </div>

              {/* Directory browser section */}
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Server Directory</h3>
                <button
                  onClick={() => setShowBrowser(true)}
                  className="w-full px-4 py-2 bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 text-white rounded font-medium text-sm transition-colors"
                >
                  📁 Open Directory
                </button>
              </div>
            </div>
          )}

          {activeTab === 'context' && (
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Additional Context</h3>
              <ContextPrompt />
            </div>
          )}
        </div>
      </div>

      {showBrowser && <DirectoryBrowser onClose={() => setShowBrowser(false)} onSelect={() => setShowBrowser(false)} />}
    </>
  );
};
