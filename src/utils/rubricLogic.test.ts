import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGradeScaleTable,
  buildRubricFromPlan,
  calculateChileanGradeFromScore,
  formatRubricAsPlanText,
} from './rubricLogic.ts';
import type { CurriculumOA, LessonPlan } from '../types.ts';

test('calculateChileanGradeFromScore computes official 1.0 to 7.0 scale at 60% exigencia', () => {
  assert.equal(calculateChileanGradeFromScore(0, 20, 60), 1.0);
  assert.equal(calculateChileanGradeFromScore(12, 20, 60), 4.0);
  assert.equal(calculateChileanGradeFromScore(20, 20, 60), 7.0);
  assert.equal(calculateChileanGradeFromScore(16, 20, 60), 5.5);
  assert.equal(calculateChileanGradeFromScore(-5, 20, 60), 1.0);
  assert.equal(calculateChileanGradeFromScore(25, 20, 60), 7.0);
});

test('buildGradeScaleTable orders descending and marks passing threshold accurately', () => {
  const table = buildGradeScaleTable(12, 60);
  assert.equal(table.length, 13);
  assert.equal(table[0].points, 12);
  assert.equal(table[0].grade, 7.0);
  assert.equal(table[0].approved, true);
  assert.equal(table[table.length - 1].points, 0);
  assert.equal(table[table.length - 1].approved, false);
});

test('buildRubricFromPlan extracts OA indicators and formats clean plan text', () => {
  const samplePlan: LessonPlan = {
    id: 'p1',
    title: 'Juegos reducidos 3 vs 3',
    context: 'escolar',
    templateId: 'tpl-escolar-mineduc',
    courseId: '',
    level: '5° Básico',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 1',
    oaCodes: ['EF05 OA 01'],
    oaText: 'Demostrar la aplicación de habilidades motrices básicas.',
    date: '2026-04-10',
    durationMinutes: 90,
    objetivoClase: 'Aplicar pases y desmarques en juegos reducidos.',
    aptitudesHabilidades: 'Locomoción y manipulación',
    actitudes: 'Respeto por las reglas',
    inicio: '',
    desarrollo: '',
    cierre: '',
    evaluacion: '',
    instrumentoEvaluacion: 'Rúbrica analítica',
    recursos: '',
    adaptacionesDUA: '',
    customFields: [],
    status: 'borrador',
    createdAt: '2026-04-10',
    updatedAt: '2026-04-10',
  };

  const sampleOAs: CurriculumOA[] = [
    {
      id: 'oa1',
      code: 'EF05 OA 01',
      level: '5° Básico',
      cycle: '5° a 8° Básico',
      subject: 'Educación Física y Salud',
      eje: 'Habilidades Motrices',
      unidadSugerida: 'Unidad 1',
      description: 'Demostrar habilidades motrices.',
      indicadores: [
        'Ejecuta pases precisos en movimiento',
        'Se desmarca buscando espacios libres',
      ],
      actitudes: ['Respeto'],
      sugerenciaPedagogica: 'Usar grupos pequeños.',
      keywords: ['pases'],
    },
  ];

  const rubric = buildRubricFromPlan(samplePlan, sampleOAs);
  assert.equal(rubric.criteria.length, 3); // 2 OA indicators + 1 attitude criterion
  assert.equal(rubric.criteria[0].indicator, 'Ejecuta pases precisos en movimiento');
  const formatted = formatRubricAsPlanText(rubric);
  assert.ok(formatted.includes('Rúbrica analítica'));
  assert.ok(formatted.includes('12 pts máx'));
  assert.ok(formatted.includes('Destacado (4)'));
});
