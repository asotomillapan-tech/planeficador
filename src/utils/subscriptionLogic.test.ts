import test from 'node:test';
import assert from 'node:assert/strict';
import type { Course } from '../types.ts';
import {
  canAccessTab,
  getPlanCapabilities,
  resolveEffectiveRoleMode,
} from './subscriptionLogic.ts';
import {
  computeCourseEvaluationIndicators,
  computeCrossCourseBenchmarks,
} from './evaluationIndicators.ts';

const SAMPLE_COURSES: Course[] = [
  {
    id: 'c-5a',
    name: '5° Básico A',
    level: '5° Básico',
    context: 'escolar',
    institution: 'Liceo de Prueba',
    schedule: [],
    students: [
      {
        id: 'st-1',
        name: 'Estudiante 1',
        identifier: '1',
        notes: '',
        attendancePct: 98,
        grades: [
          { id: 'g1', title: 'Circuito', score: 6.8, date: '2026-04-01', category: 'Práctica' },
          { id: 'g2', title: 'Participación', score: 6.5, date: '2026-04-02', category: 'Actitudinal' },
        ],
      },
      {
        id: 'st-2',
        name: 'Estudiante 2',
        identifier: '2',
        notes: '',
        attendancePct: 86,
        grades: [
          { id: 'g3', title: 'Circuito', score: 6.0, date: '2026-04-01', category: 'Práctica' },
        ],
      },
    ],
  },
];

test('getPlanCapabilities enforces Free, Plus, and Pro tier boundaries accurately', () => {
  const free = getPlanCapabilities('free');
  assert.equal(free.canUseFeed, true);
  assert.equal(free.canUsePlanner, true);
  assert.equal(free.canUseCoursesAndGrades, false);
  assert.equal(free.canUseCalendar, false);
  assert.equal(free.canUseBasicGemini, false);
  assert.equal(free.canUseRealtimeGemini, false);
  assert.equal(free.canUseCoachMode, false);

  const plus = getPlanCapabilities('plus');
  assert.equal(plus.canUseCoursesAndGrades, true);
  assert.equal(plus.canUseCalendar, true);
  assert.equal(plus.canUseEvaluationIndicators, true);
  assert.equal(plus.canUseBasicGemini, true);
  assert.equal(plus.canUseRealtimeGemini, false);
  assert.equal(plus.canUseCoachMode, false);

  const pro = getPlanCapabilities('pro');
  assert.equal(pro.canUseRealtimeGemini, true);
  assert.equal(pro.canUseCoachMode, true);
  assert.equal(pro.canUseAdvancedIndicators, true);
});

test('canAccessTab blocks paid modules on Free and unlocks them on Plus and Pro', () => {
  assert.equal(canAccessTab('free', 'feed'), true);
  assert.equal(canAccessTab('free', 'planner'), true);
  assert.equal(canAccessTab('free', 'courses'), false);
  assert.equal(canAccessTab('free', 'calendar'), false);
  assert.equal(canAccessTab('free', 'collaborate'), false);

  assert.equal(canAccessTab('plus', 'courses'), true);
  assert.equal(canAccessTab('plus', 'calendar'), true);
  assert.equal(canAccessTab('pro', 'courses'), true);
});

test('resolveEffectiveRoleMode downgrades entrenador when plan is not Pro', () => {
  assert.equal(resolveEffectiveRoleMode('entrenador', 'pro'), 'entrenador');
  assert.equal(resolveEffectiveRoleMode('entrenador', 'plus'), 'docente');
  assert.equal(resolveEffectiveRoleMode('entrenador', 'free'), 'docente');
  assert.equal(resolveEffectiveRoleMode('estudiante', 'free'), 'estudiante');
});

test('computeCourseEvaluationIndicators generates real approval, category, and support indicators', () => {
  const indicators = computeCourseEvaluationIndicators(SAMPLE_COURSES[0]);

  assert.equal(indicators.totalStudents, 2);
  assert.equal(indicators.evaluatedStudents, 2);
  assert.equal(indicators.approvalRatePct, 100);
  assert.ok(indicators.courseAverage !== null && indicators.courseAverage >= 6.0);
  assert.ok(indicators.byCategory.some((c) => c.category === 'Práctica'));
  assert.ok(indicators.byCategory.some((c) => c.category === 'Actitudinal'));
  assert.ok(indicators.attentionList.some((a) => a.studentName === 'Estudiante 2'));

  const benchmarks = computeCrossCourseBenchmarks(SAMPLE_COURSES);
  assert.equal(benchmarks.length, SAMPLE_COURSES.length);
});
