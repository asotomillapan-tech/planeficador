import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlanCapabilities } from './subscriptionLogic.ts';
import {
  applyDailyAttendanceToCourse,
  computeCourtBlocks,
  formatClockMMSS,
} from './courtModeLogic.ts';
import {
  computeFitnessEvolutionSummary,
  computeFitnessGrade,
  FITNESS_TEST_PRESETS,
} from './fitnessBatteryLogic.ts';
import { computeLevelCurriculumCoverage } from './curriculumCoverageLogic.ts';
import { parseStudentRosterText } from './rosterImportExport.ts';
import { CURRICULUM_OAS } from '../data/curriculum.ts';
import type { AnnualUnit, Course, FitnessAssessmentRecord, LessonPlan, Student } from '../types.ts';

function makeSamplePlan(overrides: Partial<LessonPlan> = {}): LessonPlan {
  return {
    id: 'plan-test-1',
    title: 'Sesión de prueba',
    context: 'escolar',
    templateId: 'tpl-default',
    courseId: 'c-1',
    level: '5° Básico',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 1',
    oaCodes: ['EF05 OA 01'],
    oaText: 'Demostrar la aplicación de las habilidades motrices básicas.',
    date: '2026-04-10',
    durationMinutes: 90,
    objetivoClase: 'Ejecutar desplazamientos y lanzamientos.',
    aptitudesHabilidades: 'Coordinación y equilibrio',
    actitudes: 'Trabajo en equipo',
    inicio: 'Calentamiento articular (15 min) y juego de activación.',
    desarrollo: 'Circuito motriz en estaciones (60 min) con balón.',
    cierre: 'Elongación guiada y metacognición (15 min).',
    evaluacion: 'Lista de cotejo',
    instrumentoEvaluacion: 'Rúbrica formativa',
    recursos: 'Conos, balones',
    adaptacionesDUA: 'Señalética visual',
    customFields: [],
    status: 'borrador',
    createdAt: '2026-04-10T10:00:00Z',
    updatedAt: '2026-04-10T10:00:00Z',
    ...overrides,
  };
}

test('Coach & PRO gating vs universal roster import capabilities', () => {
  const free = getPlanCapabilities('free');
  const plus = getPlanCapabilities('plus');
  const coach = getPlanCapabilities('coach');
  const pro = getPlanCapabilities('pro');

  // Court mode & Fitness battery unlocked on Coach and PRO
  assert.equal(free.canUseLiveCourtMode, false);
  assert.equal(plus.canUseLiveCourtMode, false);
  assert.equal(coach.canUseLiveCourtMode, true);
  assert.equal(pro.canUseLiveCourtMode, true);

  assert.equal(free.canUseFitnessBattery, false);
  assert.equal(plus.canUseFitnessBattery, false);
  assert.equal(coach.canUseFitnessBattery, true);
  assert.equal(pro.canUseFitnessBattery, true);

  // Coverage map remains strictly PRO only
  assert.equal(free.canUseCoverageMap, false);
  assert.equal(plus.canUseCoverageMap, false);
  assert.equal(coach.canUseCoverageMap, false);
  assert.equal(pro.canUseCoverageMap, true);

  // Roster import & PDF reports enabled across all 4 tiers
  assert.equal(free.canImportRosterAndReports, true);
  assert.equal(plus.canImportRosterAndReports, true);
  assert.equal(coach.canImportRosterAndReports, true);
  assert.equal(pro.canImportRosterAndReports, true);
});

test('Court mode splits timed blocks and formats MM:SS clock', () => {
  const plan = makeSamplePlan();
  const blocks = computeCourtBlocks(plan);
  assert.equal(blocks.length, 3);
  assert.equal(blocks[0].key, 'inicio');
  assert.equal(blocks[0].minutes, 15);
  assert.equal(blocks[1].key, 'desarrollo');
  assert.equal(blocks[1].minutes, 60);
  assert.equal(blocks[2].key, 'cierre');
  assert.equal(blocks[2].minutes, 15);

  // Fallback proportions when text has no explicit minutes
  const fallbackBlocks = computeCourtBlocks(
    makeSamplePlan({ durationMinutes: 60, inicio: 'Saludo', desarrollo: 'Juego', cierre: 'Calma' })
  );
  assert.equal(
    fallbackBlocks[0].minutes + fallbackBlocks[1].minutes + fallbackBlocks[2].minutes,
    60
  );

  assert.equal(formatClockMMSS(0), '00:00');
  assert.equal(formatClockMMSS(65), '01:05');
  assert.equal(formatClockMMSS(900), '15:00');
});

test('Court mode attendance updates daily sessions and recalculates student attendancePct', () => {
  const course: Course = {
    id: 'c-1',
    name: '5°A',
    level: '5° Básico',
    context: 'escolar',
    institution: 'Escuela Prueba',
    schedule: [],
    students: [
      { id: 's-1', name: 'Ana Rojas', identifier: '1', notes: '', grades: [], attendancePct: 100 },
      { id: 's-2', name: 'Luis Pérez', identifier: '2', notes: '', grades: [], attendancePct: 100 },
    ],
  };

  const afterDay1 = applyDailyAttendanceToCourse(course, '2026-04-10', ['s-1']);
  assert.equal(afterDay1.students.find((s) => s.id === 's-1')?.attendancePct, 100);
  assert.equal(afterDay1.students.find((s) => s.id === 's-2')?.attendancePct, 0);

  const afterDay2 = applyDailyAttendanceToCourse(afterDay1, '2026-04-12', ['s-1', 's-2']);
  assert.equal(afterDay2.students.find((s) => s.id === 's-1')?.attendancePct, 100);
  assert.equal(afterDay2.students.find((s) => s.id === 's-2')?.attendancePct, 50);
  assert.deepEqual(afterDay2.attendanceSessions?.['2026-04-12'], ['s-1', 's-2']);
});

test('Fitness battery computes 1.0–7.0 grades for higher-is-better and lower-is-better tests', () => {
  assert.equal(FITNESS_TEST_PRESETS.length, 6);

  // Course Navette: min=1 (1.0), pass=5 (4.0), max=10 (7.0)
  assert.equal(computeFitnessGrade('course_navette', 1), 1.0);
  assert.equal(computeFitnessGrade('course_navette', 5), 4.0);
  assert.equal(computeFitnessGrade('course_navette', 10), 7.0);
  assert.equal(computeFitnessGrade('course_navette', 12), 7.0);
  assert.equal(computeFitnessGrade('course_navette', 7.5), 5.5);

  // Velocidad 50m (lower is better): min=11.5 (1.0), pass=8.8 (4.0), max=6.8 (7.0)
  assert.equal(computeFitnessGrade('velocidad_50m', 11.5), 1.0);
  assert.equal(computeFitnessGrade('velocidad_50m', 8.8), 4.0);
  assert.equal(computeFitnessGrade('velocidad_50m', 6.8), 7.0);
  assert.equal(computeFitnessGrade('velocidad_50m', 7.8), 5.5);
});

test('Fitness battery tracks diagnostic vs final evolution accurately', () => {
  const students: Student[] = [
    { id: 's-1', name: 'Ana', identifier: '1', notes: '', grades: [], attendancePct: 100 },
    { id: 's-2', name: 'Luis', identifier: '2', notes: '', grades: [], attendancePct: 100 },
  ];
  const records: FitnessAssessmentRecord[] = [
    {
      id: 'r1',
      studentId: 's-1',
      testId: 'velocidad_50m',
      phase: 'diagnostica',
      date: '2026-03-15',
      value: 9.2,
      grade: computeFitnessGrade('velocidad_50m', 9.2),
    },
    {
      id: 'r2',
      studentId: 's-1',
      testId: 'velocidad_50m',
      phase: 'final',
      date: '2026-11-10',
      value: 8.1,
      grade: computeFitnessGrade('velocidad_50m', 8.1),
    },
    {
      id: 'r3',
      studentId: 's-2',
      testId: 'velocidad_50m',
      phase: 'diagnostica',
      date: '2026-03-15',
      value: 8.5,
      grade: computeFitnessGrade('velocidad_50m', 8.5),
    },
    {
      id: 'r4',
      studentId: 's-2',
      testId: 'velocidad_50m',
      phase: 'final',
      date: '2026-11-10',
      value: 8.9,
      grade: computeFitnessGrade('velocidad_50m', 8.9),
    },
  ];

  const summary = computeFitnessEvolutionSummary(students, records, 'velocidad_50m');
  assert.equal(summary.comparedCount, 2);
  assert.equal(summary.improvedCount, 1); // Only Ana lowered her 50m sprint time
  assert.equal(summary.rows[0].improved, true);
  assert.equal(summary.rows[1].improved, false);
});

test('Curriculum coverage map crosses plans and annual units against MINEDUC OAs', () => {
  const levelOAs = CURRICULUM_OAS.filter((oa) => oa.level === '5° Básico');
  assert.ok(levelOAs.length >= 2, 'Expected official 5° Básico OAs in curriculum');

  const firstOA = levelOAs[0];
  const secondOA = levelOAs[1];

  const plans: LessonPlan[] = [
    makeSamplePlan({ id: 'p-1', level: '5° Básico', oaCodes: [firstOA.code] }),
  ];
  const units: AnnualUnit[] = [
    {
      id: 'u-1',
      year: 2026,
      semester: 1,
      title: 'Unidad Anual',
      level: '5° Básico',
      subject: 'Educación Física y Salud',
      courseId: 'c-1',
      startMonth: 3,
      endMonth: 5,
      plannedSessions: 12,
      oaCodes: [secondOA.code],
      linkedPlanIds: [],
      objectivesSummary: 'Unidad de prueba',
      assessmentStrategy: 'Rúbrica',
      color: '#9884F4',
      updatedAt: '2026-04-01T10:00:00Z',
    },
  ];

  const report = computeLevelCurriculumCoverage({
    level: '5° Básico',
    allOAs: CURRICULUM_OAS,
    plans,
    units,
  });

  assert.equal(report.totalOAs, levelOAs.length);
  assert.equal(report.coveredCount, 2);
  assert.equal(report.pendingCount, levelOAs.length - 2);
  assert.equal(report.coveragePct, Math.round((2 / levelOAs.length) * 100));
  assert.ok(report.byEje.length > 0);
});

test('Roster importer parses CSV, semicolon, and TSV with header detection and duplicate skip', () => {
  const csv = [
    'Nombre completo;RUT;Observaciones;Asistencia',
    'Camila Soto;21.345.678-9;Asma leve;95%',
    'Diego Muñoz;21.987.654-3;;88',
    'Camila Soto;21.345.678-9;Duplicada;100',
  ].join('\n');

  const existing: Student[] = [
    {
      id: 'ex-1',
      name: 'Sofía Herrera',
      identifier: '20.111.222-3',
      notes: '',
      grades: [],
      attendancePct: 100,
    },
  ];

  const parsed = parseStudentRosterText(csv, existing);
  assert.equal(parsed.students.length, 2);
  assert.equal(parsed.skippedDuplicates, 1);
  assert.equal(parsed.students[0].name, 'Camila Soto');
  assert.equal(parsed.students[0].identifier, '21.345.678-9');
  assert.equal(parsed.students[0].notes, 'Asma leve');
  assert.equal(parsed.students[0].attendancePct, 95);
  assert.equal(parsed.students[1].attendancePct, 88);

  // Tab-separated copy-paste without headers
  const tsv = 'Sofía Herrera\t20.111.222-3\tYa existe\nMateo Silva\t22.000.111-K\tZurdo';
  const parsedTsv = parseStudentRosterText(tsv, existing);
  assert.equal(parsedTsv.students.length, 1);
  assert.equal(parsedTsv.skippedDuplicates, 1);
  assert.equal(parsedTsv.students[0].name, 'Mateo Silva');
});
