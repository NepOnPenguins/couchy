export type Theme = 'light' | 'dark';

// Keep in sync with the inline script in index.html, which applies the theme before the first paint.
export const THEME_STORAGE_KEY = 'couchy.theme';

const THEME_COLORS: Record<Theme, string> = {
  light: '#f5f3ec',
  dark: '#0f1d17',
};

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/** The theme the user picked, or null if they never picked one. */
export function getStoredTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Not remembered across visits, but still applied.
  }
}

export function getSystemTheme(): Theme {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

/** The theme currently on the page (set by index.html before React starts). */
export function getAppliedTheme(): Theme {
  const current = document.documentElement.dataset.theme;
  return isTheme(current) ? current : (getStoredTheme() ?? getSystemTheme());
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}
