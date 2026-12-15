import type { CollabSectionComment, CollabSectionKey, LessonPlan } from '../types.ts';

export const COLLAB_SECTION_LABELS: Record<CollabSectionKey, string> = {
  objetivoClase: 'Objetivo de clase',
  inicio: 'Inicio',
  desarrollo: 'Desarrollo',
  cierre: 'Cierre',
  evaluacion: 'Evaluación',
  adaptacionesDUA: 'Adaptaciones DUA',
};

export interface PlanSectionDiffItem {
  field: keyof LessonPlan;
  label: string;
  before: string;
  after: string;
}

const DIFF_TRACKED_FIELDS: Array<{ key: keyof LessonPlan; label: string }> = [
  { key: 'title', label: 'Título' },
  { key: 'unidad', label: 'Unidad' },
  { key: 'objetivoClase', label: 'Objetivo de clase' },
  { key: 'aptitudesHabilidades', label: 'Aptitudes y habilidades' },
  { key: 'actitudes', label: 'Actitudes' },
  { key: 'inicio', label: 'Inicio' },
  { key: 'desarrollo', label: 'Desarrollo' },
  { key: 'cierre', label: 'Cierre' },
  { key: 'evaluacion', label: 'Evaluación' },
  { key: 'recursos', label: 'Recursos' },
  { key: 'adaptacionesDUA', label: 'Adaptaciones DUA' },
];

/**
 * Computes human-readable field differences between an older snapshot and the current plan.
 */
export function computePlanSectionChanges(
  olderPlan: LessonPlan,
  currentPlan: LessonPlan
): PlanSectionDiffItem[] {
  const diffs: PlanSectionDiffItem[] = [];
  for (const { key, label } of DIFF_TRACKED_FIELDS) {
    const before = String(olderPlan[key] ?? '').trim();
    const after = String(currentPlan[key] ?? '').trim();
    if (before !== after) {
      diffs.push({ field: key, label, before, after });
    }
  }
  return diffs;
}

/**
 * Counts open (unresolved) inline comments per plan section.
 */
export function countOpenCommentsBySection(
  comments: CollabSectionComment[]
): Record<CollabSectionKey, number> {
  const counts: Record<CollabSectionKey, number> = {
    objetivoClase: 0,
    inicio: 0,
    desarrollo: 0,
    cierre: 0,
    evaluacion: 0,
    adaptacionesDUA: 0,
  };
  for (const c of comments) {
    if (!c.resolved && c.sectionKey in counts) {
      counts[c.sectionKey] += 1;
    }
  }
  return counts;
}

/**
 * Idempotently inserts or updates a section comment in state.
 */
export function upsertSectionComment(
  comments: CollabSectionComment[],
  incoming: CollabSectionComment
): CollabSectionComment[] {
  if (comments.some((c) => c.id === incoming.id)) {
    return comments.map((c) => (c.id === incoming.id ? incoming : c));
  }
  return [...comments, incoming];
}

/**
 * Removes a section comment by ID.
 */
export function removeSectionComment(
  comments: CollabSectionComment[],
  commentId: string
): CollabSectionComment[] {
  return comments.filter((c) => c.id !== commentId);
}
