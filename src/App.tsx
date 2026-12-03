import React, { useEffect, useState } from 'react';
import MagnumAppShell from './components/MagnumAppShell';
import {
  RuangrupaBackdrop,
  useLiquidGlassConfig,
  useLiquidGlassPointerSheen,
} from './components/LiquidGlass';

const THEME_STORAGE_KEY = 'ruangrupa_theme_mode_v1';

export function App() {
  const [darkTheme, setDarkTheme] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark';
    } catch {
      return false;
    }
  });

  // Activate Liquid Glass CSS variables, surface mode, blur, and pointer spotlight sheen globally
  const {
    config: glassConfig,
    updateConfig: updateGlassConfig,
    resetConfig: resetGlassConfig,
  } = useLiquidGlassConfig();
  useLiquidGlassPointerSheen();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkTheme ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkTheme]);

  return (
    <div
      className={`min-h-dvh w-full relative overflow-hidden transition-colors duration-300 ${
        darkTheme ? 'dark text-[#F5F1E8]' : 'text-[#24211D]'
      }`}
    >
      <RuangrupaBackdrop darkTheme={darkTheme} />
      <div className="relative z-10 min-h-dvh w-full">
        <MagnumAppShell
          darkTheme={darkTheme}
          onToggleDarkTheme={() => setDarkTheme((prev) => !prev)}
          glassConfig={glassConfig}
          onUpdateGlassConfig={updateGlassConfig}
          onResetGlassConfig={resetGlassConfig}
        />
      </div>
    </div>
  );
}

export default App;
