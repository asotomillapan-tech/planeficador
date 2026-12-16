import type { LessonPlan } from '../types.ts';

export interface PortfolioChecklistItem {
  id: string;
  mbeCriterion: string;
  title: string;
  guidance: string;
  autoCheck: (plan: LessonPlan) => boolean;
}

export interface PortfolioReflectionDraft {
  planId: string;
  secuenciaClaseNumero: 1 | 2 | 3;
  contextoGrupo: string;
  decisionPedagogica: string;
  usoErrorFormativo: string;
  reflexionPostClase: string;
  manualChecks: Record<string, boolean>;
  updatedAt: string;
}

export const PORTFOLIO_MBE_CHECKLIST: PortfolioChecklistItem[] = [
  {
    id: 'mbe-oa-coherence',
    mbeCriterion: 'MBE A.1 · Dominio Curricular',
    title: 'Coherencia entre OA MINEDUC y Objetivo de la Clase',
    guidance:
      'El objetivo de la clase desglosa el OA oficial con habilidad observable, contenido motriz y condición/contexto verificable.',
    autoCheck: (plan) =>
      plan.oaCodes.length > 0 && plan.objetivoClase.trim().length >= 35,
  },
  {
    id: 'mbe-block-progression',
    mbeCriterion: 'MBE A.3 · Estructura Didáctica',
    title: 'Secuencia progresiva Inicio – Desarrollo – Cierre con tiempos realistas',
    guidance:
      'Los tres bloques muestran progresión de intensidad y transferencia motriz coherente con la duración total.',
    autoCheck: (plan) =>
      plan.inicio.trim().length >= 30 &&
      plan.desarrollo.trim().length >= 50 &&
      plan.cierre.trim().length >= 25,
  },
  {
    id: 'mbe-dua-inclusion',
    mbeCriterion: 'MBE B.1 · Diversidad e Inclusión (DUA)',
    title: 'Estrategias DUA concretas para participación equitativa',
    guidance:
      'Explicita múltiples formas de representación, acción y motivación sin excluir estudiantes por nivel físico o NEE.',
    autoCheck: (plan) => plan.adaptacionesDUA.trim().length >= 35,
  },
  {
    id: 'mbe-formative-eval',
    mbeCriterion: 'MBE A.5 · Evaluación Formativa',
    title: 'Monitoreo formativo e instrumento alineado al objetivo',
    guidance:
      'Describe cómo se recoge evidencia durante la clase y con qué instrumento concreto (rúbrica, lista de cotejo o escala).',
    autoCheck: (plan) =>
      plan.evaluacion.trim().length >= 30 &&
      plan.instrumentoEvaluacion.trim().length >= 5,
  },
  {
    id: 'mbe-attitude-climate',
    mbeCriterion: 'MBE B.2 · Clima de Aula y Autocuidado',
    title: 'Actitudes, convivencia motriz y seguridad explícitas',
    guidance:
      'Incluye actitudes observables (respeto, trabajo en equipo, autocuidado o higiene) y recursos bien previstos.',
    autoCheck: (plan) =>
      plan.actitudes.trim().length >= 20 && plan.recursos.trim().length >= 15,
  },
];

export function evaluatePortfolioReadiness(
  plan: LessonPlan,
  manualChecks: Record<string, boolean> = {}
): {
  completedCount: number;
  totalCount: number;
  readinessPct: number;
  items: Array<{
    id: string;
    mbeCriterion: string;
    title: string;
    guidance: string;
    autoPassed: boolean;
    checked: boolean;
  }>;
} {
  const items = PORTFOLIO_MBE_CHECKLIST.map((item) => {
    const autoPassed = item.autoCheck(plan);
    const checked = manualChecks[item.id] ?? autoPassed;
    return {
      id: item.id,
      mbeCriterion: item.mbeCriterion,
      title: item.title,
      guidance: item.guidance,
      autoPassed,
      checked,
    };
  });
  const completedCount = items.filter((i) => i.checked).length;
  const totalCount = items.length;
  const readinessPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, readinessPct, items };
}

export function buildEmptyPortfolioDraft(planId: string): PortfolioReflectionDraft {
  return {
    planId,
    secuenciaClaseNumero: 1,
    contextoGrupo: '',
    decisionPedagogica: '',
    usoErrorFormativo: '',
    reflexionPostClase: '',
    manualChecks: {},
    updatedAt: new Date().toISOString(),
  };
}

export function formatPortfolioSummaryForCopy(
  plan: LessonPlan,
  draft: PortfolioReflectionDraft
): string {
  return [
    `PORTAFOLIO EVALUACIÓN DOCENTE (MÓDULO 1 · MBE)`,
    `Clase ${draft.secuenciaClaseNumero} de 3 · ${plan.title || 'Sin título'} (${plan.level})`,
    `OA: ${plan.oaCodes.join(', ') || 'No especificado'}`,
    `Objetivo: ${plan.objetivoClase || '—'}`,
    ``,
    `1. Contexto y características del curso:`,
    draft.contextoGrupo || '—',
    ``,
    `2. Fundamento de decisiones pedagógicas y DUA:`,
    draft.decisionPedagogica || '—',
    ``,
    `3. Uso formativo del error y retroalimentación en cancha:`,
    draft.usoErrorFormativo || '—',
    ``,
    `4. Reflexión y ajuste para la siguiente clase de la secuencia:`,
    draft.reflexionPostClase || '—',
  ].join('\n');
}
