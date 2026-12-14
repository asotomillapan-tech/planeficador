import assert from 'node:assert/strict';
import test from 'node:test';
import type { CollabRoom, LessonPlan } from '../types';
import { buildUnifiedLibraryEntries } from './libraryLogic';

const basePlan: LessonPlan = {
  id: 'plan_1',
  templateId: 'tpl_mineduc',
  title: 'Circuito motriz básico',
  level: '5° Básico',
  subject: 'Educación Física y Salud',
  context: 'escolar',
  courseId: 'c1',
  unidad: 'Unidad 1: Habilidades motrices',
  date: '2026-04-10',
  durationMinutes: 90,
  oaCodes: ['EF05 OA 01'],
  oaText: 'Demostrar la aplicación de habilidades motrices básicas.',
  objetivoClase: 'Demostrar habilidades motrices de locomoción y manipulación.',
  aptitudesHabilidades: 'Coordinación y control corporal',
  actitudes: 'Participación activa y respeto',
  inicio: 'Calentamiento 15 min',
  desarrollo: 'Estaciones motrices 60 min',
  cierre: 'Elongación y reflexión 15 min',
  evaluacion: 'Lista de cotejo',
  instrumentoEvaluacion: 'Lista de cotejo',
  recursos: 'Conos y balones',
  adaptacionesDUA: 'Apoyo visual y variantes de distancia',
  customFields: [],
  status: 'lista',
  createdAt: '2026-04-01T10:00:00.000Z',
  updatedAt: '2026-04-05T10:00:00.000Z',
};

const sampleRoom: CollabRoom = {
  id: 'room_1',
  ownerId: 'usr_owner',
  title: 'Sala Vóleibol 6° Básico',
  collaboratorIds: ['usr_colleague'],
  plan: {
    ...basePlan,
    id: 'plan_collab_1',
    title: 'Fundamentos de golpe bajo en vóleibol',
    level: '6° Básico',
    courseId: '',
    unidad: 'Unidad 2: Deportes colectivos',
    date: '2026-04-15',
    oaCodes: ['EF06 OA 01'],
    updatedAt: '2026-04-12T10:00:00.000Z',
  },
  messages: [],
  lastActivity: 'Hace 5 min',
  updatedAt: '2026-04-12T10:00:00.000Z',
};

const defaultFilters = {
  source: 'todas' as const,
  query: '',
  courseId: 'todos',
  level: 'todos' as const,
  unidad: '',
  oaCode: '',
  dateFilter: 'todas' as const,
};

test('buildUnifiedLibraryEntries merges personal plans and collaborative rooms sorted by recency', () => {
  const entries = buildUnifiedLibraryEntries({
    plans: [basePlan],
    collabRooms: [sampleRoom],
    currentUserId: 'usr_owner',
    filters: defaultFilters,
  });

  assert.equal(entries.length, 2);
  assert.equal(entries[0].kind, 'collaborative');
  assert.equal(entries[0].roomId, 'room_1');
  assert.equal(entries[0].collaboratorsCount, 2);
  assert.equal(entries[0].isOwner, true);
  assert.equal(entries[1].kind, 'personal');
  assert.equal(entries[1].plan.id, 'plan_1');
});

test('buildUnifiedLibraryEntries filters accurately by source, level, and collaborative room title query', () => {
  const onlyCollab = buildUnifiedLibraryEntries({
    plans: [basePlan],
    collabRooms: [sampleRoom],
    filters: { ...defaultFilters, source: 'colaborativas' },
  });
  assert.equal(onlyCollab.length, 1);
  assert.equal(onlyCollab[0].kind, 'collaborative');

  const onlyPersonal = buildUnifiedLibraryEntries({
    plans: [basePlan],
    collabRooms: [sampleRoom],
    filters: { ...defaultFilters, source: 'personales' },
  });
  assert.equal(onlyPersonal.length, 1);
  assert.equal(onlyPersonal[0].kind, 'personal');

  const byRoomTitle = buildUnifiedLibraryEntries({
    plans: [basePlan],
    collabRooms: [sampleRoom],
    filters: { ...defaultFilters, query: 'Sala Vóleibol' },
  });
  assert.equal(byRoomTitle.length, 1);
  assert.equal(byRoomTitle[0].roomId, 'room_1');

  const byLevel = buildUnifiedLibraryEntries({
    plans: [basePlan],
    collabRooms: [sampleRoom],
    filters: { ...defaultFilters, level: '6° Básico' },
  });
  assert.equal(byLevel.length, 1);
  assert.equal(byLevel[0].kind, 'collaborative');
});
