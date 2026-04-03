export const Scratchpad = () => {
  return (
    <div className="w-full h-full bg-gray-50 dark:bg-gray-800 p-4 flex flex-col">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4">📝 Scratchpad & Notes</h2>
      <textarea
        className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg p-3 resize-none bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
        placeholder="Add notes here..."
        defaultValue="Machine Info:\n- Model: \n- Serial: \n- Issue: \n\nFindings:"
      />
      <div className="flex gap-2 mt-2">
        <button className="px-3 py-1 bg-blue-500 hover:bg-blue-600 dark:bg-blue-600 dark:hover:bg-blue-700 text-white rounded text-sm" disabled>
          Save
        </button>
        <button className="px-3 py-1 bg-gray-300 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded text-sm hover:bg-gray-400 dark:hover:bg-gray-600" disabled>
          Export
        </button>
      </div>
    </div>
  );
};
