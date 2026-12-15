import type {
  FitnessAssessmentRecord,
  FitnessPhase,
  FitnessTestId,
  Student,
} from '../types.ts';

export interface FitnessTestPreset {
  id: FitnessTestId;
  name: string;
  shortName: string;
  unit: string;
  higherIsBetter: boolean;
  minBenchmark: number; // Maps to grade 1.0
  passingBenchmark: number; // Maps to grade 4.0 (60% exigencia)
  maxBenchmark: number; // Maps to grade 7.0
  placeholder: string;
  protocolSummary: string;
}

export const FITNESS_PHASE_LABELS: Record<FitnessPhase, string> = {
  diagnostica: 'Diagnóstica',
  intermedia: 'Intermedia',
  final: 'Final',
};

export const FITNESS_TEST_PRESETS: FitnessTestPreset[] = [
  {
    id: 'course_navette',
    name: 'Course Navette (Resistencia Aeróbica)',
    shortName: 'Course Navette',
    unit: 'palier',
    higherIsBetter: true,
    minBenchmark: 1,
    passingBenchmark: 5,
    maxBenchmark: 10,
    placeholder: 'Ej. 6.5',
    protocolSummary: 'Carrera ida y vuelta de 20 m con ritmo sonoro progresivo.',
  },
  {
    id: 'velocidad_50m',
    name: 'Velocidad 50 metros planos',
    shortName: 'Velocidad 50m',
    unit: 'seg',
    higherIsBetter: false,
    minBenchmark: 11.5,
    passingBenchmark: 8.8,
    maxBenchmark: 6.8,
    placeholder: 'Ej. 7.9',
    protocolSummary: 'Carrera máxima en línea recta de 50 m desde partida alta.',
  },
  {
    id: 'salto_largo',
    name: 'Salto largo a pies juntos',
    shortName: 'Salto largo',
    unit: 'cm',
    higherIsBetter: true,
    minBenchmark: 90,
    passingBenchmark: 145,
    maxBenchmark: 210,
    placeholder: 'Ej. 165',
    protocolSummary: 'Impulso bilateral desde línea de marca registrando apoyo posterior.',
  },
  {
    id: 'abdominales_60s',
    name: 'Abdominales en 60 segundos',
    shortName: 'Abdominales 60s',
    unit: 'reps',
    higherIsBetter: true,
    minBenchmark: 10,
    passingBenchmark: 28,
    maxBenchmark: 48,
    placeholder: 'Ej. 36',
    protocolSummary: 'Flexiones de tronco controladas durante 1 minuto con rodillas flectadas.',
  },
  {
    id: 'flexibilidad_sit_reach',
    name: 'Flexibilidad (Sit & Reach)',
    shortName: 'Flexibilidad',
    unit: 'cm',
    higherIsBetter: true,
    minBenchmark: -5,
    passingBenchmark: 12,
    maxBenchmark: 28,
    placeholder: 'Ej. 18',
    protocolSummary: 'Alcance anterior sentado con piernas extendidas en cajón de medición.',
  },
  {
    id: 'circuito_oa',
    name: 'Circuito Motriz / Lista de Cotejo OA',
    shortName: 'Circuito OA',
    unit: 'pts',
    higherIsBetter: true,
    minBenchmark: 0,
    passingBenchmark: 12,
    maxBenchmark: 20,
    placeholder: 'Ej. 17',
    protocolSummary: 'Evaluación práctica por indicadores de logro (escala 0 a 20 pts, 60% exigencia).',
  },
];

export function getFitnessTestPreset(testId: FitnessTestId): FitnessTestPreset {
  return FITNESS_TEST_PRESETS.find((t) => t.id === testId) ?? FITNESS_TEST_PRESETS[0];
}

/**
 * Converts a raw physical test measurement into an official Chilean 1.0–7.0 grade
 * using piecewise linear scaling around the passing benchmark (4.0).
 */
export function computeFitnessGrade(testId: FitnessTestId, rawValue: number): number {
  const preset = getFitnessTestPreset(testId);
  if (!Number.isFinite(rawValue)) return 1.0;

  let grade: number;
  if (preset.higherIsBetter) {
    if (rawValue >= preset.maxBenchmark) {
      grade = 7.0;
    } else if (rawValue <= preset.minBenchmark) {
      grade = 1.0;
    } else if (rawValue >= preset.passingBenchmark) {
      const ratio =
        (rawValue - preset.passingBenchmark) /
        Math.max(0.0001, preset.maxBenchmark - preset.passingBenchmark);
      grade = 4.0 + ratio * 3.0;
    } else {
      const ratio =
        (rawValue - preset.minBenchmark) /
        Math.max(0.0001, preset.passingBenchmark - preset.minBenchmark);
      grade = 1.0 + ratio * 3.0;
    }
  } else {
    // Lower is better (e.g. 50m sprint seconds)
    if (rawValue <= preset.maxBenchmark) {
      grade = 7.0;
    } else if (rawValue >= preset.minBenchmark) {
      grade = 1.0;
    } else if (rawValue <= preset.passingBenchmark) {
      const ratio =
        (preset.passingBenchmark - rawValue) /
        Math.max(0.0001, preset.passingBenchmark - preset.maxBenchmark);
      grade = 4.0 + ratio * 3.0;
    } else {
      const ratio =
        (preset.minBenchmark - rawValue) /
        Math.max(0.0001, preset.minBenchmark - preset.passingBenchmark);
      grade = 1.0 + ratio * 3.0;
    }
  }

  return Math.max(1.0, Math.min(7.0, Math.round(grade * 10) / 10));
}

export interface StudentFitnessEvolution {
  studentId: string;
  studentName: string;
  diagnosticValue: number | null;
  diagnosticGrade: number | null;
  finalValue: number | null;
  finalGrade: number | null;
  deltaValue: number | null;
  improved: boolean | null;
}

export interface CourseFitnessEvolutionSummary {
  testId: FitnessTestId;
  unit: string;
  higherIsBetter: boolean;
  avgDiagnostic: number | null;
  avgFinal: number | null;
  avgDiagnosticGrade: number | null;
  avgFinalGrade: number | null;
  improvedCount: number;
  comparedCount: number;
  rows: StudentFitnessEvolution[];
}

export function computeFitnessEvolutionSummary(
  students: Student[],
  records: FitnessAssessmentRecord[],
  testId: FitnessTestId
): CourseFitnessEvolutionSummary {
  const preset = getFitnessTestPreset(testId);
  const testRecords = records.filter((r) => r.testId === testId);

  const latestByStudentAndPhase = new Map<string, FitnessAssessmentRecord>();
  for (const rec of testRecords) {
    const key = `${rec.studentId}:${rec.phase}`;
    const prev = latestByStudentAndPhase.get(key);
    if (!prev || rec.date >= prev.date) {
      latestByStudentAndPhase.set(key, rec);
    }
  }

  let diagSum = 0;
  let diagGradeSum = 0;
  let diagCount = 0;
  let finalSum = 0;
  let finalGradeSum = 0;
  let finalCount = 0;
  let improvedCount = 0;
  let comparedCount = 0;

  const rows: StudentFitnessEvolution[] = students.map((st) => {
    const diag = latestByStudentAndPhase.get(`${st.id}:diagnostica`) ?? null;
    const fin =
      latestByStudentAndPhase.get(`${st.id}:final`) ??
      latestByStudentAndPhase.get(`${st.id}:intermedia`) ??
      null;

    if (diag) {
      diagSum += diag.value;
      diagGradeSum += diag.grade;
      diagCount += 1;
    }
    if (fin) {
      finalSum += fin.value;
      finalGradeSum += fin.grade;
      finalCount += 1;
    }

    let deltaValue: number | null = null;
    let improved: boolean | null = null;
    if (diag && fin) {
      comparedCount += 1;
      deltaValue = Math.round((fin.value - diag.value) * 100) / 100;
      improved = preset.higherIsBetter ? deltaValue > 0 : deltaValue < 0;
      if (improved) improvedCount += 1;
    }

    return {
      studentId: st.id,
      studentName: st.name,
      diagnosticValue: diag ? diag.value : null,
      diagnosticGrade: diag ? diag.grade : null,
      finalValue: fin ? fin.value : null,
      finalGrade: fin ? fin.grade : null,
      deltaValue,
      improved,
    };
  });

  return {
    testId,
    unit: preset.unit,
    higherIsBetter: preset.higherIsBetter,
    avgDiagnostic: diagCount > 0 ? Math.round((diagSum / diagCount) * 10) / 10 : null,
    avgFinal: finalCount > 0 ? Math.round((finalSum / finalCount) * 10) / 10 : null,
    avgDiagnosticGrade: diagCount > 0 ? Math.round((diagGradeSum / diagCount) * 10) / 10 : null,
    avgFinalGrade: finalCount > 0 ? Math.round((finalGradeSum / finalCount) * 10) / 10 : null,
    improvedCount,
    comparedCount,
    rows,
  };
}
