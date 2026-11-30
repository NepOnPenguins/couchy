import { useCallback, useEffect, useState } from 'react';
import { applyTheme, getAppliedTheme, getStoredTheme, storeTheme, type Theme } from './theme';

/**
 * Light or dark. The first visit follows the operating system (and keeps following it);
 * once the user toggles, their choice is remembered.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getAppliedTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      if (getStoredTheme() === null) setTheme(event.matches ? 'dark' : 'light');
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark';
      storeTheme(next);
      return next;
    });
  }, []);

  return { theme, toggleTheme };
}
