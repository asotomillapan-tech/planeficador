import test from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM_OAS } from '../data/curriculum';
import type { LessonPlan } from '../types';
import {
  analyzeObjectiveStructure,
  analyzePlanLocally,
  applyLocalSuggestionToPlan,
  buildGroupContextProfile,
  generateLocalAutocomplete,
  parseMinutesFromText,
} from './localPedagogicalEngine';
import { computeCourtBlocks } from './courtModeLogic';
import { buildHorizontalPlanPdfModel, formatActivitiesColumn } from './planPdfLayout';

function buildBasePlan(overrides: Partial<LessonPlan> = {}): LessonPlan {
  return {
    id: 'plan-local-1',
    title: 'Juegos predeportivos de pase y recepción',
    context: 'escolar',
    templateId: 'tpl-escolar-mineduc',
    courseId: '',
    level: '5° Básico',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 1: Habilidades Motrices Específicas y Juegos',
    oaCodes: ['EF05 OA 01'],
    oaText: 'Demostrar la aplicación de las habilidades motrices básicas adquiridas.',
    date: '2026-05-10',
    durationMinutes: 90,
    objetivoClase: '',
    aptitudesHabilidades: '',
    actitudes: '',
    inicio: '',
    desarrollo: '',
    cierre: '',
    evaluacion: '',
    instrumentoEvaluacion: 'Lista de cotejo formativa',
    recursos: '',
    adaptacionesDUA: '',
    customFields: [],
    status: 'borrador',
    createdAt: '2026-05-01',
    updatedAt: '2026-05-01',
    ...overrides,
  };
}

const FIFTH_GRADE_OAS = CURRICULUM_OAS.filter((oa) => oa.level === '5° Básico');

test('parseMinutesFromText accurately extracts single, multiple, and range durations', () => {
  assert.equal(parseMinutesFromText('Calentamiento de 15 min y movilidad'), 15);
  assert.equal(parseMinutesFromText("Estación 1 (20') + Estación 2 (25 minutos) + Juego (15 min)"), 60);
  assert.equal(parseMinutesFromText('Cierre de 10 a 15 min con elongación'), 13);
  assert.equal(parseMinutesFromText('Actividad sin tiempos explícitos'), null);
});

test('analyzePlanLocally evaluates all 5 axes and produces actionable 1-click fixes on incomplete draft', () => {
  const draft = buildBasePlan({
    objetivoClase: 'Hacer deportes',
    inicio: 'Correr un poco',
    desarrollo: 'Jugar fútbol toda la clase sin pausas.',
    cierre: 'Ir a camarines',
    evaluacion: '',
    adaptacionesDUA: '',
  });

  const analysis = analyzePlanLocally(draft, FIFTH_GRADE_OAS, 'docente');
  assert.equal(analysis.categories.length, 5);
  assert.deepEqual(
    analysis.categories.map((c) => c.category),
    ['tiempos', 'dua', 'seguridad', 'evaluacion', 'bases']
  );
  assert.ok(analysis.overallScore < 65);
  assert.ok(analysis.suggestions.some((s) => s.category === 'dua'));
  assert.ok(analysis.suggestions.some((s) => s.category === 'seguridad'));
  assert.ok(analysis.suggestions.some((s) => s.category === 'evaluacion'));
  assert.ok(analysis.suggestions.some((s) => s.category === 'tiempos'));
});

test('applyLocalSuggestionToPlan improves the draft and raises overall local score', () => {
  let plan = buildBasePlan({
    objetivoClase: 'Hacer pases',
    inicio: 'Saludo rápido (10 min).',
    desarrollo: 'Circuito de pases en parejas (30 min).',
    cierre: 'Conversación final (10 min).',
    evaluacion: '',
    adaptacionesDUA: '',
  });

  const before = analyzePlanLocally(plan, FIFTH_GRADE_OAS, 'docente');
  for (const sug of before.suggestions) {
    plan = applyLocalSuggestionToPlan(plan, sug);
  }
  const after = analyzePlanLocally(plan, FIFTH_GRADE_OAS, 'docente');
  assert.ok(
    after.overallScore > before.overallScore,
    `Expected score to increase from ${before.overallScore} to > ${before.overallScore}, got ${after.overallScore}`
  );
  assert.ok(plan.adaptacionesDUA.includes('DUA'));
  assert.ok(plan.evaluacion.length > 20);
});

test('analyzePlanLocally rewards a complete, well-timed, safe, DUA-inclusive MINEDUC plan', () => {
  const strongPlan = buildBasePlan({
    objetivoClase:
      'Aplicar pases, lanzamientos y desplazamientos en juegos predeportivos colectivos de 5° Básico respetando normas de seguridad.',
    aptitudesHabilidades: 'Locomoción, manipulación, coordinación y control corporal.',
    actitudes: 'Promover la participación equitativa, respeto y autocuidado en equipo.',
    inicio:
      '(15 min) Saludo, socialización del objetivo, movilidad articular guiada y juego de activación sin eliminación.',
    desarrollo:
      '(60 min) Progresión de 4 estaciones de pases y lanzamientos en zona demarcada con conos, juego modificado 4 vs 4 y pausas de hidratación.',
    cierre:
      '(15 min) Vuelta a la calma con respiración consciente, elongación guiada, hidratación y preguntas de metacognición.',
    evaluacion:
      'Lista de cotejo formativa: aplica pases, lanzamientos y desplazamientos en juegos predeportivos colectivos con control corporal.',
    adaptacionesDUA:
      'DUA: apoyos visuales y modelamiento previo, balones livianos alternativos, distancias graduables y estaciones cooperativas sin eliminación.',
  });

  const analysis = analyzePlanLocally(strongPlan, FIFTH_GRADE_OAS, 'docente');
  assert.equal(analysis.coherenceLevel, 'alta');
  assert.ok(analysis.overallScore >= 90, `Expected >= 90, got ${analysis.overallScore}`);
  assert.equal(analysis.detectedMinutes.totalDetected, 90);
});

test('generateLocalAutocomplete provides instant contextual continuations', () => {
  const plan = buildBasePlan();

  const inicioGhost = generateLocalAutocomplete({
    fieldName: 'inicio',
    currentText: 'Calentamiento con',
    plan,
    levelOAs: FIFTH_GRADE_OAS,
    roleMode: 'docente',
  });
  assert.ok(inicioGhost.includes('movilidad articular'));
  assert.equal(inicioGhost.startsWith(' '), true);
  assert.equal(`Calentamiento con${inicioGhost}`.includes('con con'), false);

  const evalGhost = generateLocalAutocomplete({
    fieldName: 'evaluacion',
    currentText: 'Se evaluará mediante',
    plan,
    levelOAs: FIFTH_GRADE_OAS,
    roleMode: 'docente',
  });
  assert.ok(evalGhost.toLowerCase().includes('lista de cotejo'));

  const shortGhost = generateLocalAutocomplete({
    fieldName: 'inicio',
    currentText: 'Hola',
    plan,
    levelOAs: FIFTH_GRADE_OAS,
    roleMode: 'docente',
  });
  assert.equal(shortGhost, '');
});

test('analyzeObjectiveStructure enforces Evaluación Docente 4 pillars and rejects activity-only verbs', () => {
  const weakPlan = buildBasePlan({
    objetivoClase: 'Jugar fútbol en el patio',
    aptitudesHabilidades: 'Locomoción, pase y recepción en carrera',
  });
  const selectedOAs = FIFTH_GRADE_OAS.filter((oa) => weakPlan.oaCodes.includes(oa.code));
  const group36 = buildGroupContextProfile(weakPlan, 'docente', 36);
  const weakRes = analyzeObjectiveStructure(weakPlan, selectedOAs, FIFTH_GRADE_OAS, 'docente', group36);
  assert.equal(weakRes.hasActivityOnlyVerb, true);
  assert.ok(weakRes.score < 60, `Expected weak objective score < 60, got ${weakRes.score}`);
  assert.ok(weakRes.missingPillars.length >= 2);
  assert.ok(weakRes.suggestedObjective.length > 50);
  // Suggested objective itself must satisfy all 4 Evaluación Docente pillars!
  const verifiedSuggested = analyzeObjectiveStructure(
    buildBasePlan({
      objetivoClase: weakRes.suggestedObjective,
      aptitudesHabilidades: 'Locomoción, pase y recepción en carrera',
    }),
    selectedOAs,
    FIFTH_GRADE_OAS,
    'docente',
    group36
  );
  assert.equal(verifiedSuggested.hasObservableSkill, true);
  assert.equal(verifiedSuggested.hasActivityOnlyVerb, false);
  assert.equal(verifiedSuggested.hasDidacticContext, true);
  assert.equal(verifiedSuggested.hasFormativeAttitude, true);
  assert.ok(verifiedSuggested.score >= 85, `Expected suggested objective score >= 85, got ${verifiedSuggested.score}`);
});

test('buildGroupContextProfile and analyzePlanLocally tailor advice to studentCount', () => {
  const basePlan = buildBasePlan();
  const largeGroup = buildGroupContextProfile(basePlan, 'docente', 38);
  assert.equal(largeGroup.sizeBand, 'numeroso');
  assert.ok(largeGroup.organizationHint.includes('38'));

  const smallGroup = buildGroupContextProfile(basePlan, 'docente', 12);
  assert.equal(smallGroup.sizeBand, 'pequeno');
  assert.ok(smallGroup.organizationHint.includes('12'));

  const largePlan = buildBasePlan({
    studentCount: 38,
    objetivoClase:
      'Aplicar habilidades motrices de pase y recepción mediante estaciones rotativas, demostrando respeto y seguridad.',
    inicio: 'Saludo, socialización del objetivo y movilidad articular (15 min).',
    desarrollo: 'Lanzamiento al arco por turnos con los alumnos haciendo fila (60 min).',
    cierre: 'Respiración, elongación y preguntas de metacognición (15 min).',
    evaluacion: 'Lista de cotejo formativa con retroalimentación.',
    adaptacionesDUA: 'DUA: apoyos visuales y balones adaptados.',
  });

  const analysis = analyzePlanLocally(largePlan, FIFTH_GRADE_OAS, 'docente', {
    studentCount: 38,
  });
  assert.equal(analysis.groupContext.studentCount, 38);
  assert.ok(
    analysis.suggestions.some((s) => s.recommendation.includes('38')),
    'Expected at least one contextual suggestion referencing the 38 students'
  );
});

test('explicit editable block durations propagate to local engine, Live Court Mode, and PDF layout', () => {
  const customTimedPlan = buildBasePlan({
    studentCount: 32,
    durationMinutes: 90,
    inicioMinutes: 20,
    desarrolloMinutes: 55,
    cierreMinutes: 15,
    inicio: 'Saludo, socialización del objetivo y activación lúdica.',
    desarrollo: 'Estaciones simultáneas de pase y recepción con hidratación.',
    cierre: 'Vuelta a la calma, respiración y metacognición.',
  });

  const analysis = analyzePlanLocally(customTimedPlan, FIFTH_GRADE_OAS, 'docente');
  assert.equal(analysis.detectedMinutes.fromExplicitBlocks, true);
  assert.equal(analysis.detectedMinutes.inicio, 20);
  assert.equal(analysis.detectedMinutes.desarrollo, 55);
  assert.equal(analysis.detectedMinutes.cierre, 15);
  assert.equal(analysis.detectedMinutes.totalDetected, 90);

  const courtBlocks = computeCourtBlocks(customTimedPlan);
  assert.deepEqual(
    courtBlocks.map((b) => b.minutes),
    [20, 55, 15]
  );

  const pdfActivities = formatActivitiesColumn(customTimedPlan);
  assert.ok(pdfActivities.includes('INICIO (20 min)'));
  assert.ok(pdfActivities.includes('DESARROLLO (55 min)'));
  assert.ok(pdfActivities.includes('FINAL (15 min)'));

  const pdfData = buildHorizontalPlanPdfModel(customTimedPlan);
  assert.ok(pdfData.headerMeta.some((item) => item.value.includes('32 estudiantes')));
});

