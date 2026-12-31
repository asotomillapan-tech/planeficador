import type { AppTab, SubscriptionTier, UserRoleMode } from '../types';
import { canAccessTab, getPlanCapabilities } from './subscriptionLogic';

export type QuickAccessId =
  | 'new_plan'
  | 'live_court'
  | 'planner'
  | 'courses'
  | 'plans'
  | 'calendar'
  | 'collaborate'
  | 'curriculum'
  | 'annual'
  | 'feed'
  | 'profile';

export type QuickAccessTone = 'lime' | 'coral' | 'lavender' | 'sky' | 'mint' | 'ink';

export interface QuickAccessItemPref {
  id: QuickAccessId;
  tone: QuickAccessTone;
}

export interface QuickAccessToneStyle {
  id: QuickAccessTone;
  label: string;
  bg: string;
  text: string;
  subtext: string;
  swatch: string;
  iconBg: string;
}

export interface QuickAccessCatalogEntry {
  id: QuickAccessId;
  label: string;
  coachLabel?: string;
  shortLabel: string;
  coachShortLabel?: string;
  subtitle: string;
  coachSubtitle?: string;
  defaultTone: QuickAccessTone;
  targetTab?: AppTab;
  requiresTier?: 'plus' | 'pro';
}

export const QUICK_ACCESS_MIN_ITEMS = 2;
export const QUICK_ACCESS_MAX_ITEMS = 8;

export const QUICK_ACCESS_TONES: Record<QuickAccessTone, QuickAccessToneStyle> = {
  lime: {
    id: 'lime',
    label: 'Volt',
    bg: 'bg-[#C7FF2E]',
    text: 'text-[#0F0F0F]',
    subtext: 'text-[#2E2E2E]/80',
    swatch: '#C7FF2E',
    iconBg: 'bg-[#0F0F0F]/10 text-[#0F0F0F]',
  },
  lavender: {
    id: 'lavender',
    label: 'Charcoal',
    bg: 'bg-[#2E2E2E]',
    text: 'text-white',
    subtext: 'text-white/75',
    swatch: '#2E2E2E',
    iconBg: 'bg-[#C7FF2E] text-[#0F0F0F]',
  },
  sky: {
    id: 'sky',
    label: 'Grafito',
    bg: 'bg-[#525252]',
    text: 'text-white',
    subtext: 'text-white/75',
    swatch: '#525252',
    iconBg: 'bg-white/15 text-white',
  },
  mint: {
    id: 'mint',
    label: 'Volt Suave',
    bg: 'bg-[#E9FF9E]',
    text: 'text-[#0F0F0F]',
    subtext: 'text-[#2E2E2E]/80',
    swatch: '#E9FF9E',
    iconBg: 'bg-[#0F0F0F]/10 text-[#0F0F0F]',
  },
  coral: {
    id: 'coral',
    label: 'Claro',
    bg: 'bg-[#F4F4F4] border border-[#E5E5E5]',
    text: 'text-[#0F0F0F]',
    subtext: 'text-[#808080]',
    swatch: '#F4F4F4',
    iconBg: 'bg-[#0F0F0F] text-[#C7FF2E]',
  },
  ink: {
    id: 'ink',
    label: 'Obsidian',
    bg: 'bg-[#0F0F0F]',
    text: 'text-white',
    subtext: 'text-white/70',
    swatch: '#0F0F0F',
    iconBg: 'bg-[#2E2E2E] text-[#C7FF2E]',
  },
};

export const QUICK_ACCESS_CATALOG: QuickAccessCatalogEntry[] = [
  {
    id: 'new_plan',
    label: 'Nueva clase',
    coachLabel: 'Nueva sesión',
    shortLabel: 'Nueva clase',
    coachShortLabel: 'Nueva sesión',
    subtitle: 'Crear borrador rápido',
    coachSubtitle: 'Nuevo microciclo o sesión',
    defaultTone: 'lime',
    targetTab: 'planner',
  },
  {
    id: 'live_court',
    label: 'Clase en Cancha',
    shortLabel: 'En Cancha',
    subtitle: 'Cronómetro, Tabata y lista',
    defaultTone: 'ink',
    requiresTier: 'pro',
  },
  {
    id: 'planner',
    label: 'Planificador',
    shortLabel: 'Planificador',
    subtitle: 'Editor + Diagnóstico OA',
    defaultTone: 'lavender',
    targetTab: 'planner',
  },
  {
    id: 'courses',
    label: 'Mis Cursos',
    coachLabel: 'Mis Planteles',
    shortLabel: 'Cursos',
    coachShortLabel: 'Planteles',
    subtitle: 'Nóminas, notas y PDF',
    coachSubtitle: 'Tests físicos y nóminas',
    defaultTone: 'sky',
    targetTab: 'courses',
  },
  {
    id: 'curriculum',
    label: 'Buscador OA',
    shortLabel: 'Buscador OA',
    subtitle: 'Bases MINEDUC por nivel',
    defaultTone: 'mint',
    targetTab: 'curriculum',
  },
  {
    id: 'feed',
    label: 'Feed público',
    shortLabel: 'Feed',
    subtitle: 'Clases y colegas en vivo',
    defaultTone: 'coral',
    targetTab: 'feed',
  },
  {
    id: 'plans',
    label: 'Biblioteca',
    shortLabel: 'Biblioteca',
    subtitle: 'Tus clases y carpetas',
    defaultTone: 'ink',
    targetTab: 'plans',
  },
  {
    id: 'calendar',
    label: 'Calendario',
    shortLabel: 'Agenda',
    subtitle: 'Horarios y evaluaciones',
    defaultTone: 'coral',
    targetTab: 'calendar',
    requiresTier: 'plus',
  },
  {
    id: 'collaborate',
    label: 'Colaborar',
    shortLabel: 'Salas',
    subtitle: 'Edición en equipo y chat',
    defaultTone: 'lavender',
    targetTab: 'collaborate',
    requiresTier: 'plus',
  },
  {
    id: 'annual',
    label: 'Plan Anual',
    shortLabel: 'Plan Anual',
    subtitle: 'Unidades y carta Gantt',
    defaultTone: 'mint',
    targetTab: 'annual',
  },
  {
    id: 'profile',
    label: 'Mi Perfil',
    shortLabel: 'Perfil',
    subtitle: 'Red docente y ajustes',
    defaultTone: 'sky',
    targetTab: 'profile',
  },
];

const CATALOG_MAP = new Map<QuickAccessId, QuickAccessCatalogEntry>(
  QUICK_ACCESS_CATALOG.map((item) => [item.id, item])
);

export function getQuickAccessEntry(id: QuickAccessId): QuickAccessCatalogEntry | undefined {
  return CATALOG_MAP.get(id);
}

export function isQuickAccessItemLocked(
  entry: QuickAccessCatalogEntry,
  tier: SubscriptionTier,
  isAdmin = false
): boolean {
  if (isAdmin) return false;
  if (entry.id === 'live_court') {
    return !getPlanCapabilities(tier).canUseLiveCourtMode;
  }
  if (entry.targetTab && entry.targetTab !== 'courses') {
    return !canAccessTab(tier, entry.targetTab);
  }
  if (entry.requiresTier === 'pro') return tier !== 'pro';
  if (entry.requiresTier === 'plus') return tier === 'free';
  return false;
}

export function getDefaultQuickAccessPrefs(
  tier: SubscriptionTier,
  roleMode: UserRoleMode
): QuickAccessItemPref[] {
  const ids: QuickAccessId[] =
    tier === 'free'
      ? ['new_plan', 'courses', 'curriculum', 'feed']
      : tier === 'coach'
      ? ['live_court', 'courses', 'new_plan', 'calendar', 'plans', 'feed']
      : tier === 'pro'
      ? roleMode === 'entrenador'
        ? ['live_court', 'new_plan', 'courses', 'calendar', 'plans', 'collaborate']
        : ['new_plan', 'live_court', 'courses', 'curriculum', 'calendar', 'plans']
      : ['new_plan', 'courses', 'calendar', 'curriculum', 'collaborate', 'plans'];

  return ids.map((id) => ({
    id,
    tone: CATALOG_MAP.get(id)?.defaultTone ?? 'lime',
  }));
}

export function sanitizeQuickAccessPrefs(
  raw: unknown,
  fallbackTier: SubscriptionTier = 'free',
  fallbackRole: UserRoleMode = 'docente'
): QuickAccessItemPref[] {
  if (!Array.isArray(raw)) {
    return getDefaultQuickAccessPrefs(fallbackTier, fallbackRole);
  }
  const seen = new Set<QuickAccessId>();
  const cleaned: QuickAccessItemPref[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as { id?: unknown; tone?: unknown };
    const id = candidate.id as QuickAccessId;
    const entry = CATALOG_MAP.get(id);
    if (!entry || seen.has(id)) continue;
    const tone: QuickAccessTone =
      typeof candidate.tone === 'string' && candidate.tone in QUICK_ACCESS_TONES
        ? (candidate.tone as QuickAccessTone)
        : entry.defaultTone;
    seen.add(id);
    cleaned.push({ id, tone });
    if (cleaned.length >= QUICK_ACCESS_MAX_ITEMS) break;
  }
  if (cleaned.length < QUICK_ACCESS_MIN_ITEMS) {
    return getDefaultQuickAccessPrefs(fallbackTier, fallbackRole);
  }
  return cleaned;
}

export function toggleQuickAccessItem(
  current: QuickAccessItemPref[],
  id: QuickAccessId
): QuickAccessItemPref[] {
  const exists = current.some((item) => item.id === id);
  if (exists) {
    if (current.length <= QUICK_ACCESS_MIN_ITEMS) return current;
    return current.filter((item) => item.id !== id);
  }
  if (current.length >= QUICK_ACCESS_MAX_ITEMS) return current;
  const entry = CATALOG_MAP.get(id);
  if (!entry) return current;
  return [...current, { id, tone: entry.defaultTone }];
}

export function moveQuickAccessItem(
  current: QuickAccessItemPref[],
  id: QuickAccessId,
  direction: 'up' | 'down'
): QuickAccessItemPref[] {
  const idx = current.findIndex((item) => item.id === id);
  if (idx === -1) return current;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= current.length) return current;
  const copy = [...current];
  const [moved] = copy.splice(idx, 1);
  copy.splice(targetIdx, 0, moved);
  return copy;
}

export function updateQuickAccessTone(
  current: QuickAccessItemPref[],
  id: QuickAccessId,
  tone: QuickAccessTone
): QuickAccessItemPref[] {
  if (!(tone in QUICK_ACCESS_TONES)) return current;
  return current.map((item) => (item.id === id ? { ...item, tone } : item));
}

function getStorageKey(userId?: string | null): string {
  const safeId = (userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'guest';
  return `planeficador:quick_access:v1:${safeId}`;
}

export function loadQuickAccessPrefs(
  userId: string | null | undefined,
  tier: SubscriptionTier,
  roleMode: UserRoleMode
): QuickAccessItemPref[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return getDefaultQuickAccessPrefs(tier, roleMode);
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return getDefaultQuickAccessPrefs(tier, roleMode);
    return sanitizeQuickAccessPrefs(JSON.parse(raw), tier, roleMode);
  } catch {
    return getDefaultQuickAccessPrefs(tier, roleMode);
  }
}

export function saveQuickAccessPrefs(
  userId: string | null | undefined,
  prefs: QuickAccessItemPref[]
): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(prefs));
  } catch {
    // Non-blocking storage fallback
  }
}

export function clearQuickAccessPrefs(userId: string | null | undefined): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(getStorageKey(userId));
  } catch {
    // Non-blocking
  }
}
