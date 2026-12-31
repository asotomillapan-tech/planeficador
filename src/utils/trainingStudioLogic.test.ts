import test from 'node:test';
import assert from 'node:assert/strict';
import type { LessonPlan } from '../types';
import {
  TRAINING_PRESET_TEMPLATES,
  computeTrainingMetrics,
  createDefaultTrainingSpec,
  ensureTrainingSpecFromPlan,
  syncPlanWithTrainingSpec,
} from './trainingStudioLogic';

function makeBaseAcademyPlan(overrides: Partial<LessonPlan> = {}): LessonPlan {
  return {
    id: 'plan-academy-1',
    title: 'Sesión de Prueba',
    context: 'academia',
    templateId: 'tpl-academia',
    courseId: '',
    level: 'Academia / Entrenamiento Deportivo',
    subject: 'Entrenamiento Deportivo',
    unidad: 'Mesociclo Base',
    oaCodes: [],
    oaText: '',
    date: '2027-01-10',
    durationMinutes: 60,
    studentCount: 16,
    objetivoClase: 'Desarrollar fuerza de tren inferior',
    aptitudesHabilidades: '',
    actitudes: '',
    inicio: '',
    desarrollo: '',
    cierre: '',
    evaluacion: '',
    instrumentoEvaluacion: '',
    recursos: 'Barra, discos, mancuernas',
    adaptacionesDUA: '',
    customFields: [],
    status: 'borrador',
    updatedAt: '2027-01-10T10:00:00.000Z',
    createdAt: '2027-01-10T10:00:00.000Z',
    ...overrides,
  };
}

test('computeTrainingMetrics calculates Foster sRPE load, working sets, and sports-science alerts accurately', () => {
  const gymPreset = TRAINING_PRESET_TEMPLATES.find((p) => p.id === 'preset-gym-lower');
  assert.ok(gymPreset);

  const metrics = computeTrainingMetrics(gymPreset.spec, gymPreset.durationMinutes);
  assert.equal(metrics.totalBlocks, 4);
  assert.equal(metrics.estimatedDurationMinutes, 60);
  // Working sets: 4 (Squat) + 4 (RDL) + 3 (Bulgarian) + 3 (Pallof) = 14
  assert.equal(metrics.totalSets, 14);
  assert.equal(metrics.fosterSessionLoadUA, 8 * 60);
  assert.equal(metrics.loadZone, 'optima');
  assert.equal(metrics.hasRampWarmup, true);
  assert.equal(metrics.hasCooldown, true);
  assert.equal(metrics.alerts[0].severity, 'ok');

  // Trigger warnings: missing RAMP + high RPE during deload
  const riskySpec = {
    ...gymPreset.spec,
    phase: 'descarga' as const,
    targetRpe: 9,
    blocks: gymPreset.spec.blocks.filter((b) => b.format !== 'ramp'),
  };
  const riskyMetrics = computeTrainingMetrics(riskySpec, 50);
  assert.equal(riskyMetrics.hasRampWarmup, false);
  assert.ok(riskyMetrics.alerts.some((a) => a.id === 'alert-no-ramp'));
  assert.ok(riskyMetrics.alerts.some((a) => a.id === 'alert-deload-rpe'));
});

test('syncPlanWithTrainingSpec keeps LessonPlan text fields and block durations synchronized for PDF and Court Mode', () => {
  const futbolPreset = TRAINING_PRESET_TEMPLATES.find((p) => p.id === 'preset-sport-futbol');
  assert.ok(futbolPreset);

  const base = makeBaseAcademyPlan();
  const synced = syncPlanWithTrainingSpec(base, futbolPreset.spec);

  assert.equal(synced.context, 'academia');
  assert.equal(synced.durationMinutes, 75);
  assert.equal(synced.inicioMinutes, 15);
  assert.equal(synced.desarrolloMinutes, 50);
  assert.equal(synced.cierreMinutes, 10);
  assert.ok(synced.inicio.includes('FIFA 11+'));
  assert.ok(synced.desarrollo.includes('Rondo posicional 4v2'));
  assert.ok(synced.cierre.includes('sRPE'));
  assert.ok(synced.evaluacion.includes('600 UA'));
  assert.equal(synced.trainingSpec?.discipline, 'Fútbol / Futsal');
});

test('ensureTrainingSpecFromPlan hydrates legacy free-text academy plans cleanly into structured blocks', () => {
  const legacy = makeBaseAcademyPlan({
    title: 'Hipertrofia Tren Superior',
    inicio: 'Movilidad escapular con banda 10 min',
    desarrollo: 'Press banca 4x8\nRemo mancuerna 4x10',
    cierre: 'Elongación suave 8 min',
    inicioMinutes: 10,
    desarrolloMinutes: 35,
    cierreMinutes: 8,
  });

  const spec = ensureTrainingSpecFromPlan(legacy);
  assert.equal(spec.environment, 'gimnasio');
  assert.equal(spec.blocks.length, 3);
  assert.equal(spec.blocks[1].exercises.length, 2);
  assert.ok(spec.blocks[1].exercises[0].name.includes('Press banca'));

  const defSport = createDefaultTrainingSpec('deporte');
  assert.equal(defSport.environment, 'deporte');
  assert.equal(defSport.blocks.length, 3);
});

test('buildHorizontalPlanPdfModel switches to sports/gym columns and headers for academia plans', async () => {
  const { buildHorizontalPlanPdfModel, HORIZONTAL_TRAINING_COLUMNS, LANDSCAPE_CONTENT_WIDTH_MM } =
    await import('./planPdfLayout');
  const gymPreset = TRAINING_PRESET_TEMPLATES.find((p) => p.id === 'preset-gym-lower');
  assert.ok(gymPreset);

  const synced = syncPlanWithTrainingSpec(
    makeBaseAcademyPlan({ title: gymPreset.title, objetivoClase: gymPreset.objetivo }),
    gymPreset.spec
  );
  const model = buildHorizontalPlanPdfModel(synced, 'Plantel Adulto');

  assert.equal(model.kicker, 'PlanEFIcador · Estudio de Gimnasio y Fuerza');
  assert.deepEqual(
    model.columns.map((c) => c.header),
    HORIZONTAL_TRAINING_COLUMNS.map((c) => c.header)
  );
  assert.equal(
    HORIZONTAL_TRAINING_COLUMNS.reduce((acc, c) => acc + c.widthMm, 0),
    LANDSCAPE_CONTENT_WIDTH_MM
  );
  assert.ok(model.rowCells[3].includes('ACTIVACIÓN RAMP'));
  assert.ok(model.rowCells[3].includes('BLOQUE PRINCIPAL'));
  assert.ok(model.rowCells[3].includes('REGENERATIVO / CIERRE'));
  assert.ok(model.extraBlocks.some((b) => b.label === 'Implementos y Espacio de Entrenamiento'));
});

