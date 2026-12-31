import type { AppTab } from '../types';

export const LANDING_ROUTE = '/';
export const PRIVACY_ROUTE = '/privacidad';
export const TERMS_ROUTE = '/terminos';
export const CATALOG_ROUTE = '/catalogo';
export const LOGIN_ROUTE = '/login';
export const REGISTER_ROUTE = '/registro';
export const CHANGE_PASSWORD_ROUTE = '/cambiar-clave';
export const PUBLIC_PROFILE_PREFIX = '/u';

export function publicProfilePath(handle: string): string {
  const slug = handle.trim().toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9._-]/g, '');
  return slug ? `${PUBLIC_PROFILE_PREFIX}/${encodeURIComponent(slug)}` : PUBLIC_PROFILE_PREFIX;
}

export const APP_ROUTES: Record<AppTab, string> = {
  home: '/app',
  feed: '/app/feed',
  planner: '/app/planificador',
  annual: '/app/anual',
  collaborate: '/app/colaborar',
  plans: '/app/planificaciones',
  curriculum: '/app/curriculum',
  courses: '/app/cursos',
  calendar: '/app/calendario',
  profile: '/app/perfil',
  pricing: '/app/planes',
  admin: '/app/admin',
};

export interface DockSectionStyle {
  id: AppTab;
  activeBg: string;
  activeText: string;
  iconTint: string;
  hoverBg: string;
  softBg: string;
  softText: string;
}

export const DOCK_SECTION_STYLES: Record<AppTab, DockSectionStyle> = {
  home: {
    id: 'home',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#0F0F0F]',
  },
  feed: {
    id: 'feed',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#3B5200]',
  },
  planner: {
    id: 'planner',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#3B5200]',
  },
  annual: {
    id: 'annual',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#3B5200]',
  },
  collaborate: {
    id: 'collaborate',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-[#F2FFCC]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#3B5200]',
  },
  calendar: {
    id: 'calendar',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#2E2E2E]',
  },
  courses: {
    id: 'courses',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-[#F2FFCC]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#3B5200]',
  },
  plans: {
    id: 'plans',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#3B5200]',
  },
  curriculum: {
    id: 'curriculum',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-[#F2FFCC]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#3B5200]',
  },
  profile: {
    id: 'profile',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#0F0F0F]',
  },
  pricing: {
    id: 'pricing',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-[#F2FFCC]',
    softBg: 'bg-[#F2FFCC]',
    softText: 'text-[#3B5200]',
  },
  admin: {
    id: 'admin',
    activeBg: 'bg-[#0F0F0F]',
    activeText: 'text-[#C7FF2E]',
    iconTint: 'text-[#2E2E2E]',
    hoverBg: 'hover:bg-black/[0.05]',
    softBg: 'bg-[#F4F4F4]',
    softText: 'text-[#0F0F0F]',
  },
};

export const ONBOARDING_STORAGE_KEY = 'kinesisef_onboarding_seen_v1';

export function tabToPath(tab: AppTab): string {
  return APP_ROUTES[tab] ?? APP_ROUTES.home;
}

export function pathToTab(pathname: string): AppTab {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/app/feed') return 'feed';
  if (normalized === '/app/calendario') return 'calendar';
  if (normalized === '/app/planificador') return 'planner';
  if (normalized === '/app/anual') return 'annual';
  if (normalized === '/app/colaborar') return 'collaborate';
  if (normalized === '/app/planificaciones') return 'plans';
  if (normalized === '/app/curriculum') return 'curriculum';
  if (normalized === '/app/cursos') return 'courses';
  if (normalized === '/app/perfil') return 'profile';
  if (normalized === '/app/planes') return 'pricing';
  if (normalized === '/app/admin') return 'admin';
  return 'home';
}

export function isAppRoute(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return normalized === '/app' || normalized.startsWith('/app/');
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function hasSeenOnboarding(
  storage: Pick<Storage, 'getItem'> | null = getSafeStorage()
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(ONBOARDING_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingSeen(
  storage: Pick<Storage, 'setItem'> | null = getSafeStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(ONBOARDING_STORAGE_KEY, 'true');
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function resetOnboardingSeen(
  storage: Pick<Storage, 'removeItem'> | null = getSafeStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(ONBOARDING_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function isAutostartSearch(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.get('autostart') === '1';
}

export function shouldAutoOpenOnboarding(seen: boolean, search: string): boolean {
  const params = new URLSearchParams(search);
  if (params.get('tour') === '1') return true;
  if (params.get('autostart') === '1') return false;
  return !seen;
}
