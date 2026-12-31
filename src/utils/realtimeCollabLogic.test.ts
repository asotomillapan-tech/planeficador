import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  CollabChatMessage,
  CollabPresenceMember,
  CollabRoom,
  FeedComment,
  FeedPost,
  LessonPlan,
} from '../types';
import {
  applyRemoteCollabPlanPatch,
  formatTypingUsersLabel,
  getRemotePresencePeers,
  mergeRealtimeCollabMessage,
  mergeRealtimeFeedComment,
  mergeRealtimeFeedPost,
} from './realtimeCollabLogic';

function makePlan(overrides: Partial<LessonPlan> = {}): LessonPlan {
  return {
    id: 'plan-1',
    title: 'Clase colaborativa base',
    context: 'escolar',
    templateId: 'tpl-escolar-estandar',
    courseId: 'course-1',
    subject: 'Educación Física y Salud',
    level: '5° Básico',
    unidad: 'Unidad 1',
    oaCodes: ['EF05 OA 01'],
    oaText: 'Demostrar la aplicación de habilidades motrices.',
    date: '',
    durationMinutes: 90,
    objetivoClase: 'Practicar desplazamiento en estaciones.',
    aptitudesHabilidades: 'Coordinación y trabajo en equipo.',
    actitudes: 'Respeto por las reglas.',
    inicio: 'Movilidad articular 10 min.',
    desarrollo: 'Circuito de 4 estaciones.',
    cierre: 'Elongación y metacognición.',
    evaluacion: 'Lista de cotejo.',
    instrumentoEvaluacion: 'Lista de cotejo',
    recursos: 'Conos, balones, petos.',
    adaptacionesDUA: 'Apoyos visuales en cada estación.',
    customFields: [],
    status: 'borrador',
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeRoom(planOverrides: Partial<LessonPlan> = {}): CollabRoom {
  return {
    id: 'room-1',
    title: 'Sala 5° Básico',
    ownerId: 'u-1',
    collaboratorIds: ['u-1', 'u-2'],
    plan: makePlan(planOverrides),
    messages: [],
    lastActivity: 'Sala creada',
    updatedAt: '2026-01-01T10:00:00.000Z',
  };
}

test('applyRemoteCollabPlanPatch merges non-conflicting fields while protecting locally focused and pending fields', () => {
  const room = makeRoom({
    inicio: 'Borrador local en inicio',
    desarrollo: 'Desarrollo original',
    cierre: 'Cierre original',
  });

  const patched = applyRemoteCollabPlanPatch({
    room,
    patch: {
      inicio: 'Inicio remoto que NO debe pisar foco local',
      desarrollo: 'Circuito actualizado por Diego',
      cierre: 'Cierre pendiente local que NO debe pisarse',
    },
    sectionChanged: 'Desarrollo',
    actorName: 'Diego Pérez',
    updatedAt: '2026-01-01T10:05:00.000Z',
    locallyFocusedField: 'inicio',
    pendingLocalFields: new Set(['cierre']),
  });

  assert.equal(patched.plan.inicio, 'Borrador local en inicio');
  assert.equal(patched.plan.desarrollo, 'Circuito actualizado por Diego');
  assert.equal(patched.plan.cierre, 'Cierre original');
  assert.equal(patched.updatedAt, '2026-01-01T10:05:00.000Z');
  assert.equal(patched.lastActivity, 'Diego editó Desarrollo');
});

test('mergeRealtimeCollabMessage reconciles optimistic tmp-* message and avoids duplicates', () => {
  const optimistic: CollabChatMessage = {
    id: 'tmp-12345',
    senderId: 'u-1',
    senderName: 'Camila Rojas',
    senderInitials: 'CR',
    senderColor: '#C7FF2E',
    text: 'Agregué la rúbrica',
    createdAt: '10:00',
    reactions: {},
  };

  const persisted: CollabChatMessage = {
    ...optimistic,
    id: 'msg-real-1',
  };

  const reconciled = mergeRealtimeCollabMessage([optimistic], persisted);
  assert.equal(reconciled.length, 1);
  assert.equal(reconciled[0].id, 'msg-real-1');

  const deduped = mergeRealtimeCollabMessage(reconciled, persisted);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].id, 'msg-real-1');
});

test('mergeRealtimeFeedPost prepends new posts and updates existing posts idempotently', () => {
  const existing: FeedPost = {
    id: 'post-1',
    authorId: 'u-1',
    authorName: 'Camila Rojas',
    authorRole: 'Docente',
    authorInstitution: 'Colegio Demo',
    authorInitials: 'CR',
    authorColor: '#C7FF2E',
    commentary: 'Post 1',
    likes: 2,
    likedByMe: false,
    savedByMe: false,
    comments: [],
    createdAt: '2026-01-01T10:00:00.000Z',
    planSnapshot: makePlan(),
  };

  const newer: FeedPost = { ...existing, id: 'post-2', commentary: 'Post 2' };
  const merged = mergeRealtimeFeedPost([existing], newer);
  assert.deepEqual(
    merged.map((p) => p.id),
    ['post-2', 'post-1']
  );

  const updated = mergeRealtimeFeedPost(merged, { ...newer, likes: 5 });
  assert.equal(updated.length, 2);
  assert.equal(updated[0].likes, 5);
});

test('mergeRealtimeFeedComment replaces optimistic tmp-cmt-* comment and ignores duplicate real IDs', () => {
  const post: FeedPost = {
    id: 'post-1',
    authorId: 'u-1',
    authorName: 'Camila Rojas',
    authorRole: 'Docente',
    authorInstitution: 'Colegio Demo',
    authorInitials: 'CR',
    authorColor: '#C7FF2E',
    commentary: 'Resumen',
    likes: 0,
    likedByMe: false,
    savedByMe: false,
    comments: [
      {
        id: 'tmp-cmt-99',
        authorId: 'u-2',
        authorName: 'Diego Pérez',
        authorInitials: 'DP',
        authorColor: '#808080',
        text: 'Excelente propuesta!',
        createdAt: '10:01',
      },
    ],
    createdAt: '2026-01-01T10:00:00.000Z',
    planSnapshot: makePlan(),
  };

  const realComment: FeedComment = {
    id: 'cmt-real-55',
    authorId: 'u-2',
    authorName: 'Diego Pérez',
    authorInitials: 'DP',
    authorColor: '#808080',
    text: 'Excelente propuesta!',
    createdAt: '10:01',
  };

  const reconciled = mergeRealtimeFeedComment([post], 'post-1', realComment);
  assert.equal(reconciled[0].comments.length, 1);
  assert.equal(reconciled[0].comments[0].id, 'cmt-real-55');

  const deduped = mergeRealtimeFeedComment(reconciled, 'post-1', realComment);
  assert.equal(deduped[0].comments.length, 1);
});

test('getRemotePresencePeers and formatTypingUsersLabel format presence indicators cleanly', () => {
  const now = '2026-01-01T10:00:00.000Z';
  const members: CollabPresenceMember[] = [
    { userId: 'u-1', name: 'Camila Rojas', initials: 'CR', color: '#C7FF2E', activeField: null, isTyping: true, lastSeenAt: now },
    { userId: 'u-2', name: 'Diego Pérez', initials: 'DP', color: '#808080', activeField: 'desarrollo', isTyping: true, lastSeenAt: now },
    { userId: 'u-3', name: 'Sofía Muñoz', initials: 'SM', color: '#F26666', activeField: null, isTyping: true, lastSeenAt: now },
    { userId: 'u-4', name: 'Mateo Silva', initials: 'MS', color: '#2E2E2E', activeField: null, isTyping: false, lastSeenAt: now },
  ];

  const peers = getRemotePresencePeers(members, 'u-1');
  assert.equal(peers.length, 3);
  assert.equal(formatTypingUsersLabel([]), '');
  assert.equal(formatTypingUsersLabel([peers[0]]), 'Diego está escribiendo...');
  assert.equal(formatTypingUsersLabel([peers[0], peers[1]]), 'Diego y Sofía están escribiendo...');
  assert.equal(
    formatTypingUsersLabel([
      peers[0],
      peers[1],
      { userId: 'u-5', name: 'Ana Díaz', initials: 'AD', color: '#C7FF2E', activeField: null, isTyping: true, lastSeenAt: now },
    ]),
    'Diego y 2 más están escribiendo...'
  );

  // Defensive guard against malformed/non-array presence payloads (prevents Workers HTTP presence crash)
  assert.deepEqual(
    getRemotePresencePeers({ presence: members } as unknown as CollabPresenceMember[], 'u-1'),
    []
  );
  assert.deepEqual(getRemotePresencePeers(null, 'u-1'), []);
});

test('mergeRemoteCollabPlanSnapshot preserves focused and pending/in-flight local fields during HTTP /live sync', async () => {
  const { mergeRemoteCollabPlanSnapshot, COLLAB_PATCHABLE_FIELDS } = await import(
    './realtimeCollabLogic'
  );
  assert.ok(COLLAB_PATCHABLE_FIELDS.includes('trainingSpec'));

  const localPlan = makePlan({
    inicio: 'Escribiendo localmente en inicio...',
    desarrollo: 'Cambio pendiente de PUT',
    cierre: 'Cierre viejo',
  });
  const remotePlan = makePlan({
    inicio: 'Inicio viejo en servidor',
    desarrollo: 'Desarrollo viejo en servidor',
    cierre: 'Cierre actualizado por colega',
    recursos: '20 conos y 10 balones',
  });

  const merged = mergeRemoteCollabPlanSnapshot({
    localPlan,
    remotePlan,
    locallyFocusedField: 'inicio',
    pendingLocalFields: new Set(['desarrollo']),
  });

  assert.equal(merged.inicio, 'Escribiendo localmente en inicio...');
  assert.equal(merged.desarrollo, 'Cambio pendiente de PUT');
  assert.equal(merged.cierre, 'Cierre actualizado por colega');
  assert.equal(merged.recursos, '20 conos y 10 balones');
});

