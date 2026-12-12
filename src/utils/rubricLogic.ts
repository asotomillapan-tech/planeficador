import type {
  CurriculumOA,
  LessonPlan,
  RubricCriterion,
  RubricDocument,
} from '../types.ts';

export const DEFAULT_EXIGENCIA_PCT = 60;

/**
 * Official Chilean 1.0 - 7.0 grade calculation based on obtained points,
 * maximum points, and exigencia percentage (commonly 60% = grade 4.0).
 */
export function calculateChileanGradeFromScore(
  obtainedPoints: number,
  maxPoints: number,
  exigenciaPct = DEFAULT_EXIGENCIA_PCT
): number {
  if (!Number.isFinite(obtainedPoints) || !Number.isFinite(maxPoints) || maxPoints <= 0) {
    return 1.0;
  }
  const safeObtained = Math.max(0, Math.min(maxPoints, obtainedPoints));
  const safeExigencia = Math.max(30, Math.min(85, exigenciaPct)) / 100;
  const passingPoints = maxPoints * safeExigencia;

  let grade: number;
  if (safeObtained < passingPoints) {
    grade = 1.0 + 3.0 * (safeObtained / Math.max(passingPoints, 0.0001));
  } else {
    const remaining = Math.max(maxPoints - passingPoints, 0.0001);
    grade = 4.0 + 3.0 * ((safeObtained - passingPoints) / remaining);
  }
  return Math.max(1.0, Math.min(7.0, Math.round(grade * 10) / 10));
}

export function buildGradeScaleTable(
  maxPoints: number,
  exigenciaPct = DEFAULT_EXIGENCIA_PCT
): Array<{ points: number; grade: number; approved: boolean }> {
  const safeMax = Math.max(1, Math.min(100, Math.round(maxPoints)));
  const rows: Array<{ points: number; grade: number; approved: boolean }> = [];
  for (let pts = safeMax; pts >= 0; pts--) {
    const grade = calculateChileanGradeFromScore(pts, safeMax, exigenciaPct);
    rows.push({ points: pts, grade, approved: grade >= 4.0 });
  }
  return rows;
}

function createCriterionFromIndicator(indicator: string, index: number): RubricCriterion {
  const clean = indicator.trim().replace(/\.$/, '');
  const lower = clean ? clean.charAt(0).toLowerCase() + clean.slice(1) : 'ejecuta la tarea motriz';
  return {
    id: `crit-${index + 1}`,
    indicator: clean || `Criterio motriz ${index + 1}`,
    destacado: `Demuestra con fluidez, control y autonomía cómo ${lower}, transfiriéndolo a situaciones de juego.`,
    logrado: `Cumple de manera consistente al ${lower} con técnica adecuada y seguridad.`,
    medianamente: `Intenta ${lower} con apoyo docente o presenta imprecisiones parciales de ejecución.`,
    porLograr: `Requiere acompañamiento continuo para ${lower} y reforzar la postura o seguridad básica.`,
  };
}

export function buildRubricFromPlan(
  plan: LessonPlan,
  referenceOAs: CurriculumOA[]
): RubricDocument {
  const matchingOAs = referenceOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const rawIndicators: string[] = [];

  for (const oa of matchingOAs) {
    for (const ind of oa.indicadores) {
      if (ind.trim() && !rawIndicators.includes(ind.trim())) {
        rawIndicators.push(ind.trim());
      }
    }
  }

  if (rawIndicators.length === 0 && plan.objetivoClase.trim()) {
    rawIndicators.push(plan.objetivoClase.trim());
  }

  if (plan.actitudes.trim() && rawIndicators.length < 5) {
    rawIndicators.push('Participa con respeto, seguridad y trabajo colaborativo durante la sesión');
  }

  if (rawIndicators.length === 0) {
    rawIndicators.push(
      'Ejecuta las habilidades motrices trabajadas con coordinación y control corporal',
      'Aplica reglas de seguridad, calentamiento y cuidado del espacio',
      'Participa activamente respetando a sus pares y el juego limpio'
    );
  }

  const criteria = rawIndicators
    .slice(0, 6)
    .map((ind, idx) => createCriterionFromIndicator(ind, idx));

  const instrumentType: RubricDocument['instrumentType'] =
    plan.instrumentoEvaluacion.toLowerCase().includes('cotejo')
      ? 'Lista de cotejo'
      : plan.instrumentoEvaluacion.toLowerCase().includes('escala')
      ? 'Escala de apreciación'
      : 'Rúbrica analítica';

  return {
    title: plan.title ? `Rúbrica · ${plan.title}` : 'Rúbrica de Educación Física',
    level: plan.level,
    subject: plan.subject,
    instrumentType,
    exigenciaPct: DEFAULT_EXIGENCIA_PCT,
    oaCodes: [...plan.oaCodes],
    criteria,
  };
}

export function formatRubricAsPlanText(rubric: RubricDocument): string {
  const maxPoints = rubric.criteria.length * 4;
  const header = `${rubric.instrumentType} (${rubric.criteria.length} criterios · ${maxPoints} pts máx · Exigencia ${rubric.exigenciaPct}%):`;
  const lines = rubric.criteria.map(
    (c, idx) =>
      `${idx + 1}. ${c.indicator}\n   • Destacado (4): ${c.destacado}\n   • Logrado (3): ${c.logrado}\n   • Med. Logrado (2): ${c.medianamente}\n   • Por Lograr (1): ${c.porLograr}`
  );
  return `${header}\n${lines.join('\n')}`;
}
