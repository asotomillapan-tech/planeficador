import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUICK_ACCESS_MAX_ITEMS,
  QUICK_ACCESS_MIN_ITEMS,
  getDefaultQuickAccessPrefs,
  getQuickAccessEntry,
  isQuickAccessItemLocked,
  moveQuickAccessItem,
  sanitizeQuickAccessPrefs,
  toggleQuickAccessItem,
  updateQuickAccessTone,
} from './quickAccessLogic';

test('getDefaultQuickAccessPrefs adapts cleanly across Free, Plus, and Pro tiers', () => {
  const freeDefaults = getDefaultQuickAccessPrefs('free', 'docente');
  assert.equal(freeDefaults.length, 4);
  assert.ok(freeDefaults.some((i) => i.id === 'new_plan'));
  assert.ok(freeDefaults.some((i) => i.id === 'courses'));

  const proCoachDefaults = getDefaultQuickAccessPrefs('pro', 'entrenador');
  assert.equal(proCoachDefaults[0].id, 'live_court');
  assert.equal(proCoachDefaults.length, 6);
});

test('toggleQuickAccessItem enforces min and max bounds without duplicates', () => {
  let list = getDefaultQuickAccessPrefs('free', 'docente').slice(0, QUICK_ACCESS_MIN_ITEMS);
  // Trying to remove below min keeps list intact
  const afterBlockedRemove = toggleQuickAccessItem(list, list[0].id);
  assert.equal(afterBlockedRemove.length, QUICK_ACCESS_MIN_ITEMS);

  // Add items up to max
  const candidates = [
    'planner',
    'plans',
    'calendar',
    'collaborate',
    'annual',
    'profile',
    'live_court',
    'curriculum',
    'feed',
  ] as const;
  for (const id of candidates) {
    if (!list.some((item) => item.id === id)) {
      list = toggleQuickAccessItem(list, id);
    }
  }
  assert.equal(list.length, QUICK_ACCESS_MAX_ITEMS);
});

test('moveQuickAccessItem reorders items safely and ignores out-of-bounds moves', () => {
  const initial = getDefaultQuickAccessPrefs('free', 'docente');
  const firstId = initial[0].id;
  const secondId = initial[1].id;

  // Moving first item up is a no-op
  assert.deepEqual(moveQuickAccessItem(initial, firstId, 'up'), initial);

  // Moving first item down swaps index 0 and 1
  const swapped = moveQuickAccessItem(initial, firstId, 'down');
  assert.equal(swapped[0].id, secondId);
  assert.equal(swapped[1].id, firstId);

  // Moving back up restores original order
  const restored = moveQuickAccessItem(swapped, firstId, 'up');
  assert.deepEqual(restored, initial);
});

test('updateQuickAccessTone and sanitizeQuickAccessPrefs validate tones and reject bad payloads', () => {
  const initial = getDefaultQuickAccessPrefs('plus', 'docente');
  const recolored = updateQuickAccessTone(initial, 'new_plan', 'coral');
  assert.equal(recolored.find((i) => i.id === 'new_plan')?.tone, 'coral');

  const sanitized = sanitizeQuickAccessPrefs(
    [
      { id: 'new_plan', tone: 'sky' },
      { id: 'new_plan', tone: 'coral' }, // duplicate
      { id: 'invalid_id', tone: 'lime' }, // unknown
      { id: 'courses', tone: 'invalid_tone' }, // bad tone -> fallback to default
    ],
    'free',
    'docente'
  );
  assert.equal(sanitized.length, 2);
  assert.equal(sanitized[0].tone, 'sky');
  assert.equal(sanitized[1].id, 'courses');
  assert.equal(sanitized[1].tone, 'sky'); // default tone for courses
});

test('isQuickAccessItemLocked matches tier rules and unlocks for admin', () => {
  const court = getQuickAccessEntry('live_court')!;
  const cal = getQuickAccessEntry('calendar')!;
  const courses = getQuickAccessEntry('courses')!;

  assert.equal(isQuickAccessItemLocked(court, 'free'), true);
  assert.equal(isQuickAccessItemLocked(court, 'plus'), true);
  assert.equal(isQuickAccessItemLocked(court, 'pro'), false);
  assert.equal(isQuickAccessItemLocked(court, 'free', true), false);

  assert.equal(isQuickAccessItemLocked(cal, 'free'), true);
  assert.equal(isQuickAccessItemLocked(cal, 'plus'), false);

  assert.equal(isQuickAccessItemLocked(courses, 'free'), false);
});
