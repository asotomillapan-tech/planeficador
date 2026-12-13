import test from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM_OAS } from '../data/curriculum';
import { createInitialSeedState } from '../data/seedData';
import type { Course, LessonPlan } from '../types';
import {
  calculateCourseAverage,
  calculateOACoverage,
  calculateStudentAverage,
  evaluatePlanChecklist,
  filterLessonPlans,
  filterOAs,
  getUpcomingExamReminders,
} from './curriculumLogic';

const SAMPLE_COURSES: Course[] = [
  {
    id: 'course-5a',
    name: '5° Básico A',
    level: '5° Básico',
    context: 'escolar',
    institution: 'Liceo de Prueba',
    schedule: [],
    students: [],
  },
];

const SAMPLE_PLANS: LessonPlan[] = [
  {
    id: 'plan-1',
    title: 'Habilidades motrices',
    context: 'escolar',
    templateId: 'tpl-escolar-mineduc',
    courseId: 'course-5a',
    level: '5° Básico',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 1',
    oaCodes: ['EF05 OA 01'],
    oaText: 'Demostrar la aplicación de las habilidades motrices básicas.',
    date: '2026-04-10',
    durationMinutes: 90,
    objetivoClase: 'Aplicar desplazamientos y coordinación motriz en circuito colaborativo.',
    aptitudesHabilidades: 'Coordinación y control corporal',
    actitudes: 'Respeto, autocuidado y colaboración activa en equipo',
    inicio: 'Calentamiento progresivo con movilidad articular y juegos de activación motriz de 15 minutos.',
    desarrollo: 'Circuito de coordinación en cuatro estaciones con progresión de dificultad y retroalimentación formativa.',
    cierre: 'Vuelta a la calma con elongación guiada, respiración consciente y metacognición grupal.',
    evaluacion: 'Lista de cotejo formativa con indicadores observables de ejecución motriz y respeto.',
    instrumentoEvaluacion: 'Lista de cotejo',
    recursos: 'Conos y balones',
    adaptacionesDUA: 'Apoyo visual',
    customFields: [],
    status: 'lista',
    createdAt: '2026-04-01',
    updatedAt: '2026-04-01',
  },
  {
    id: 'plan-2',
    title: 'Sesión libre de entrenamiento',
    context: 'academia',
    templateId: 'tpl-academia-deportiva',
    courseId: '',
    level: 'Academia / Entrenamiento Deportivo',
    subject: 'Entrenamiento Deportivo',
    unidad: 'Microciclo 1',
    oaCodes: ['AC-01'],
    oaText: 'Desarrollo de resistencia aeróbica.',
    date: '',
    durationMinutes: 60,
    objetivoClase: 'Mejorar ritmo continuo.',
    aptitudesHabilidades: 'Resistencia',
    actitudes: 'Constancia',
    inicio: 'Movilidad articular.',
    desarrollo: 'Bloques aeróbicos.',
    cierre: 'Elongación.',
    evaluacion: 'RPE',
    instrumentoEvaluacion: 'Escala RPE',
    recursos: 'Cronómetro',
    adaptacionesDUA: 'Ajuste de ritmo',
    customFields: [],
    status: 'borrador',
    createdAt: '2026-04-02',
    updatedAt: '2026-04-02',
  },
];

test('createInitialSeedState starts completely free of fictional demo data', () => {
  const clean = createInitialSeedState();
  assert.equal(clean.plans.length, 0);
  assert.equal(clean.courses.length, 0);
  assert.equal(clean.events.length, 0);
  assert.equal(clean.friends.length, 0);
  assert.equal(clean.feedPosts.length, 0);
  assert.equal(clean.collabRooms.length, 0);
  assert.ok(clean.templates.length >= 3);
});

test('filterOAs finds objectives across Sala Cuna to IV Medio using accent-insensitive keywords', () => {
  const results = filterOAs(CURRICULUM_OAS, {
    level: '5° Básico',
    query: 'motrices',
  });
  assert.ok(results.length >= 1);
  assert.equal(results[0].code, 'EF05 OA 01');

  const fisiologiaResults = filterOAs(CURRICULUM_OAS, {
    query: 'fisiologia',
  });
  assert.equal(fisiologiaResults.length, 1);
  assert.equal(fisiologiaResults[0].level, 'IV° Medio');

  const salaCunaResults = filterOAs(CURRICULUM_OAS, {
    level: 'Sala Cuna',
  });
  assert.ok(salaCunaResults.length >= 2);
});

test('calculateStudentAverage and calculateCourseAverage enforce Chilean 1.0 to 7.0 scale', () => {
  const avg = calculateStudentAverage([
    { id: '1', title: 'Test 1', score: 6.5, date: '2026-04-01', category: 'Práctica' },
    { id: '2', title: 'Test 2', score: 5.5, date: '2026-04-05', category: 'Teórica' },
  ]);
  assert.equal(avg, 6.0);
  assert.equal(calculateStudentAverage([]), null);

  const courseAvg = calculateCourseAverage([
    {
      id: 's1',
      name: 'Estudiante A',
      identifier: '1',
      notes: '',
      attendancePct: 100,
      grades: [{ id: 'g1', title: 'T1', score: 7.0, date: '2026-04-01', category: 'Práctica' }],
    },
    {
      id: 's2',
      name: 'Estudiante B',
      identifier: '2',
      notes: '',
      attendancePct: 90,
      grades: [{ id: 'g2', title: 'T1', score: 5.0, date: '2026-04-01', category: 'Práctica' }],
    },
  ]);
  assert.equal(courseAvg, 6.0);
});

test('filterLessonPlans distinguishes dated and undated plans for non-classroom coaches', () => {
  const undated = filterLessonPlans(SAMPLE_PLANS, { dateFilter: 'sin_fecha' });
  const dated = filterLessonPlans(SAMPLE_PLANS, { dateFilter: 'con_fecha' });

  assert.equal(undated.length, 1);
  assert.equal(undated[0].context, 'academia');
  assert.equal(dated.length, 1);
});

test('calculateOACoverage computes accurate per-course coverage percentage', () => {
  const metrics = calculateOACoverage(SAMPLE_PLANS, SAMPLE_COURSES, CURRICULUM_OAS);
  const fifthGrade = metrics.find((m) => m.courseId === 'course-5a');
  assert.ok(fifthGrade);
  assert.ok(fifthGrade.coveredOACodes.includes('EF05 OA 01'));
  assert.ok(fifthGrade.coveragePct > 0 && fifthGrade.coveragePct <= 100);
});

test('getUpcomingExamReminders surfaces exams within reminder window in chronological order', () => {
  const reminders = getUpcomingExamReminders(
    [
      {
        id: 'e-far',
        title: 'Examen lejano',
        date: '2026-05-30',
        startTime: '10:00',
        endTime: '11:00',
        type: 'examen',
        notes: '',
        reminderDaysBefore: 3,
      },
      {
        id: 'e-soon',
        title: 'Examen mañana',
        date: '2026-04-11',
        startTime: '09:00',
        endTime: '10:00',
        type: 'examen',
        notes: '',
        reminderDaysBefore: 3,
      },
      {
        id: 'e-mid',
        title: 'Examen en 4 días',
        date: '2026-04-14',
        startTime: '08:30',
        endTime: '09:30',
        type: 'examen',
        notes: '',
        reminderDaysBefore: 5,
      },
    ],
    '2026-04-10',
    14
  );

  assert.equal(reminders.length, 2);
  assert.equal(reminders[0].event.id, 'e-soon');
  assert.equal(reminders[0].daysUntil, 1);
  assert.equal(reminders[0].isUrgent, true);
  assert.equal(reminders[1].event.id, 'e-mid');
});

test('evaluatePlanChecklist accurately tracks Modo Estudiante plan completeness', () => {
  const completeCheck = evaluatePlanChecklist(SAMPLE_PLANS[0]);
  assert.equal(completeCheck.completedCount, completeCheck.totalCount);

  const emptyCheck = evaluatePlanChecklist({
    ...SAMPLE_PLANS[0],
    title: '',
    unidad: '',
    oaCodes: [],
    oaText: '',
    objetivoClase: '',
    inicio: '',
    desarrollo: '',
    cierre: '',
    evaluacion: '',
  });
  assert.equal(emptyCheck.completedCount, 0);
});

test('getUnitsForLevel restricts units strictly to the selected level and includes matching annual units', async () => {
  const { getUnitsForLevel, getSubjectsForLevel, getEjesForLevel, reconcilePlanForLevelChange } =
    await import('./curriculumLogic');

  const fifthUnits = getUnitsForLevel('5° Básico', CURRICULUM_OAS, [
    {
      id: 'u-5',
      year: 2026,
      semester: 1,
      title: 'Unidad Especial 5°: Atletismo Escolar',
      level: '5° Básico',
      subject: 'Educación Física y Salud',
      courseId: '',
      startMonth: 3,
      endMonth: 5,
      plannedSessions: 8,
      oaCodes: ['EF05 OA 01'],
      linkedPlanIds: [],
      objectivesSummary: '',
      assessmentStrategy: '',
      color: '#E8EE63',
      updatedAt: '2026-04-01',
    },
    {
      id: 'u-1m',
      year: 2026,
      semester: 1,
      title: 'Unidad Especial I° Medio: Vóleibol Táctico',
      level: 'I° Medio',
      subject: 'Educación Física y Salud',
      courseId: '',
      startMonth: 3,
      endMonth: 5,
      plannedSessions: 8,
      oaCodes: ['EF1M OA 01'],
      linkedPlanIds: [],
      objectivesSummary: '',
      assessmentStrategy: '',
      color: '#7CD4FA',
      updatedAt: '2026-04-01',
    },
  ]);

  assert.ok(fifthUnits.includes('Unidad 1: Habilidades Motrices Específicas y Juegos'));
  assert.ok(fifthUnits.includes('Unidad 2: Condición Física y Salud'));
  assert.ok(fifthUnits.includes('Unidad Especial 5°: Atletismo Escolar'));
  // Must NEVER include units from other levels
  assert.equal(
    fifthUnits.some((u) => u.includes('I° Medio') || u.includes('Sistemas Energéticos') || u.includes('Respuestas Corporales')),
    false
  );

  // Subjects strictly filtered by level
  assert.deepEqual(getSubjectsForLevel('5° Básico', CURRICULUM_OAS), ['Educación Física y Salud']);
  assert.deepEqual(getSubjectsForLevel('Sala Cuna', CURRICULUM_OAS), ['Corporalidad y Movimiento']);
  assert.ok(getSubjectsForLevel('IV° Medio', CURRICULUM_OAS).includes('Ciencias del Ejercicio Físico y Deportivo'));

  // Ejes strictly filtered by level
  const fifthEjes = getEjesForLevel('5° Básico', CURRICULUM_OAS);
  assert.ok(fifthEjes.includes('Habilidades Motrices'));
  assert.equal(fifthEjes.includes('Fisiología y Biomecánica del Ejercicio'), false);

  // Switching level from 5° Básico to 1° Básico clears incompatible OAs, course, and updates unit
  const switched = reconcilePlanForLevelChange(
    SAMPLE_PLANS[0],
    '1° Básico',
    CURRICULUM_OAS,
    [],
    SAMPLE_COURSES
  );
  assert.equal(switched.level, '1° Básico');
  assert.equal(switched.oaCodes.length, 0);
  assert.equal(switched.courseId, '');
  assert.equal(switched.unidad, 'Unidad 1: Habilidades Motrices Básicas');
});
