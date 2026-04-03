import { useEffect } from 'react';
import { Header } from './components/Header/Header';
import { SimpleLayout } from './components/Layout/SimpleLayout';
import { applyTheme } from './stores/themeStore';
import './styles/globals.css';
import './styles/variables.css';

// Main app component - renders SimpleLayout
function App() {
  useEffect(() => {
    applyTheme('system');

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleThemeChange = () => applyTheme('system');

    mediaQuery.addEventListener('change', handleThemeChange);
    return () => mediaQuery.removeEventListener('change', handleThemeChange);
  }, []);

  return (
    <div className="w-full h-screen flex flex-col bg-white dark:bg-gray-900">
      <Header />
      <SimpleLayout />
      <div className="fixed bottom-3 right-3 text-xs">
        <a
          href="https://effxs.com"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          2026 – effxs.com
        </a>
      </div>
    </div>
  );
}

export default App;
