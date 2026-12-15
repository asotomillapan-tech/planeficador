import type { AppTab, SubscriptionTier, UserRoleMode } from '../types.ts';

export interface PlanCapabilities {
  tier: SubscriptionTier;
  label: string;
  tagline: string;
  monthlyPriceCLP: string;
  regularPriceCLP: string | null;
  monthlyPriceAmountCLP: number;
  regularPriceAmountCLP: number;
  launchBadge: string | null;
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
  canUseLiveCourtMode: boolean;
  canUseFitnessBattery: boolean;
  canUseCoverageMap: boolean;
  canImportRosterAndReports: boolean;
}

export const PLAN_CATALOG: Record<SubscriptionTier, PlanCapabilities> = {
  free: {
    tier: 'free',
    label: 'Base Gratis',
    tagline: 'Esencial para planificar, importar nóminas y compartir en comunidad',
    monthlyPriceCLP: '$0',
    regularPriceCLP: null,
    monthlyPriceAmountCLP: 0,
    regularPriceAmountCLP: 0,
    launchBadge: null,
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
    canUseLiveCourtMode: false,
    canUseFitnessBattery: false,
    canUseCoverageMap: false,
    canImportRosterAndReports: true,
  },
  plus: {
    tier: 'plus',
    label: 'Plus',
    tagline: 'Gestión docente completa + Asistente Pedagógico IA',
    monthlyPriceCLP: '$1.990 / mes',
    regularPriceCLP: '$4.990 / mes',
    monthlyPriceAmountCLP: 1990,
    regularPriceAmountCLP: 4990,
    launchBadge: 'Valor de lanzamiento',
    monthlyPriceUSD: '~$2 USD / mes',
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
    canUseLiveCourtMode: false,
    canUseFitnessBattery: false,
    canUseCoverageMap: false,
    canImportRosterAndReports: true,
  },
  pro: {
    tier: 'pro',
    label: 'Pro',
    tagline: 'Modo Entrenador, Clase en Cancha, Pruebas Físicas y Cobertura OA',
    monthlyPriceCLP: '$2.990 / mes',
    regularPriceCLP: '$9.990 / mes',
    monthlyPriceAmountCLP: 2990,
    regularPriceAmountCLP: 9990,
    launchBadge: 'Valor de lanzamiento',
    monthlyPriceUSD: '~$3 USD / mes',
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
    canUseLiveCourtMode: true,
    canUseFitnessBattery: true,
    canUseCoverageMap: true,
    canImportRosterAndReports: true,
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
