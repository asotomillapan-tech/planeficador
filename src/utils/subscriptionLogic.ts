import type { AppTab, SubscriptionTier, UserRoleMode } from '../types.ts';

export interface PlanCapabilities {
  tier: SubscriptionTier;
  label: string;
  tagline: string;
  monthlyPriceCLP: string;
  regularPriceCLP: string | null;
  monthlyPriceAmountCLP: number;
  regularPriceAmountCLP: number;
  promo3mPriceAmountCLP: number;
  promo3mMonthlyEquivalentCLP: number;
  annualPriceAmountCLP: number;
  annualMonthlyEquivalentCLP: number;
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
  canUseFullExerciseBank: boolean;
  canUseRubricGenerator: boolean;
  canUsePortfolioStudio: boolean;
  canUseClientBillingAndHealth: boolean;
  canUseClientPortal: boolean;
  maxClientPortals: number;
  canUseMesocycleOverloadAlerts: boolean;
}

export const PLAN_CATALOG: Record<SubscriptionTier, PlanCapabilities> = {
  free: {
    tier: 'free',
    label: 'Base Gratis',
    tagline: 'Esencial para planificar clases, usar plantillas rápidas y compartir en comunidad',
    monthlyPriceCLP: '$0',
    regularPriceCLP: null,
    monthlyPriceAmountCLP: 0,
    regularPriceAmountCLP: 0,
    promo3mPriceAmountCLP: 0,
    promo3mMonthlyEquivalentCLP: 0,
    annualPriceAmountCLP: 0,
    annualMonthlyEquivalentCLP: 0,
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
    canUseFullExerciseBank: false,
    canUseRubricGenerator: false,
    canUsePortfolioStudio: false,
    canUseClientBillingAndHealth: false,
    canUseClientPortal: false,
    maxClientPortals: 0,
    canUseMesocycleOverloadAlerts: false,
  },
  plus: {
    tier: 'plus',
    label: 'Plus',
    tagline: 'Gestión docente de aula, Rúbricas Analíticas PDF, Portafolio MBE e IA pedagógica',
    monthlyPriceCLP: '$2.990 / mes',
    regularPriceCLP: '$4.990 / mes',
    monthlyPriceAmountCLP: 2990,
    regularPriceAmountCLP: 4990,
    promo3mPriceAmountCLP: 6990,
    promo3mMonthlyEquivalentCLP: 2330,
    annualPriceAmountCLP: 24990,
    annualMonthlyEquivalentCLP: 2083,
    launchBadge: 'Beta · -40%',
    promoPeriodNote: 'Anual: $24.990/año (enero y febrero gratis)',
    monthlyPriceUSD: '~$3 USD / mes',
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
    canUseFullExerciseBank: true,
    canUseRubricGenerator: true,
    canUsePortfolioStudio: true,
    canUseClientBillingAndHealth: false,
    canUseClientPortal: false,
    maxClientPortals: 0,
    canUseMesocycleOverloadAlerts: false,
  },
  coach: {
    tier: 'coach',
    label: 'Entrenador',
    tagline: 'Clientes, pagos, ficha IMC, carga RPE, Cancha y Portal de Progreso (sin IA)',
    monthlyPriceCLP: '$3.490 / mes',
    regularPriceCLP: '$5.990 / mes',
    monthlyPriceAmountCLP: 3490,
    regularPriceAmountCLP: 5990,
    promo3mPriceAmountCLP: 8970,
    promo3mMonthlyEquivalentCLP: 2990,
    annualPriceAmountCLP: 29990,
    annualMonthlyEquivalentCLP: 2499,
    launchBadge: 'Beta · -42%',
    promoPeriodNote: 'Anual: $29.990/año (2+ meses gratis)',
    monthlyPriceUSD: '~$3.5 USD / mes',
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
    canUseFullExerciseBank: true,
    canUseRubricGenerator: false,
    canUsePortfolioStudio: false,
    canUseClientBillingAndHealth: true,
    canUseClientPortal: true,
    maxClientPortals: 30,
    canUseMesocycleOverloadAlerts: false,
  },
  pro: {
    tier: 'pro',
    label: 'Pro',
    tagline: 'Todo Plus + Todo Entrenador + IA ampliada, Portales ilimitados y Cobertura MINEDUC',
    monthlyPriceCLP: '$5.490 / mes',
    regularPriceCLP: '$9.990 / mes',
    monthlyPriceAmountCLP: 5490,
    regularPriceAmountCLP: 9990,
    promo3mPriceAmountCLP: 12990,
    promo3mMonthlyEquivalentCLP: 4330,
    annualPriceAmountCLP: 44990,
    annualMonthlyEquivalentCLP: 3749,
    launchBadge: 'Beta · -45%',
    promoPeriodNote: 'Anual: $44.990/año (enero y febrero gratis)',
    monthlyPriceUSD: '~$5.5 USD / mes',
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
    canUseFullExerciseBank: true,
    canUseRubricGenerator: true,
    canUsePortfolioStudio: true,
    canUseClientBillingAndHealth: true,
    canUseClientPortal: true,
    maxClientPortals: 9999,
    canUseMesocycleOverloadAlerts: true,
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
