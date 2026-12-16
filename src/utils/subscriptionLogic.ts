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
  promoPeriodNote: string | null;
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
    tagline: 'Esencial para planificar clases, buscar OA y compartir en comunidad',
    monthlyPriceCLP: '$0',
    regularPriceCLP: null,
    monthlyPriceAmountCLP: 0,
    regularPriceAmountCLP: 0,
    launchBadge: null,
    promoPeriodNote: null,
    monthlyPriceUSD: '$0 / mes',
    targetAudience: 'Estudiantes y profesores que parten',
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
    tagline: 'Gestión docente de aula, salas colaborativas y Asistente Pedagógico IA',
    monthlyPriceCLP: '$2.490 / mes',
    regularPriceCLP: '$4.990 / mes',
    monthlyPriceAmountCLP: 2490,
    regularPriceAmountCLP: 4990,
    launchBadge: 'Beta · -50%',
    promoPeriodNote: null,
    monthlyPriceUSD: '~$2.5 USD / mes',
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
  coach: {
    tier: 'coach',
    label: 'Entrenador',
    tagline: 'Gestión de clientes, academias, Clase en Cancha y Pruebas Físicas (sin IA)',
    monthlyPriceCLP: '$2.990 / mes',
    regularPriceCLP: '$5.990 / mes',
    monthlyPriceAmountCLP: 2990,
    regularPriceAmountCLP: 5990,
    launchBadge: 'Oferta 3 meses',
    promoPeriodNote: '$2.990/mes los primeros 3 meses · luego $5.990/mes',
    monthlyPriceUSD: '~$3 USD / mes',
    targetAudience: 'Entrenadores personales, clubes y academias deportivas',
    canUseFeed: true,
    canUsePlanner: true,
    canUseCoursesAndGrades: true,
    canUseCalendar: true,
    canUseEvaluationIndicators: true,
    canUseAdvancedIndicators: false,
    canUseCollaborate: false,
    canUseBasicGemini: false,
    canUseRealtimeGemini: false,
    canUseCoachMode: true,
    canUseLiveCourtMode: true,
    canUseFitnessBattery: true,
    canUseCoverageMap: false,
    canImportRosterAndReports: true,
  },
  pro: {
    tier: 'pro',
    label: 'Pro',
    tagline: 'Todo Plus + Todo Entrenador + IA ampliada y Mapa de Cobertura MINEDUC',
    monthlyPriceCLP: '$4.990 / mes',
    regularPriceCLP: '$9.990 / mes',
    monthlyPriceAmountCLP: 4990,
    regularPriceAmountCLP: 9990,
    launchBadge: 'Beta · -50%',
    promoPeriodNote: null,
    monthlyPriceUSD: '~$5 USD / mes',
    targetAudience: 'Docentes + Entrenadores todo-en-uno y alto rendimiento',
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
  if (tier === 'coach') return 'ENTRENADOR';
  if (tier === 'plus') return 'PLUS';
  return 'Gratis';
}
