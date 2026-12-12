import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_ROUTES,
  DOCK_SECTION_STYLES,
  ONBOARDING_STORAGE_KEY,
  PRIVACY_ROUTE,
  PUBLIC_PROFILE_PREFIX,
  hasSeenOnboarding,
  isAppRoute,
  isAutostartSearch,
  markOnboardingSeen,
  pathToTab,
  publicProfilePath,
  resetOnboardingSeen,
  shouldAutoOpenOnboarding,
  tabToPath,
} from './routingAndOnboarding.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('tabToPath and pathToTab round-trip every application tab including social routes', () => {
  const tabs = Object.keys(APP_ROUTES) as Array<keyof typeof APP_ROUTES>;
  for (const tab of tabs) {
    const path = tabToPath(tab);
    assert.equal(pathToTab(path), tab);
    assert.equal(pathToTab(`${path}/`), tab);
    assert.equal(isAppRoute(path), true);
    assert.ok(DOCK_SECTION_STYLES[tab]);
  }
  assert.equal(PRIVACY_ROUTE, '/privacidad');
  assert.equal(PUBLIC_PROFILE_PREFIX, '/u');
  assert.equal(publicProfilePath('@profe.ufro'), '/u/profe.ufro');
  assert.equal(publicProfilePath('profe.ufro'), '/u/profe.ufro');
  assert.equal(pathToTab('/app/anual'), 'annual');
  assert.equal(isAppRoute('/u/profe.ufro'), false);
  assert.equal(isAppRoute('/privacidad'), false);
  assert.equal(isAppRoute('/terminos'), false);
  assert.equal(isAppRoute('/catalogo'), false);
  assert.equal(pathToTab('/app/desconocida'), 'home');
  assert.equal(isAppRoute('/'), false);
});

test('onboarding storage helpers persist, read, and reset state cleanly', () => {
  const store = createMemoryStorage();
  assert.equal(hasSeenOnboarding(store), false);

  markOnboardingSeen(store);
  assert.equal(store.getItem(ONBOARDING_STORAGE_KEY), 'true');
  assert.equal(hasSeenOnboarding(store), true);

  resetOnboardingSeen(store);
  assert.equal(hasSeenOnboarding(store), false);
});

test('shouldAutoOpenOnboarding respects first-run, autostart, and explicit tour flags', () => {
  assert.equal(shouldAutoOpenOnboarding(false, ''), true);
  assert.equal(shouldAutoOpenOnboarding(true, ''), false);
  assert.equal(shouldAutoOpenOnboarding(false, '?autostart=1'), false);
  assert.equal(shouldAutoOpenOnboarding(true, '?tour=1'), true);
  assert.equal(isAutostartSearch('?autostart=1'), true);
  assert.equal(isAutostartSearch('?tour=1'), false);
});
