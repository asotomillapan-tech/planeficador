import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractMentionHandles,
  filterMentionCandidates,
  findActiveMentionQuery,
  insertMentionAtCursor,
  parseTextWithMentions,
} from './mentionsLogic.ts';
import {
  computePlanSectionChanges,
  countOpenCommentsBySection,
  removeSectionComment,
  upsertSectionComment,
} from './collabEnhancementsLogic.ts';
import { runGlobalSearch } from './globalSearchLogic.ts';
import {
  describeOfflineMutation,
  enqueueOfflineMutation,
  type OfflineMutation,
} from './offlineSyncQueue.ts';
import type {
  CollabRoom,
  CollabSectionComment,
  Course,
  CurriculumOA,
  FriendConnection,
  LessonPlan,
  PlanCollection,
} from '../types.ts';

const basePlan: LessonPlan = {
  id: 'p1',
  title: 'Velocidad y relevos',
  context: 'escolar',
  templateId: 'tpl-default',
  courseId: 'c1',
  date: '2026-05-10',
  durationMinutes: 90,
  level: '5° Básico',
  subject: 'Educación Física y Salud',
  unidad: 'Unidad 1: Atletismo',
  oaCodes: ['EF05 OA 01'],
  oaText: 'Demostrar la aplicación de habilidades motrices básicas.',
  objetivoClase: 'Aplicar carrera de velocidad y entrega de testimonio',
  aptitudesHabilidades: 'Coordinación',
  actitudes: 'Trabajo en equipo',
  inicio: 'Calentamiento articular 10 min',
  desarrollo: 'Postas de 4x50m en grupos',
  cierre: 'Elongación y metacognición',
  recursos: 'Testimonios y conos',
  evaluacion: 'Lista de cotejo',
  instrumentoEvaluacion: 'Lista de cotejo',
  adaptacionesDUA: 'Señal visual y sonora de partida',
  customFields: [],
  status: 'lista',
  createdAt: '2026-05-10T09:00:00.000Z',
  updatedAt: '2026-05-10T10:00:00.000Z',
};

describe('mentionsLogic', () => {
  it('extracts unique normalized @handles without email false positives', () => {
    const handles = extractMentionHandles(
      'Hola @profe.ana y @CARLOS_EF, revisen correo@ufromail.cl y @profe.ana!'
    );
    assert.deepEqual(handles, ['@profe.ana', '@carlos_ef']);
  });

  it('parses text segments cleanly for safe JSX rendering', () => {
    const segments = parseTextWithMentions('Revisar @n.rogel02 el bloque de inicio.');
    assert.equal(segments.length, 3);
    assert.deepEqual(segments[0], { type: 'text', value: 'Revisar ' });
    assert.deepEqual(segments[1], {
      type: 'mention',
      value: '@n.rogel02',
      handle: '@n.rogel02',
    });
    assert.deepEqual(segments[2], { type: 'text', value: ' el bloque de inicio.' });
  });

  it('detects active @query at cursor and inserts selected handle cleanly', () => {
    const text = 'Excelente idea @pro';
    const match = findActiveMentionQuery(text, text.length);
    assert.ok(match);
    assert.equal(match.query, 'pro');

    const inserted = insertMentionAtCursor(text, match.startIndex, match.endIndex, '@profe_ana');
    assert.equal(inserted.nextText, 'Excelente idea @profe_ana ');
    assert.equal(inserted.nextCursor, 'Excelente idea @profe_ana '.length);
  });

  it('filters mention candidates by name or handle', () => {
    const candidates = [
      { id: '1', name: 'Ana Morales', handle: '@a.morales' },
      { id: '2', name: 'Carlos Pérez', handle: '@c.perez' },
    ];
    const filtered = filterMentionCandidates(candidates, 'mora');
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].id, '1');
  });
});

describe('collabEnhancementsLogic', () => {
  it('computes changed sections between two plan snapshots', () => {
    const nextPlan: LessonPlan = {
      ...basePlan,
      inicio: 'Movilidad articular + juego de reacción',
      evaluacion: 'Rúbrica formativa por parejas',
    };
    const diff = computePlanSectionChanges(basePlan, nextPlan);
    assert.equal(diff.length, 2);
    assert.deepEqual(
      diff.map((d) => d.field),
      ['inicio', 'evaluacion']
    );
  });

  it('upserts, counts open comments per section, and removes comments cleanly', () => {
    const c1: CollabSectionComment = {
      id: 'cm1',
      roomId: 'r1',
      sectionKey: 'inicio',
      authorId: 'u1',
      authorName: 'Ana',
      authorInitials: 'AN',
      authorColor: '#111214',
      text: 'Ajustar tiempo a 15 min',
      resolved: false,
      createdAt: 'Ahora',
      createdAtIso: '2026-05-10T10:00:00.000Z',
    };
    const c2: CollabSectionComment = {
      ...c1,
      id: 'cm2',
      sectionKey: 'cierre',
      resolved: true,
    };

    let list = upsertSectionComment([], c1);
    list = upsertSectionComment(list, c2);
    const counts = countOpenCommentsBySection(list);
    assert.equal(counts.inicio, 1);
    assert.equal(counts.cierre, 0);

    // Resolve c1 via upsert
    list = upsertSectionComment(list, { ...c1, resolved: true });
    assert.equal(countOpenCommentsBySection(list).inicio, 0);

    list = removeSectionComment(list, 'cm1');
    assert.equal(list.length, 1);
    assert.equal(list[0].id, 'cm2');
  });
});

describe('globalSearchLogic', () => {
  it('finds matching plans, rooms, collections, courses, friends, and OAs accent-insensitively', () => {
    const rooms: CollabRoom[] = [
      {
        id: 'r1',
        title: 'Sala Atletismo 5°B',
        ownerId: 'u1',
        collaboratorIds: ['u2'],
        plan: basePlan,
        messages: [],
        updatedAt: 'Ahora',
        lastActivity: 'Editado',
      },
    ];
    const collections: PlanCollection[] = [
      {
        id: 'col1',
        ownerId: 'u1',
        ownerName: 'Ana',
        name: 'Paquete Atletismo 1° Semestre',
        description: 'Unidad de velocidad',
        department: 'Depto. Educación Física',
        levelScope: '5° Básico',
        semester: '1° Semestre',
        color: '#111214',
        planIds: ['p1'],
        roomIds: ['r1'],
        sharedWithIds: ['u2'],
        updatedAt: '2026-05-10T10:00:00.000Z',
        createdAt: '2026-05-10T10:00:00.000Z',
      },
    ];
    const courses: Course[] = [
      {
        id: 'c1',
        name: '5° Básico A',
        level: '5° Básico',
        context: 'escolar',
        institution: 'Liceo Nacional',
        students: [],
        schedule: [],
      },
    ];
    const friends: FriendConnection[] = [
      {
        id: 'u2',
        name: 'Matías Rojas',
        handle: '@m.rojas',
        roleTitle: 'Docente Atletismo',
        institution: 'Liceo Nacional',
        city: 'Temuco',
        avatarInitials: 'MR',
        avatarColor: '#503BB0',
        status: 'connected',
        specialty: 'Atletismo',
        publicPlansCount: 3,
        mutualFriends: 1,
      },
    ];
    const oas: CurriculumOA[] = [
      {
        id: 'oa1',
        code: 'EF05 OA 01',
        level: '5° Básico',
        cycle: '2° Ciclo',
        subject: 'Educación Física y Salud',
        eje: 'Habilidades Motrices',
        unidadSugerida: 'Unidad 1: Atletismo',
        description: 'Demostrar la aplicación de habilidades motrices básicas en atletismo.',
        keywords: ['atletismo', 'velocidad'],
        indicadores: ['Ejecuta carrera'],
        actitudes: ['Trabajo en equipo'],
        sugerenciaPedagogica: 'Usar postas cortas.',
      },
    ];

    const res = runGlobalSearch({
      query: 'atletismo',
      plans: [basePlan],
      collabRooms: rooms,
      collections,
      courses,
      oas,
      friends,
    });

    const categories = new Set(res.map((r) => r.category));
    assert.ok(categories.has('plan'));
    assert.ok(categories.has('collab'));
    assert.ok(categories.has('collection'));
    assert.ok(categories.has('person'));
    assert.ok(categories.has('oa'));
  });
});

describe('offlineSyncQueue (collab + labels)', () => {
  it('coalesces consecutive save_collab_plan mutations merging changedFields', () => {
    const m1: OfflineMutation = {
      id: 'm1',
      kind: 'save_collab_plan',
      entityId: 'room-1',
      payload: {
        title: 'Sala 1',
        plan: basePlan,
        changedFields: { inicio: 'Nuevo inicio' },
        sectionChanged: 'Inicio',
      },
      queuedAt: '2026-05-10T10:00:00.000Z',
    };
    const m2: OfflineMutation = {
      id: 'm2',
      kind: 'save_collab_plan',
      entityId: 'room-1',
      payload: {
        title: 'Sala 1',
        plan: { ...basePlan, inicio: 'Nuevo inicio', cierre: 'Nuevo cierre' },
        changedFields: { cierre: 'Nuevo cierre' },
        sectionChanged: 'Cierre',
      },
      queuedAt: '2026-05-10T10:01:00.000Z',
    };

    const q = enqueueOfflineMutation(enqueueOfflineMutation([], m1), m2);
    assert.equal(q.length, 1);
    assert.equal(q[0].kind, 'save_collab_plan');
    if (q[0].kind === 'save_collab_plan') {
      assert.deepEqual(q[0].payload.changedFields, {
        inicio: 'Nuevo inicio',
        cierre: 'Nuevo cierre',
      });
    }
    assert.match(describeOfflineMutation(q[0]), /Sala colaborativa/);
  });
});
