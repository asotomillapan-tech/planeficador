import type {
  CollabRoom,
  Course,
  CurriculumOA,
  FriendConnection,
  LessonPlan,
  PlanCollection,
} from '../types.ts';

export type GlobalSearchCategory =
  | 'plan'
  | 'collab'
  | 'collection'
  | 'course'
  | 'oa'
  | 'person';

export interface GlobalSearchResult {
  id: string;
  category: GlobalSearchCategory;
  title: string;
  subtitle: string;
  meta: string;
  score: number;
  entityId: string;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function matchScore(haystack: string, query: string, boost = 0): number {
  if (!query) return 1 + boost;
  const norm = normalizeText(haystack);
  if (!norm) return 0;
  if (norm === query) return 120 + boost;
  if (norm.startsWith(query)) return 85 + boost;
  if (norm.includes(query)) return 55 + boost;
  const tokens = query.split(/\s+/).filter(Boolean);
  if (tokens.length > 1 && tokens.every((t) => norm.includes(t))) {
    return 40 + boost;
  }
  return 0;
}

export function runGlobalSearch(params: {
  query: string;
  plans: LessonPlan[];
  collabRooms: CollabRoom[];
  collections: PlanCollection[];
  courses: Course[];
  oas: CurriculumOA[];
  friends: FriendConnection[];
  limitPerCategory?: number;
}): GlobalSearchResult[] {
  const q = normalizeText(params.query);
  const maxPerCat = params.limitPerCategory ?? (q ? 5 : 3);
  const results: GlobalSearchResult[] = [];

  // 1. Personal lesson plans
  const planMatches: GlobalSearchResult[] = [];
  for (const plan of params.plans) {
    const titleScore = matchScore(plan.title || '', q, 20);
    const bodyScore = matchScore(
      `${plan.level} ${plan.unidad} ${plan.oaCodes.join(' ')} ${plan.objetivoClase}`,
      q,
      0
    );
    const score = Math.max(titleScore, bodyScore);
    if (score > 0) {
      planMatches.push({
        id: `plan:${plan.id}`,
        category: 'plan',
        title: plan.title || 'Planificación sin título',
        subtitle: plan.unidad || plan.objetivoClase || 'Planificación personal',
        meta: [plan.level, plan.oaCodes[0] || null].filter(Boolean).join(' · '),
        score,
        entityId: plan.id,
      });
    }
  }
  results.push(...planMatches.sort((a, b) => b.score - a.score).slice(0, maxPerCat));

  // 2. Collaborative rooms
  const collabMatches: GlobalSearchResult[] = [];
  for (const room of params.collabRooms) {
    const score = Math.max(
      matchScore(room.title, q, 18),
      matchScore(`${room.plan?.title || ''} ${room.plan?.level || ''} ${room.plan?.unidad || ''}`, q, 0)
    );
    if (score > 0) {
      collabMatches.push({
        id: `collab:${room.id}`,
        category: 'collab',
        title: room.title || room.plan?.title || 'Sala colaborativa',
        subtitle: room.plan?.unidad || room.lastActivity || 'Sala activa',
        meta: `${room.plan?.level || 'Equipo'} · ${room.collaboratorIds.length + 1} integrantes`,
        score,
        entityId: room.id,
      });
    }
  }
  results.push(...collabMatches.sort((a, b) => b.score - a.score).slice(0, maxPerCat));

  // 3. Shared collections / department folders
  const colMatches: GlobalSearchResult[] = [];
  for (const col of params.collections) {
    const score = Math.max(
      matchScore(col.name, q, 15),
      matchScore(`${col.department} ${col.levelScope} ${col.semester} ${col.description}`, q, 0)
    );
    if (score > 0) {
      const totalItems = col.planIds.length + col.roomIds.length;
      colMatches.push({
        id: `collection:${col.id}`,
        category: 'collection',
        title: col.name,
        subtitle: col.department || col.description || 'Carpeta de departamento',
        meta: `${col.levelScope || 'Multi-nivel'} · ${totalItems} ${totalItems === 1 ? 'plan' : 'planes'}`,
        score,
        entityId: col.id,
      });
    }
  }
  results.push(...colMatches.sort((a, b) => b.score - a.score).slice(0, maxPerCat));

  // 4. Courses
  const courseMatches: GlobalSearchResult[] = [];
  for (const course of params.courses) {
    const score = Math.max(
      matchScore(course.name, q, 14),
      matchScore(`${course.level} ${course.institution || ''}`, q, 0)
    );
    if (score > 0) {
      courseMatches.push({
        id: `course:${course.id}`,
        category: 'course',
        title: course.name,
        subtitle: course.institution || 'Curso activo',
        meta: `${course.level} · ${course.students.length} estudiantes`,
        score,
        entityId: course.id,
      });
    }
  }
  results.push(...courseMatches.sort((a, b) => b.score - a.score).slice(0, maxPerCat));

  // 5. Colleagues / Friends
  const personMatches: GlobalSearchResult[] = [];
  for (const friend of params.friends) {
    const score = Math.max(
      matchScore(friend.name, q, 12),
      matchScore(`${friend.handle} ${friend.institution || ''} ${friend.specialty || ''}`, q, 0)
    );
    if (score > 0) {
      personMatches.push({
        id: `person:${friend.id}`,
        category: 'person',
        title: friend.name,
        subtitle: friend.institution || friend.roleTitle || 'Docente EFI',
        meta: friend.handle,
        score,
        entityId: friend.id,
      });
    }
  }
  results.push(...personMatches.sort((a, b) => b.score - a.score).slice(0, maxPerCat));

  // 6. Official MINEDUC Curriculum OAs (only when query has >= 2 chars to keep empty state clean)
  if (q.length >= 2) {
    const oaMatches: GlobalSearchResult[] = [];
    for (const oa of params.oas) {
      const score = Math.max(
        matchScore(oa.code, q, 16),
        matchScore(`${oa.level} ${oa.unidadSugerida} ${oa.description} ${oa.keywords.join(' ')}`, q, 0)
      );
      if (score > 0) {
        oaMatches.push({
          id: `oa:${oa.id}`,
          category: 'oa',
          title: `${oa.code} · ${oa.level}`,
          subtitle: oa.description.slice(0, 110),
          meta: oa.unidadSugerida || oa.eje,
          score,
          entityId: oa.code,
        });
      }
    }
    results.push(...oaMatches.sort((a, b) => b.score - a.score).slice(0, maxPerCat));
  }

  return results;
}
