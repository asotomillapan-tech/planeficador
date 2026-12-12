import test from 'node:test';
import assert from 'node:assert/strict';
import type { AppTab } from '../types.ts';
import {
  getFeatureGuideContent,
  getSeenFeatureGuides,
  hasSeenFeatureGuide,
  markFeatureGuideSeen,
  resetAllFeatureGuides,
  shouldAutoOpenFeatureGuide,
} from './featureGuides.ts';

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

const ALL_TABS: AppTab[] = [
  'home',
  'feed',
  'planner',
  'plans',
  'annual',
  'curriculum',
  'collaborate',
  'calendar',
  'courses',
  'profile',
  'pricing',
  'admin',
];

test('every AppTab has complete concise explanation guide content and coach adaptation', () => {
  for (const tab of ALL_TABS) {
    const guide = getFeatureGuideContent(tab, 'docente');
    assert.equal(guide.tab, tab);
    assert.ok(guide.title.length >= 4);
    assert.ok(guide.subtitle.length >= 10);
    assert.equal(guide.steps.length, 3);
    assert.ok(guide.tip.length >= 10);
    assert.ok(guide.ctaLabel.length >= 4);
  }

  const coachCourses = getFeatureGuideContent('courses', 'entrenador');
  assert.match(coachCourses.title, /Planteles/i);
});

test('per-feature guide persistence isolates accounts and supports resetting', () => {
  const store = createMemoryStorage();

  assert.equal(hasSeenFeatureGuide('feed', 'user-a', store), false);
  assert.equal(hasSeenFeatureGuide('feed', 'user-b', store), false);

  markFeatureGuideSeen('feed', 'user-a', store);
  markFeatureGuideSeen('planner', 'user-a', store);

  assert.equal(hasSeenFeatureGuide('feed', 'user-a', store), true);
  assert.equal(hasSeenFeatureGuide('planner', 'user-a', store), true);
  assert.equal(hasSeenFeatureGuide('profile', 'user-a', store), false);
  // Different user stays untouched
  assert.equal(hasSeenFeatureGuide('feed', 'user-b', store), false);
  assert.equal(getSeenFeatureGuides('user-a', store).size, 2);

  resetAllFeatureGuides('user-a', store);
  assert.equal(hasSeenFeatureGuide('feed', 'user-a', store), false);
  assert.equal(getSeenFeatureGuides('user-a', store).size, 0);
});

test('shouldAutoOpenFeatureGuide prevents overlapping modals, locked tabs, and autostart', () => {
  assert.equal(
    shouldAutoOpenFeatureGuide({
      tab: 'feed',
      alreadySeen: false,
      isMainOnboardingOpen: false,
      isTabAccessible: true,
      search: '',
    }),
    true
  );

  // Already seen
  assert.equal(
    shouldAutoOpenFeatureGuide({
      tab: 'feed',
      alreadySeen: true,
      isMainOnboardingOpen: false,
      isTabAccessible: true,
      search: '',
    }),
    false
  );

  // Main onboarding open -> do not stack two modals
  assert.equal(
    shouldAutoOpenFeatureGuide({
      tab: 'home',
      alreadySeen: false,
      isMainOnboardingOpen: true,
      isTabAccessible: true,
      search: '',
    }),
    false
  );

  // Locked tab showing UpgradeGate -> wait until unlocked
  assert.equal(
    shouldAutoOpenFeatureGuide({
      tab: 'courses',
      alreadySeen: false,
      isMainOnboardingOpen: false,
      isTabAccessible: false,
      search: '',
    }),
    false
  );

  // Autostart query parameter skips modals
  assert.equal(
    shouldAutoOpenFeatureGuide({
      tab: 'planner',
      alreadySeen: false,
      isMainOnboardingOpen: false,
      isTabAccessible: true,
      search: '?autostart=1',
    }),
    false
  );
});
