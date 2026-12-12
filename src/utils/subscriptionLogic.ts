import type { AppTab, SubscriptionTier, UserRoleMode } from '../types.ts';

export interface PlanCapabilities {
  tier: SubscriptionTier;
  label: string;
  tagline: string;
  monthlyPriceCLP: string;
  monthlyPriceUSD: string;
  targetAudience: string;
  canUseFeed: boolean;
  canUsePlanner: boolean;
  canUseCoursesAndGrades: boolean;
  canUseCalendar: boolean;
  canUseEvaluationIndicators: boolean;
  canUseAdvancedIndicators: boolean;
  canUseCollaborate: boolean;
  canUseBasicGemini: boolean;
  canUseRealtimeGemini: boolean;
  canUseCoachMode: boolean;
}

export const PLAN_CATALOG: Record<SubscriptionTier, PlanCapabilities> = {
  free: {
    tier: 'free',
    label: 'Base Gratis',
    tagline: 'Esencial para planificar y compartir en comunidad',
    monthlyPriceCLP: '$0',
    monthlyPriceUSD: '$0 / mes',
    targetAudience: 'Profesores y estudiantes que inician',
    canUseFeed: true,
    canUsePlanner: true,
    canUseCoursesAndGrades: false,
    canUseCalendar: false,
    canUseEvaluationIndicators: false,
    canUseAdvancedIndicators: false,
    canUseCollaborate: false,
    canUseBasicGemini: false,
    canUseRealtimeGemini: false,
    canUseCoachMode: false,
  },
  plus: {
    tier: 'plus',
    label: 'Plus',
    tagline: 'Gestión docente completa + Gemini curricular',
    monthlyPriceCLP: '$4.990 / mes',
    monthlyPriceUSD: '~$5 USD / mes',
    targetAudience: 'Profesores de establecimiento y estudiantes avanzados',
    canUseFeed: true,
    canUsePlanner: true,
    canUseCoursesAndGrades: true,
    canUseCalendar: true,
    canUseEvaluationIndicators: true,
    canUseAdvancedIndicators: false,
    canUseCollaborate: true,
    canUseBasicGemini: true,
    canUseRealtimeGemini: false,
    canUseCoachMode: false,
  },
  pro: {
    tier: 'pro',
    label: 'Pro',
    tagline: 'Modo Entrenador + Gemini en tiempo real + analítica',
    monthlyPriceCLP: '$9.990 / mes',
    monthlyPriceUSD: '~$10 USD / mes',
    targetAudience: 'Entrenadores, academias y docentes de alto rendimiento',
    canUseFeed: true,
    canUsePlanner: true,
    canUseCoursesAndGrades: true,
    canUseCalendar: true,
    canUseEvaluationIndicators: true,
    canUseAdvancedIndicators: true,
    canUseCollaborate: true,
    canUseBasicGemini: true,
    canUseRealtimeGemini: true,
    canUseCoachMode: true,
  },
};

export function getPlanCapabilities(tier: SubscriptionTier): PlanCapabilities {
  return PLAN_CATALOG[tier] ?? PLAN_CATALOG.free;
}

export function canAccessTab(tier: SubscriptionTier, tab: AppTab): boolean {
  const caps = getPlanCapabilities(tier);
  if (tab === 'courses') return caps.canUseCoursesAndGrades;
  if (tab === 'calendar') return caps.canUseCalendar;
  if (tab === 'collaborate') return caps.canUseCollaborate;
  return true;
}

export function getRequiredTierForTab(tab: AppTab): SubscriptionTier {
  if (tab === 'courses' || tab === 'calendar' || tab === 'collaborate') return 'plus';
  return 'free';
}

export function resolveEffectiveRoleMode(
  roleMode: UserRoleMode,
  tier: SubscriptionTier
): UserRoleMode {
  if (roleMode === 'entrenador' && !getPlanCapabilities(tier).canUseCoachMode) {
    return 'docente';
  }
  return roleMode;
}

export function getTierBadgeLabel(tier: SubscriptionTier): string {
  if (tier === 'pro') return 'PRO';
  if (tier === 'plus') return 'PLUS';
  return 'Gratis';
}
