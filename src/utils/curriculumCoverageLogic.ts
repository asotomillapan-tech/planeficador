import type { AnnualUnit, CurriculumOA, EducationLevel, LessonPlan } from '../types.ts';

export interface CoveredOAStatus {
  oa: CurriculumOA;
  covered: boolean;
  planCount: number;
  unitCount: number;
  linkedPlanIds: string[];
}

export interface EjeCoverageBreakdown {
  eje: string;
  total: number;
  covered: number;
  percentage: number;
}

export interface LevelCoverageReport {
  level: EducationLevel;
  totalOAs: number;
  coveredCount: number;
  pendingCount: number;
  coveragePct: number;
  byEje: EjeCoverageBreakdown[];
  items: CoveredOAStatus[];
  pendingOAs: CurriculumOA[];
}

function normalizeOACode(raw: string): string {
  return raw.toUpperCase().replace(/\s+/g, ' ').trim();
}

function codeMatchesOA(rawCode: string, oa: CurriculumOA): boolean {
  const normRaw = normalizeOACode(rawCode);
  const normOA = normalizeOACode(oa.code);
  if (!normRaw) return false;
  if (normRaw === normOA) return true;
  // Also match short form like "OA 1" vs "EF05 OA 01" when within the same level
  const rawNum = normRaw.match(/OA\s*0*(\d+)/);
  const oaNum = normOA.match(/OA\s*0*(\d+)/);
  if (rawNum && oaNum && rawNum[1] === oaNum[1]) {
    return true;
  }
  return false;
}

/**
 * Cross-references saved lesson plans and annual units against official MINEDUC OAs for a level.
 */
export function computeLevelCurriculumCoverage(params: {
  level: EducationLevel;
  allOAs: CurriculumOA[];
  plans: LessonPlan[];
  units: AnnualUnit[];
}): LevelCoverageReport {
  const levelOAs = params.allOAs.filter((oa) => oa.level === params.level);
  const levelPlans = params.plans.filter((p) => p.level === params.level);
  const levelUnits = params.units.filter((u) => u.level === params.level);

  const items: CoveredOAStatus[] = levelOAs.map((oa) => {
    const matchedPlans = levelPlans.filter((p) =>
      p.oaCodes.some((code) => codeMatchesOA(code, oa))
    );
    const matchedUnits = levelUnits.filter((u) =>
      u.oaCodes.some((code) => codeMatchesOA(code, oa))
    );
    const covered = matchedPlans.length > 0 || matchedUnits.length > 0;
    return {
      oa,
      covered,
      planCount: matchedPlans.length,
      unitCount: matchedUnits.length,
      linkedPlanIds: matchedPlans.map((p) => p.id),
    };
  });

  const ejeMap = new Map<string, { total: number; covered: number }>();
  for (const item of items) {
    const bucket = ejeMap.get(item.oa.eje) ?? { total: 0, covered: 0 };
    bucket.total += 1;
    if (item.covered) bucket.covered += 1;
    ejeMap.set(item.oa.eje, bucket);
  }

  const byEje: EjeCoverageBreakdown[] = Array.from(ejeMap.entries()).map(([eje, stats]) => ({
    eje,
    total: stats.total,
    covered: stats.covered,
    percentage: stats.total > 0 ? Math.round((stats.covered / stats.total) * 100) : 0,
  }));

  const coveredCount = items.filter((i) => i.covered).length;
  const totalOAs = items.length;
  const pendingOAs = items.filter((i) => !i.covered).map((i) => i.oa);

  return {
    level: params.level,
    totalOAs,
    coveredCount,
    pendingCount: totalOAs - coveredCount,
    coveragePct: totalOAs > 0 ? Math.round((coveredCount / totalOAs) * 100) : 0,
    byEje,
    items,
    pendingOAs,
  };
}
