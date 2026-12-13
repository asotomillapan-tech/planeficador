import test from 'node:test';
import assert from 'node:assert/strict';
import { CURRICULUM_OAS } from '../data/curriculum';
import type { LessonPlan } from '../types';
import {
  analyzePlanLocally,
  applyLocalSuggestionToPlan,
  generateLocalAutocomplete,
  parseMinutesFromText,
} from './localPedagogicalEngine';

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

test('generateLocalAutocomplete provides instant 0-token contextual continuations', () => {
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
