export type WorkspaceThemeMode = 'light' | 'dark';

export const THEME_MODE_STORAGE_KEY = 'planeficador_theme_mode_v1';

interface SimpleStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function loadThemeMode(storage?: SimpleStorage | null): WorkspaceThemeMode {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    const saved = store?.getItem(THEME_MODE_STORAGE_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveThemeMode(
  mode: WorkspaceThemeMode,
  storage?: SimpleStorage | null
): WorkspaceThemeMode {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(THEME_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return mode;
}

export function applyThemeModeToDocument(mode: WorkspaceThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', mode === 'dark');
}
