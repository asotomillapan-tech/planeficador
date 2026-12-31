import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_MODE_STORAGE_KEY,
  loadThemeMode,
  saveThemeMode,
} from './themeMode.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

test('loadThemeMode defaults to editorial light mode and persists dark mode toggle', () => {
  const store = createMemoryStorage();
  assert.equal(loadThemeMode(store), 'light');

  saveThemeMode('dark', store);
  assert.equal(store.getItem(THEME_MODE_STORAGE_KEY), 'dark');
  assert.equal(loadThemeMode(store), 'dark');

  saveThemeMode('light', store);
  assert.equal(loadThemeMode(store), 'light');
});
