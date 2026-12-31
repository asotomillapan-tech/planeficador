import test from 'node:test';
import assert from 'node:assert/strict';
import type { LessonPlan } from '../types.ts';
import {
  PE_DISCIPLINE_PROFILES,
  buildLocalRainyDayAdaptation,
  detectPeDiscipline,
  runLocalExpertCorrection,
  runLocalExpertReview,
  runLocalExpertSuggestions,
  runLocalQuickPulse,
} from './peExpertKnowledgeEngine.ts';

function makeDraft(overrides: Partial<LessonPlan> = {}): LessonPlan {
  return {
    id: 'plan_test_1',
    title: 'Clase de Handball 7° Básico',
    level: '7° Básico',
    unidad: 'Unidad 1: Deportes colectivos - Handball',
    context: 'escolar',
    durationMinutes: 90,
    oaCodes: ['EF07 OA 01'],
    oaText: 'Aplicar habilidades motrices específicas en juegos deportivos colectivos.',
    objetivoClase: 'Jugar handball en cancha',
    aptitudesHabilidades: '',
    actitudes: '',
    inicio: '',
    desarrollo: '',
    cierre: '',
    evaluacion: '',
    instrumentoEvaluacion: 'Rúbrica analítica',
    adaptacionesDUA: '',
    recursos: 'Balones de handball, conos',
    customFields: [],
    status: 'borrador',
    createdAt: '2026-12-31T00:00:00.000Z',
    updatedAt: '2026-12-31T00:00:00.000Z',
    ...overrides,
  };
}

test('detectPeDiscipline identifies all major PE and sports disciplines accurately', () => {
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Fútbol 6° Básico', unidad: 'Rondo y control orientado' })).id, 'futbol');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Básquetbol escolar', unidad: 'Bote y pase de pecho' })).id, 'basquetbol');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Handball ciclo de 3 pasos', unidad: 'Balonmano' })).id, 'handball');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Voleibol golpe de dedos', unidad: 'Antebrazos y red' })).id, 'voleibol');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Atletismo relevos', unidad: 'Velocidad y posta' })).id, 'atletismo');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Natación crol', unidad: 'Flotación en piscina' })).id, 'natacion');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Gimnasia artística', unidad: 'Voltereta y colchoneta' })).id, 'gimnasia');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Baile urbano', unidad: 'Expresión corporal y ritmo' })).id, 'baile');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Folklore chileno', unidad: 'Cueca y pañuelo' })).id, 'folklore');
  assert.equal(detectPeDiscipline(makeDraft({ title: 'Circuito funcional HIIT', unidad: 'Condición física y RPE' })).id, 'condicion_fisica');
  assert.equal(Object.keys(PE_DISCIPLINE_PROFILES).length, 11);
});

test('Zero-token expert review, suggestions, correction, quick pulse, and rainy-day Plan B produce rich disciplinary outputs', () => {
  const draft = makeDraft();

  const review = runLocalExpertReview(draft, [], 'docente', { studentCount: 34 });
  assert.ok(review.summary.includes('Handball'));
  assert.ok(review.curriculumAlignment.includes('Handball') || review.curriculumAlignment.includes('7° Básico'));
  assert.ok(review.gaps.length >= 2);
  assert.ok(review.missingElements.some((s) => s.toLowerCase().includes('hombro') || s.toLowerCase().includes('armado')));
  assert.ok(review.baseReference.includes('0 tokens'));

  const suggestions = runLocalExpertSuggestions(draft, [], 'docente', { studentCount: 34 });
  assert.equal(suggestions.suggestions.length, 4);
  assert.ok(suggestions.overview.includes('Handball'));
  assert.ok(suggestions.suggestions.every((s) => s.issue.length > 5 && s.recommendation.length > 10));

  const correction = runLocalExpertCorrection(draft, [], 'docente', { studentCount: 34 });
  assert.ok((correction.correctedFields.inicio || '').toLowerCase().includes('hombro') || (correction.correctedFields.inicio || '').toLowerCase().includes('escapular'));
  assert.ok((correction.correctedFields.desarrollo || '').toLowerCase().includes('3 pasos'));
  assert.ok((correction.correctedFields.adaptacionesDUA || '').toLowerCase().includes('dua'));
  assert.ok(correction.tonePreservationNotes.length > 20);

  const pulse = runLocalQuickPulse(draft, [], 'docente', { studentCount: 34 });
  assert.ok(pulse.liveTips.length >= 1);

  const rainy = buildLocalRainyDayAdaptation(draft, []);
  assert.equal(rainy.disciplineLabel, 'Handball / Balonmano');
  assert.ok(rainy.updatedPlan.desarrollo.includes('espuma'));
  assert.ok(rainy.updatedPlan.recursos.includes('Plan B lluvia'));
});
