import { AppState } from '../types';
import { createInitialSeedState } from '../data/seedData';
import { stripSensitiveHealthForLocalCache } from './studentPrivacyLogic';

const LEGACY_STORAGE_KEY = 'kinesisef_local_state_v1';
const STORAGE_KEY = 'planeficador_state_v2';

export function loadAppState(): AppState {
  if (typeof window === 'undefined') {
    return createInitialSeedState();
  }
  try {
    // Purge legacy demo/seed state so fictional profiles/courses never resurface
    if (window.localStorage.getItem(LEGACY_STORAGE_KEY)) {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);
    const clean = createInitialSeedState();
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      return clean;
    }

    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      annualUnits: Array.isArray(parsed.annualUnits) ? parsed.annualUnits : [],
      templates:
        Array.isArray(parsed.templates) && parsed.templates.length > 0
          ? parsed.templates
          : clean.templates,
      courses: Array.isArray(parsed.courses) ? parsed.courses : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      customDocNotes: parsed.customDocNotes ?? {},
      subscriptionTier: 'free',
      roleMode: parsed.roleMode === 'estudiante' ? 'estudiante' : 'docente',
      defaultContext: parsed.defaultContext === 'academia' ? 'academia' : 'escolar',
      useCalendarDates:
        typeof parsed.useCalendarDates === 'boolean' ? parsed.useCalendarDates : true,
      profile: parsed.profile && typeof parsed.profile === 'object'
        ? { ...clean.profile, ...parsed.profile }
        : clean.profile,
      friends: [],
      followingIds: [],
      following: [],
      followers: [],
      feedPosts: [],
      collabRooms: Array.isArray(parsed.collabRooms)
        ? parsed.collabRooms.filter((r) => r && !String(r.id || '').includes('seed'))
        : [],
    };
  } catch {
    return createInitialSeedState();
  }
}

let lastPersistedJson = '';

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    // Strip ephemeral cloud-only social feeds/graphs and sensitive student health profiles
    // so clinical data is never left unencrypted in shared-computer browser localStorage.
    const compactState = {
      ...state,
      courses: stripSensitiveHealthForLocalCache(state.courses),
      friends: [],
      followingIds: [],
      following: [],
      followers: [],
      feedPosts: [],
    };
    const serialized = JSON.stringify(compactState);
    if (serialized === lastPersistedJson) return;
    lastPersistedJson = serialized;
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearLocalWorkspaceState(): void {
  if (typeof window === 'undefined') return;
  try {
    lastPersistedJson = '';
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    window.localStorage.removeItem('planeficador_offline_queue_v1');
    if ('caches' in window && typeof window.caches?.keys === 'function') {
      void window.caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((k) => k.includes('workspace-api') || k.includes('planeficador-'))
              .map((k) => window.caches.delete(k))
          )
        )
        .catch(() => {});
    }
  } catch {
    // Ignore storage errors
  }
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
