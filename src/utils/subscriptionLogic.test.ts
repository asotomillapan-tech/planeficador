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

test('getPlanCapabilities enforces Free, Plus, Coach, and Pro tier boundaries accurately', () => {
  const free = getPlanCapabilities('free');
  assert.equal(free.canUseFeed, true);
  assert.equal(free.canUsePlanner, true);
  assert.equal(free.canUseCoursesAndGrades, false);
  assert.equal(free.canUseCalendar, false);
  assert.equal(free.canUseBasicGemini, false);
  assert.equal(free.canUseRealtimeGemini, false);
  assert.equal(free.canUseCoachMode, false);
  assert.equal(free.canUseFullExerciseBank, false);
  assert.equal(free.canUseRubricGenerator, false);
  assert.equal(free.canUsePortfolioStudio, false);
  assert.equal(free.canUseClientBillingAndHealth, false);
  assert.equal(free.canUseClientPortal, false);
  assert.equal(free.maxClientPortals, 0);

  const plus = getPlanCapabilities('plus');
  assert.equal(plus.canUseCoursesAndGrades, true);
  assert.equal(plus.canUseCalendar, true);
  assert.equal(plus.canUseEvaluationIndicators, true);
  assert.equal(plus.canUseBasicGemini, true);
  assert.equal(plus.canUseRealtimeGemini, false);
  assert.equal(plus.canUseCoachMode, false);
  assert.equal(plus.canUseFullExerciseBank, true);
  assert.equal(plus.canUseRubricGenerator, true);
  assert.equal(plus.canUsePortfolioStudio, true);
  assert.equal(plus.canUseClientBillingAndHealth, false);
  assert.equal(plus.canUseClientPortal, false);

  const coach = getPlanCapabilities('coach');
  assert.equal(coach.canUseCoachMode, true);
  assert.equal(coach.canUseLiveCourtMode, true);
  assert.equal(coach.canUseFitnessBattery, true);
  assert.equal(coach.canUseCoursesAndGrades, true);
  assert.equal(coach.canUseCalendar, true);
  assert.equal(coach.canUseBasicGemini, false);
  assert.equal(coach.canUseRealtimeGemini, false);
  assert.equal(coach.canUseCollaborate, false);
  assert.equal(coach.canUseCoverageMap, false);
  assert.equal(coach.canUseFullExerciseBank, true);
  assert.equal(coach.canUseClientBillingAndHealth, true);
  assert.equal(coach.canUseClientPortal, true);
  assert.equal(coach.maxClientPortals, 30);
  assert.equal(coach.canUseMesocycleOverloadAlerts, false);

  const pro = getPlanCapabilities('pro');
  assert.equal(pro.canUseRealtimeGemini, true);
  assert.equal(pro.canUseCoachMode, true);
  assert.equal(pro.canUseAdvancedIndicators, true);
  assert.equal(pro.canUseCoverageMap, true);
  assert.equal(pro.canUseFullExerciseBank, true);
  assert.equal(pro.canUseRubricGenerator, true);
  assert.equal(pro.canUsePortfolioStudio, true);
  assert.equal(pro.canUseClientBillingAndHealth, true);
  assert.equal(pro.canUseClientPortal, true);
  assert.ok(pro.maxClientPortals >= 999);
  assert.equal(pro.canUseMesocycleOverloadAlerts, true);
});

test('canAccessTab enforces Free, Plus, Coach, and Pro module gating', () => {
  assert.equal(canAccessTab('free', 'feed'), true);
  assert.equal(canAccessTab('free', 'planner'), true);
  assert.equal(canAccessTab('free', 'courses'), false);
  assert.equal(canAccessTab('free', 'calendar'), false);
  assert.equal(canAccessTab('free', 'collaborate'), false);

  assert.equal(canAccessTab('plus', 'courses'), true);
  assert.equal(canAccessTab('plus', 'calendar'), true);
  assert.equal(canAccessTab('plus', 'collaborate'), true);

  assert.equal(canAccessTab('coach', 'courses'), true);
  assert.equal(canAccessTab('coach', 'calendar'), true);
  assert.equal(canAccessTab('coach', 'collaborate'), false);

  assert.equal(canAccessTab('pro', 'courses'), true);
  assert.equal(canAccessTab('pro', 'collaborate'), true);
});

test('resolveEffectiveRoleMode allows entrenador on Coach and Pro and downgrades on Free/Plus', () => {
  assert.equal(resolveEffectiveRoleMode('entrenador', 'pro'), 'entrenador');
  assert.equal(resolveEffectiveRoleMode('entrenador', 'coach'), 'entrenador');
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
