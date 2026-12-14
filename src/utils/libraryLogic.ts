import type { CollabRoom, EducationLevel, LessonPlan } from '../types';
import { filterLessonPlans } from './curriculumLogic';

export type LibrarySourceFilter = 'todas' | 'personales' | 'colaborativas';

export interface LibraryPlanEntry {
  entryKey: string;
  kind: 'personal' | 'collaborative';
  plan: LessonPlan;
  roomId?: string;
  roomTitle?: string;
  collaboratorsCount?: number;
  lastActivity?: string;
  isOwner?: boolean;
}

export interface UnifiedLibraryFilters {
  source: LibrarySourceFilter;
  query: string;
  courseId: string;
  level: EducationLevel | 'todos';
  unidad: string;
  oaCode: string;
  dateFilter: 'todas' | 'con_fecha' | 'sin_fecha';
}

/**
 * Normalizes a collaborative room's embedded plan so it participates seamlessly
 * in personal library search, level/unit/OA filtering, PDF export, and Excel export.
 */
export function buildCollaborativeLibraryPlan(room: CollabRoom): LessonPlan {
  const base = room.plan;
  return {
    ...base,
    title: (base.title || room.title || 'Planificación colaborativa').trim(),
    oaCodes: Array.isArray(base.oaCodes) ? base.oaCodes : [],
    updatedAt: base.updatedAt || room.updatedAt || '',
  };
}

/**
 * Merges personal lesson plans and collaborative rooms into a unified personal
 * library list, applying all filters consistently and sorting newest first.
 */
export function buildUnifiedLibraryEntries(params: {
  plans: LessonPlan[];
  collabRooms: CollabRoom[];
  currentUserId?: string;
  filters: UnifiedLibraryFilters;
}): LibraryPlanEntry[] {
  const { plans, collabRooms, currentUserId, filters } = params;

  const personalEntries: LibraryPlanEntry[] =
    filters.source === 'colaborativas'
      ? []
      : filterLessonPlans(plans, {
          query: filters.query,
          courseId: filters.courseId,
          level: filters.level,
          unidad: filters.unidad,
          oaCode: filters.oaCode,
          dateFilter: filters.dateFilter,
        }).map((plan) => ({
          entryKey: `personal:${plan.id}`,
          kind: 'personal',
          plan,
        }));

  const collabEntries: LibraryPlanEntry[] =
    filters.source === 'personales'
      ? []
      : collabRooms
          .map((room) => ({
            room,
            plan: buildCollaborativeLibraryPlan(room),
          }))
          .filter(({ room, plan }) => {
            // Also allow matching against the room title when searching by keyword
            const matchesStandard =
              filterLessonPlans([plan], {
                query: filters.query,
                courseId: filters.courseId,
                level: filters.level,
                unidad: filters.unidad,
                oaCode: filters.oaCode,
                dateFilter: filters.dateFilter,
              }).length > 0;
            if (matchesStandard) return true;
            if (!filters.query.trim()) return false;
            // Fallback: check roomTitle while honoring all non-query filters
            const matchesOtherFilters =
              filterLessonPlans([plan], {
                query: '',
                courseId: filters.courseId,
                level: filters.level,
                unidad: filters.unidad,
                oaCode: filters.oaCode,
                dateFilter: filters.dateFilter,
              }).length > 0;
            if (!matchesOtherFilters) return false;
            return room.title.toLowerCase().includes(filters.query.trim().toLowerCase());
          })
          .map(({ room, plan }) => ({
            entryKey: `collab:${room.id}`,
            kind: 'collaborative',
            plan,
            roomId: room.id,
            roomTitle: room.title,
            collaboratorsCount: (room.collaboratorIds?.length ?? 0) + 1,
            lastActivity: room.lastActivity,
            isOwner: currentUserId ? room.ownerId === currentUserId : undefined,
          }));

  return [...personalEntries, ...collabEntries].sort((a, b) => {
    const dateCmp = (b.plan.date || '0000').localeCompare(a.plan.date || '0000');
    if (dateCmp !== 0) return dateCmp;
    return (b.plan.updatedAt || '').localeCompare(a.plan.updatedAt || '');
  });
}
