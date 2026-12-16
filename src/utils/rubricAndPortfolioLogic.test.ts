import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXERCISE_BANK,
  STARTER_LESSON_TEMPLATES,
  buildLessonPlanFromStarterTemplate,
} from '../data/exerciseBank.ts';
import {
  buildEmptyPortfolioDraft,
  evaluatePortfolioReadiness,
  formatPortfolioSummaryForCopy,
} from './rubricAndPortfolioLogic.ts';

test('EXERCISE_BANK exposes 8 free activities and 20 total with DUA tips', () => {
  assert.equal(EXERCISE_BANK.length, 20);
  const freeItems = EXERCISE_BANK.filter((item) => item.freeAccess);
  assert.equal(freeItems.length, 8);
  assert.ok(EXERCISE_BANK.every((item) => item.duaTip.trim().length > 10));
});

test('STARTER_LESSON_TEMPLATES build complete, valid LessonPlan records', () => {
  assert.equal(STARTER_LESSON_TEMPLATES.length, 6);
  const built = buildLessonPlanFromStarterTemplate(
    STARTER_LESSON_TEMPLATES[0],
    '2026-06-01T12:00:00.000Z'
  );
  assert.equal(built.createdAt, '2026-06-01T12:00:00.000Z');
  assert.ok(built.title.length > 5);
  assert.ok(built.inicio.length > 20);
  assert.ok(built.desarrollo.length > 20);
  assert.ok(built.cierre.length > 20);
  assert.equal(
    (built.inicioMinutes ?? 0) + (built.desarrolloMinutes ?? 0) + (built.cierreMinutes ?? 0),
    built.durationMinutes
  );
});

test('evaluatePortfolioReadiness scores MBE checklist accurately and formats copy text', () => {
  const plan = buildLessonPlanFromStarterTemplate(
    STARTER_LESSON_TEMPLATES[0],
    '2026-06-01T12:00:00.000Z'
  );
  const emptyDraft = buildEmptyPortfolioDraft(plan.id);
  const fullTemplateEval = evaluatePortfolioReadiness(plan, emptyDraft.manualChecks);
  assert.equal(fullTemplateEval.totalCount, 5);
  assert.equal(fullTemplateEval.readinessPct, 100);

  const sparsePlan = {
    ...plan,
    oaCodes: [],
    objetivoClase: 'Corto',
    adaptacionesDUA: '',
  };
  const sparseEval = evaluatePortfolioReadiness(sparsePlan, {});
  assert.ok(sparseEval.readinessPct < 100);
  assert.ok(sparseEval.completedCount < sparseEval.totalCount);

  const completeDraft = {
    ...emptyDraft,
    secuenciaClaseNumero: 2 as const,
    contextoGrupo: 'Curso heterogéneo de 32 estudiantes en establecimiento municipal con 3 estudiantes PIE.',
    decisionPedagogica: 'Múltiples formas de representación visual, estaciones con dificultad graduada y roles rotativos.',
    usoErrorFormativo: 'Retroalimentación descriptiva inmediata y demostración entre pares durante el desarrollo.',
    reflexionPostClase: 'Se ajustó el tamaño de las zonas de juego para maximizar el tiempo de compromiso motor efectivo.',
  };

  const summary = formatPortfolioSummaryForCopy(plan, completeDraft);
  assert.ok(summary.includes(plan.title));
  assert.ok(summary.includes('DUA'));
  assert.ok(summary.includes(completeDraft.reflexionPostClase));
});
