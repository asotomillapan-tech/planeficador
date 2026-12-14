import test from 'node:test';
import assert from 'node:assert/strict';
import { LessonPlan } from '../types';
import {
  buildHorizontalPlanPdfModel,
  HORIZONTAL_PLAN_COLUMNS,
  LANDSCAPE_CONTENT_WIDTH_MM,
} from './planPdfLayout';
import { buildPlanPDFDocument } from './exporters';

function makeSamplePlan(overrides: Partial<LessonPlan> = {}): LessonPlan {
  return {
    id: 'plan-test-1',
    title: 'Habilidades Motrices Específicas en Juegos Predeportivos',
    context: 'escolar',
    templateId: 'tpl-escolar-mineduc',
    level: '5° Básico',
    courseId: 'course-5a',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 1: Habilidades Motrices Específicas y Juegos',
    date: '2026-04-15',
    durationMinutes: 90,
    oaCodes: ['EF05 OA 01', 'EF05 OA 06'],
    oaText:
      'Demostrar la aplicación de las habilidades motrices básicas adquiridas, en una variedad de actividades deportivas.',
    objetivoClase:
      'Aplicar pases, recepciones y desplazamientos coordinados en circuitos y juegos modificados 4 vs 4 respetando normas de seguridad.',
    aptitudesHabilidades: 'Locomoción, manipulación, coordinación óculo-manual y ajuste espacio-temporal.',
    actitudes: 'Demostrar disposición al esfuerzo, juego limpio y participación equitativa.',
    inicio:
      '(15 min) Saludo, socialización del objetivo, movilidad articular céfalo-caudal y juego de activación "Pase libre sin eliminación".',
    desarrollo:
      '(60 min) Circuito de 4 estaciones rotativas de pase pecho, pase picado, desplazamiento con finta y lanzamiento a zona objetivo; cierre en juego reducido 4 vs 4 con pausas de hidratación.',
    cierre:
      '(15 min) Vuelta a la calma con respiración consciente, elongación guiada de tren superior e inferior, hidratación y preguntas de metacognición.',
    evaluacion:
      'Ejecuta pases y recepciones con precisión en movimiento; aplica reglas básicas de juego limpio y seguridad en cancha.',
    instrumentoEvaluacion: 'Lista de cotejo formativa',
    recursos: '12 balones, 24 conos, 16 petos diferenciadores, silbato, cronómetro y punto de hidratación.',
    adaptacionesDUA:
      'Modelamiento visual de cada estación, balones livianos alternativos y dos distancias graduables sin eliminación.',
    customFields: [],
    status: 'lista',
    createdAt: '2026-04-10T10:00:00.000Z',
    updatedAt: '2026-04-10T10:00:00.000Z',
    ...overrides,
  };
}

test('buildHorizontalPlanPdfModel defines landscape A4 and exact 5 columns in requested order', () => {
  const plan = makeSamplePlan();
  const model = buildHorizontalPlanPdfModel(plan, '5° Básico A', {
    institutionName: 'Colegio Modelo Temuco',
    institutionSubtitle: 'Depto. Educación Física',
    institutionLogoUrl: null,
    institutionAccentColor: '#E8EE63',
  });

  assert.equal(model.orientation, 'landscape');
  assert.equal(model.format, 'a4');
  assert.ok(model.pageWidthMm > model.pageHeightMm);

  // Exact 5-column order requested by user
  assert.deepEqual(
    model.columns.map((c) => c.header),
    [
      'OA',
      'Objetivo de la Clase',
      'Aptitudes y Habilidades',
      'Actividades (Inicio, Desarrollo y Final)',
      'Indicadores de Logro',
    ]
  );

  // Column widths sum exactly to content width (273 mm)
  const totalColsWidth = HORIZONTAL_PLAN_COLUMNS.reduce((acc, c) => acc + c.widthMm, 0);
  assert.equal(totalColsWidth, LANDSCAPE_CONTENT_WIDTH_MM);

  // Base header metadata populated
  assert.equal(model.institutionHeader, 'Colegio Modelo Temuco · Depto. Educación Física');
  assert.equal(model.headerMeta.length, 6);
  assert.equal(model.headerMeta.find((m) => m.label === 'Curso / Grupo')?.value, '5° Básico A');
  assert.equal(model.headerMeta.find((m) => m.label === 'Nivel / Categoría')?.value, '5° Básico');

  // Column contents structured properly
  const [oaCol, objCol, aptCol, actCol, indCol] = model.rowCells;
  assert.ok(oaCol.includes('EF05 OA 01 · EF05 OA 06'));
  assert.ok(objCol.includes('pases, recepciones'));
  assert.ok(aptCol.includes('Locomoción'));
  assert.ok(aptCol.includes('Actitudes (OAA / OAT):'));
  assert.ok(actCol.includes('INICIO\n'));
  assert.ok(actCol.includes('DESARROLLO\n'));
  assert.ok(actCol.includes('FINAL\n'));
  assert.ok(indCol.includes('Ejecuta pases'));
  assert.ok(indCol.includes('Lista de cotejo formativa'));

  // Complementary blocks preserve Recursos & DUA
  assert.equal(model.extraBlocks.length, 2);
});

test('buildPlanPDFDocument generates valid landscape A4 PDF and handles multi-page overflow', async () => {
  const shortDoc = await buildPlanPDFDocument(makeSamplePlan(), '5° Básico A');
  const pageWidth = shortDoc.internal.pageSize.getWidth();
  const pageHeight = shortDoc.internal.pageSize.getHeight();
  assert.ok(Math.abs(pageWidth - 297) < 1, `Expected ~297mm width, got ${pageWidth}`);
  assert.ok(Math.abs(pageHeight - 210) < 1, `Expected ~210mm height, got ${pageHeight}`);

  const pdfBytes = shortDoc.output('arraybuffer');
  const headerAscii = Buffer.from(pdfBytes).subarray(0, 5).toString('ascii');
  assert.equal(headerAscii, '%PDF-');

  // Very long plan splits gracefully across multiple landscape pages without throwing
  const longText = Array.from(
    { length: 28 },
    (_, i) => `Estación ${i + 1}: trabajo progresivo de coordinación, desplazamientos y pases en espacio demarcado con pausas de hidratación.`
  ).join('\n');
  const longDoc = await buildPlanPDFDocument(makeSamplePlan({ desarrollo: longText }), '5° Básico A');
  assert.ok(longDoc.getNumberOfPages() >= 2, `Expected >=2 pages for long plan, got ${longDoc.getNumberOfPages()}`);
});
