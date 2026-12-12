import { AppTab } from '../types';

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
    activeBg: 'bg-[#111214]',
    activeText: 'text-white',
    iconTint: 'text-[#111214]',
    hoverBg: 'hover:bg-black/[0.06]',
    softBg: 'bg-[#F4F5F7]',
    softText: 'text-[#111214]',
  },
  feed: {
    id: 'feed',
    activeBg: 'bg-[#F26666]',
    activeText: 'text-white',
    iconTint: 'text-[#D94A4A]',
    hoverBg: 'hover:bg-[#FCEEEC]',
    softBg: 'bg-[#FCEEEC]',
    softText: 'text-[#B84A47]',
  },
  planner: {
    id: 'planner',
    activeBg: 'bg-[#9884F4]',
    activeText: 'text-white',
    iconTint: 'text-[#7A63E6]',
    hoverBg: 'hover:bg-[#EFEBFD]',
    softBg: 'bg-[#EFEBFD]',
    softText: 'text-[#503BB0]',
  },
  annual: {
    id: 'annual',
    activeBg: 'bg-[#9884F4]',
    activeText: 'text-white',
    iconTint: 'text-[#7A63E6]',
    hoverBg: 'hover:bg-[#EFEBFD]',
    softBg: 'bg-[#EFEBFD]',
    softText: 'text-[#503BB0]',
  },
  collaborate: {
    id: 'collaborate',
    activeBg: 'bg-[#E8EE63]',
    activeText: 'text-[#111214]',
    iconTint: 'text-[#7E8512]',
    hoverBg: 'hover:bg-[#F9FBD8]',
    softBg: 'bg-[#F9FBD8]',
    softText: 'text-[#5C5E12]',
  },
  calendar: {
    id: 'calendar',
    activeBg: 'bg-[#7CD4FA]',
    activeText: 'text-[#111214]',
    iconTint: 'text-[#1684B8]',
    hoverBg: 'hover:bg-[#E5F6FE]',
    softBg: 'bg-[#E5F6FE]',
    softText: 'text-[#0E5B7D]',
  },
  courses: {
    id: 'courses',
    activeBg: 'bg-[#85E8A8]',
    activeText: 'text-[#111214]',
    iconTint: 'text-[#1F8A4C]',
    hoverBg: 'hover:bg-[#E2F9EB]',
    softBg: 'bg-[#E2F9EB]',
    softText: 'text-[#14532D]',
  },
  plans: {
    id: 'plans',
    activeBg: 'bg-[#9884F4]',
    activeText: 'text-white',
    iconTint: 'text-[#7A63E6]',
    hoverBg: 'hover:bg-[#EFEBFD]',
    softBg: 'bg-[#EFEBFD]',
    softText: 'text-[#503BB0]',
  },
  curriculum: {
    id: 'curriculum',
    activeBg: 'bg-[#85E8A8]',
    activeText: 'text-[#111214]',
    iconTint: 'text-[#1F8A4C]',
    hoverBg: 'hover:bg-[#E2F9EB]',
    softBg: 'bg-[#E2F9EB]',
    softText: 'text-[#14532D]',
  },
  profile: {
    id: 'profile',
    activeBg: 'bg-[#1F242D]',
    activeText: 'text-[#E8EE63]',
    iconTint: 'text-[#374151]',
    hoverBg: 'hover:bg-black/[0.06]',
    softBg: 'bg-[#F4F5F7]',
    softText: 'text-[#111214]',
  },
  pricing: {
    id: 'pricing',
    activeBg: 'bg-[#E8EE63]',
    activeText: 'text-[#111214]',
    iconTint: 'text-[#7E8512]',
    hoverBg: 'hover:bg-[#F9FBD8]',
    softBg: 'bg-[#F9FBD8]',
    softText: 'text-[#5C5E12]',
  },
  admin: {
    id: 'admin',
    activeBg: 'bg-[#111214]',
    activeText: 'text-[#E8EE63]',
    iconTint: 'text-[#111214]',
    hoverBg: 'hover:bg-black/[0.06]',
    softBg: 'bg-[#F4F5F7]',
    softText: 'text-[#111214]',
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
