import { Course, GradeEntry } from '../types';
import { calculateCourseAverage, calculateStudentAverage } from './curriculumLogic';

export interface CategoryIndicator {
  category: GradeEntry['category'];
  average: number;
  count: number;
}

export interface StudentAttentionItem {
  studentId: string;
  studentName: string;
  average: number | null;
  attendancePct: number;
  reason: string;
}

export interface ScoreDistributionBucket {
  key: 'destacado' | 'logrado' | 'desarrollo' | 'apoyo';
  label: string;
  rangeLabel: string;
  count: number;
  pct: number;
}

export interface CourseEvaluationIndicators {
  courseId: string;
  courseName: string;
  totalStudents: number;
  evaluatedStudents: number;
  totalGrades: number;
  courseAverage: number | null;
  approvalRatePct: number;
  distinctionRatePct: number;
  averageAttendancePct: number;
  byCategory: CategoryIndicator[];
  distribution: ScoreDistributionBucket[];
  attentionList: StudentAttentionItem[];
}

export interface CrossCourseBenchmark {
  courseId: string;
  courseName: string;
  context: Course['context'];
  average: number | null;
  approvalRatePct: number;
  attendancePct: number;
  totalGrades: number;
}

const CATEGORIES: GradeEntry['category'][] = [
  'Práctica',
  'Test Físico',
  'Actitudinal',
  'Teórica',
];

export function computeCourseEvaluationIndicators(
  course: Course
): CourseEvaluationIndicators {
  const totalStudents = course.students.length;
  const studentAverages = course.students.map((st) => ({
    student: st,
    avg: calculateStudentAverage(st.grades),
  }));

  const evaluated = studentAverages.filter((item) => item.avg !== null);
  const evaluatedCount = evaluated.length;
  const approvedCount = evaluated.filter((item) => (item.avg ?? 0) >= 4.0).length;
  const distinctionCount = evaluated.filter((item) => (item.avg ?? 0) >= 6.0).length;

  const approvalRatePct =
    evaluatedCount > 0 ? Math.round((approvedCount / evaluatedCount) * 100) : 0;
  const distinctionRatePct =
    evaluatedCount > 0 ? Math.round((distinctionCount / evaluatedCount) * 100) : 0;

  const averageAttendancePct =
    totalStudents > 0
      ? Math.round(
          course.students.reduce((sum, st) => sum + st.attendancePct, 0) / totalStudents
        )
      : 0;

  const allGrades: GradeEntry[] = course.students.flatMap((st) => st.grades);

  const byCategory: CategoryIndicator[] = CATEGORIES.map((category) => {
    const matching = allGrades.filter((g) => g.category === category);
    if (matching.length === 0) {
      return { category, average: 0, count: 0 };
    }
    const avg =
      Math.round((matching.reduce((s, g) => s + g.score, 0) / matching.length) * 10) / 10;
    return { category, average: avg, count: matching.length };
  }).filter((item) => item.count > 0);

  const distCounts = {
    destacado: 0,
    logrado: 0,
    desarrollo: 0,
    apoyo: 0,
  };

  for (const item of evaluated) {
    const score = item.avg ?? 0;
    if (score >= 6.0) distCounts.destacado += 1;
    else if (score >= 5.0) distCounts.logrado += 1;
    else if (score >= 4.0) distCounts.desarrollo += 1;
    else distCounts.apoyo += 1;
  }

  const pct = (count: number) =>
    evaluatedCount > 0 ? Math.round((count / evaluatedCount) * 100) : 0;

  const distribution: ScoreDistributionBucket[] = [
    {
      key: 'destacado',
      label: 'Logro destacado',
      rangeLabel: '6,0 – 7,0',
      count: distCounts.destacado,
      pct: pct(distCounts.destacado),
    },
    {
      key: 'logrado',
      label: 'Logrado',
      rangeLabel: '5,0 – 5,9',
      count: distCounts.logrado,
      pct: pct(distCounts.logrado),
    },
    {
      key: 'desarrollo',
      label: 'En desarrollo',
      rangeLabel: '4,0 – 4,9',
      count: distCounts.desarrollo,
      pct: pct(distCounts.desarrollo),
    },
    {
      key: 'apoyo',
      label: 'Requiere apoyo',
      rangeLabel: '< 4,0',
      count: distCounts.apoyo,
      pct: pct(distCounts.apoyo),
    },
  ];

  const attentionList: StudentAttentionItem[] = [];
  for (const { student, avg } of studentAverages) {
    const reasons: string[] = [];
    if (avg !== null && avg < 5.0) {
      reasons.push(`Promedio ${avg.toFixed(1).replace('.', ',')}`);
    }
    if (student.attendancePct < 90) {
      reasons.push(`Asistencia ${student.attendancePct}%`);
    }
    if (reasons.length > 0) {
      attentionList.push({
        studentId: student.id,
        studentName: student.name,
        average: avg,
        attendancePct: student.attendancePct,
        reason: reasons.join(' · '),
      });
    }
  }

  return {
    courseId: course.id,
    courseName: course.name,
    totalStudents,
    evaluatedStudents: evaluatedCount,
    totalGrades: allGrades.length,
    courseAverage: calculateCourseAverage(course.students),
    approvalRatePct,
    distinctionRatePct,
    averageAttendancePct,
    byCategory,
    distribution,
    attentionList,
  };
}

export function computeCrossCourseBenchmarks(courses: Course[]): CrossCourseBenchmark[] {
  return courses.map((course) => {
    const ind = computeCourseEvaluationIndicators(course);
    return {
      courseId: course.id,
      courseName: course.name,
      context: course.context,
      average: ind.courseAverage,
      approvalRatePct: ind.approvalRatePct,
      attendancePct: ind.averageAttendancePct,
      totalGrades: ind.totalGrades,
    };
  });
}
