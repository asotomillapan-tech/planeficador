import {
  CalendarEvent,
  Course,
  CurriculumOA,
  CurriculumSubject,
  EducationLevel,
  GradeEntry,
  LessonPlan,
  Student,
} from '../types';

export function normalizeSpanishText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export interface OAFilterCriteria {
  query?: string;
  level?: EducationLevel | 'todos';
  subject?: CurriculumSubject | 'todas';
  eje?: string | 'todos';
}

export function filterOAs(
  oas: CurriculumOA[],
  criteria: OAFilterCriteria
): CurriculumOA[] {
  const normalizedQuery = normalizeSpanishText(criteria.query ?? '');
  const queryTerms = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  return oas.filter((oa) => {
    if (criteria.level && criteria.level !== 'todos' && oa.level !== criteria.level) {
      return false;
    }
    if (criteria.subject && criteria.subject !== 'todas' && oa.subject !== criteria.subject) {
      return false;
    }
    if (criteria.eje && criteria.eje !== 'todos' && oa.eje !== criteria.eje) {
      return false;
    }
    if (queryTerms.length > 0) {
      const haystack = normalizeSpanishText(
        [
          oa.code,
          oa.level,
          oa.subject,
          oa.eje,
          oa.unidadSugerida,
          oa.description,
          ...oa.keywords,
          ...oa.indicadores,
        ].join(' ')
      );
      return queryTerms.every((term) => haystack.includes(term));
    }
    return true;
  });
}

export interface PlanFilterCriteria {
  query?: string;
  courseId?: string;
  level?: EducationLevel | 'todos';
  unidad?: string;
  oaCode?: string;
  dateFilter?: 'todas' | 'con_fecha' | 'sin_fecha';
  context?: 'todos' | 'escolar' | 'academia';
}

export function filterLessonPlans(
  plans: LessonPlan[],
  criteria: PlanFilterCriteria
): LessonPlan[] {
  const q = normalizeSpanishText(criteria.query ?? '');
  const unitQ = normalizeSpanishText(criteria.unidad ?? '');
  const oaQ = normalizeSpanishText(criteria.oaCode ?? '');

  return plans.filter((plan) => {
    if (criteria.context && criteria.context !== 'todos' && plan.context !== criteria.context) {
      return false;
    }
    if (criteria.courseId && criteria.courseId !== 'todos' && plan.courseId !== criteria.courseId) {
      return false;
    }
    if (criteria.level && criteria.level !== 'todos' && plan.level !== criteria.level) {
      return false;
    }
    if (criteria.dateFilter === 'con_fecha' && !plan.date.trim()) {
      return false;
    }
    if (criteria.dateFilter === 'sin_fecha' && plan.date.trim()) {
      return false;
    }
    if (unitQ && !normalizeSpanishText(plan.unidad).includes(unitQ)) {
      return false;
    }
    if (
      oaQ &&
      !plan.oaCodes.some((code) => normalizeSpanishText(code).includes(oaQ)) &&
      !normalizeSpanishText(plan.oaText).includes(oaQ)
    ) {
      return false;
    }
    if (q) {
      const haystack = normalizeSpanishText(
        [
          plan.title,
          plan.unidad,
          plan.level,
          plan.objetivoClase,
          plan.oaCodes.join(' '),
          plan.oaText,
          plan.desarrollo,
        ].join(' ')
      );
      return haystack.includes(q);
    }
    return true;
  });
}

export function calculateStudentAverage(grades: GradeEntry[]): number | null {
  if (!grades.length) return null;
  const valid = grades.filter((g) => Number.isFinite(g.score) && g.score >= 1 && g.score <= 7);
  if (!valid.length) return null;
  const sum = valid.reduce((acc, g) => acc + g.score, 0);
  return Math.round((sum / valid.length) * 10) / 10;
}

export function calculateCourseAverage(students: Student[]): number | null {
  const averages = students
    .map((s) => calculateStudentAverage(s.grades))
    .filter((avg): avg is number => avg !== null);
  if (!averages.length) return null;
  const sum = averages.reduce((acc, v) => acc + v, 0);
  return Math.round((sum / averages.length) * 10) / 10;
}

export interface CourseCoverageMetric {
  courseId: string;
  courseName: string;
  level: EducationLevel;
  totalLevelOAs: number;
  coveredOACodes: string[];
  coveragePct: number;
  planCount: number;
}

export function calculateOACoverage(
  plans: LessonPlan[],
  courses: Course[],
  oas: CurriculumOA[]
): CourseCoverageMetric[] {
  return courses.map((course) => {
    const levelOAs = oas.filter((oa) => oa.level === course.level);
    const coursePlans = plans.filter((p) => p.courseId === course.id);
    const coveredSet = new Set<string>();
    for (const plan of coursePlans) {
      for (const code of plan.oaCodes) {
        coveredSet.add(code);
      }
    }
    const denominator = Math.max(levelOAs.length, 1);
    const matchedCount = levelOAs.length
      ? levelOAs.filter((oa) => coveredSet.has(oa.code)).length
      : coveredSet.size;
    const coveragePct = Math.min(100, Math.round((matchedCount / denominator) * 100));

    return {
      courseId: course.id,
      courseName: course.name,
      level: course.level,
      totalLevelOAs: levelOAs.length,
      coveredOACodes: Array.from(coveredSet),
      coveragePct,
      planCount: coursePlans.length,
    };
  });
}

export interface UpcomingReminder {
  event: CalendarEvent;
  daysUntil: number;
  isUrgent: boolean;
}

export function getUpcomingExamReminders(
  events: CalendarEvent[],
  referenceDateISO: string,
  maxWindowDays = 14
): UpcomingReminder[] {
  const refTime = new Date(`${referenceDateISO}T00:00:00`).getTime();
  if (Number.isNaN(refTime)) return [];

  const msPerDay = 24 * 60 * 60 * 1000;
  const results: UpcomingReminder[] = [];

  for (const ev of events) {
    if (ev.completed || !ev.date) continue;
    const evTime = new Date(`${ev.date}T00:00:00`).getTime();
    if (Number.isNaN(evTime)) continue;
    const daysUntil = Math.round((evTime - refTime) / msPerDay);
    const triggerWindow = Math.max(ev.reminderDaysBefore || 0, ev.type === 'examen' ? 7 : 3);
    if (daysUntil >= 0 && daysUntil <= Math.min(maxWindowDays, Math.max(triggerWindow, 7))) {
      if (ev.type === 'examen' || ev.type === 'recordatorio' || daysUntil <= ev.reminderDaysBefore) {
        results.push({
          event: ev,
          daysUntil,
          isUrgent: daysUntil <= 2 && ev.type === 'examen',
        });
      }
    }
  }

  return results.sort((a, b) => a.daysUntil - b.daysUntil || a.event.startTime.localeCompare(b.event.startTime));
}

export interface PlanChecklistItem {
  id: string;
  label: string;
  completed: boolean;
  hint: string;
}

export function evaluatePlanChecklist(plan: LessonPlan): {
  items: PlanChecklistItem[];
  completedCount: number;
  totalCount: number;
} {
  const items: PlanChecklistItem[] = [
    {
      id: 'title',
      label: 'Título y unidad definidos',
      completed: plan.title.trim().length >= 4 && plan.unidad.trim().length >= 3,
      hint: 'Asigna un título claro y la unidad didáctica o microciclo.',
    },
    {
      id: 'oa',
      label: 'OA curricular vinculado',
      completed: plan.oaCodes.length > 0 || plan.oaText.trim().length >= 15,
      hint: 'Vincula al menos un OA del nivel desde el selector o buscador.',
    },
    {
      id: 'objetivo',
      label: 'Objetivo de clase observable',
      completed: plan.objetivoClase.trim().length >= 20,
      hint: 'Incluye verbo de acción, contenido motriz y contexto o actitud.',
    },
    {
      id: 'inicio',
      label: 'Inicio / Activación planificada',
      completed: plan.inicio.trim().length >= 20,
      hint: 'Detalla activación, movilidad articular y tiempo estimado.',
    },
    {
      id: 'desarrollo',
      label: 'Desarrollo con progresión motriz',
      completed: plan.desarrollo.trim().length >= 40,
      hint: 'Describe actividades progresivas, organización espacial y consignas.',
    },
    {
      id: 'cierre',
      label: 'Cierre y vuelta a la calma',
      completed: plan.cierre.trim().length >= 15,
      hint: 'Incluye elongación/relajación y cierre metacognitivo.',
    },
    {
      id: 'evaluacion',
      label: 'Evaluación e instrumento definidos',
      completed: plan.evaluacion.trim().length >= 15,
      hint: 'Indica qué indicadores observarás y con qué instrumento.',
    },
  ];

  const completedCount = items.filter((item) => item.completed).length;
  return {
    items,
    completedCount,
    totalCount: items.length,
  };
}

export const DAY_NAMES_SHORT: Record<number, string> = {
  1: 'Lun',
  2: 'Mar',
  3: 'Mié',
  4: 'Jue',
  5: 'Vie',
  6: 'Sáb',
  7: 'Dom',
};

export const DAY_NAMES_FULL: Record<number, string> = {
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
  7: 'Domingo',
};
