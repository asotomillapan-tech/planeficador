import type {
  ClientPaymentStatus,
  RpeSessionEntry,
  Student,
} from '../types.ts';

export interface BmiResult {
  bmi: number;
  category: 'Bajo peso' | 'Normal' | 'Sobrepeso' | 'Obesidad';
  toneClass: string;
}

export interface CourseBillingSummary {
  totalExpectedCLP: number;
  collectedCLP: number;
  pendingCLP: number;
  upToDateCount: number;
  pendingCount: number;
  overdueCount: number;
}

export interface WeeklyRpeBucket {
  weekKey: string; // YYYY-MM-DD (Monday of that week)
  weekLabel: string;
  totalLoad: number; // sum(durationMinutes * rpe)
  avgRpe: number;
  sessionsCount: number;
  deltaPct: number | null;
  hasOverloadAlert: boolean; // > 25% jump vs previous week
}

export function calculateBMI(
  weightKg: number | null | undefined,
  heightCm: number | null | undefined
): BmiResult | null {
  if (
    typeof weightKg !== 'number' ||
    typeof heightCm !== 'number' ||
    !Number.isFinite(weightKg) ||
    !Number.isFinite(heightCm) ||
    weightKg < 10 ||
    weightKg > 300 ||
    heightCm < 60 ||
    heightCm > 250
  ) {
    return null;
  }
  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  const bmi = Math.round(raw * 10) / 10;

  if (bmi < 18.5) {
    return { bmi, category: 'Bajo peso', toneClass: 'text-[#0369A1]' };
  }
  if (bmi < 25) {
    return { bmi, category: 'Normal', toneClass: 'text-[#166534]' };
  }
  if (bmi < 30) {
    return { bmi, category: 'Sobrepeso', toneClass: 'text-[#9A6700]' };
  }
  return { bmi, category: 'Obesidad', toneClass: 'text-[#B84A47]' };
}

export function normalizePaymentStatus(
  status: ClientPaymentStatus | undefined
): ClientPaymentStatus {
  if (status === 'al_dia' || status === 'pendiente' || status === 'vencido') {
    return status;
  }
  return 'pendiente';
}

export function computeCourseBillingSummary(students: Student[]): CourseBillingSummary {
  let totalExpectedCLP = 0;
  let collectedCLP = 0;
  let pendingCLP = 0;
  let upToDateCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const s of students) {
    const fee =
      typeof s.monthlyFeeCLP === 'number' && Number.isFinite(s.monthlyFeeCLP) && s.monthlyFeeCLP > 0
        ? Math.round(s.monthlyFeeCLP)
        : 0;
    const status = normalizePaymentStatus(s.paymentStatus);
    totalExpectedCLP += fee;
    if (status === 'al_dia') {
      collectedCLP += fee;
      upToDateCount += 1;
    } else if (status === 'vencido') {
      pendingCLP += fee;
      overdueCount += 1;
    } else {
      pendingCLP += fee;
      pendingCount += 1;
    }
  }

  return {
    totalExpectedCLP,
    collectedCLP,
    pendingCLP,
    upToDateCount,
    pendingCount,
    overdueCount,
  };
}

export function computeSessionLoad(durationMinutes: number, rpe: number): number {
  const safeDuration = Math.max(1, Math.min(360, Math.round(durationMinutes)));
  const safeRpe = Math.max(1, Math.min(10, Number(rpe)));
  return Math.round(safeDuration * safeRpe);
}

function getIsoWeekMonday(dateStr: string): string {
  const parsed = new Date(`${dateStr.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(parsed.getTime())) return dateStr.slice(0, 10);
  const day = parsed.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  parsed.setUTCDate(parsed.getUTCDate() + diffToMonday);
  return parsed.toISOString().slice(0, 10);
}

export function computeWeeklyRpeLoadSeries(sessions: RpeSessionEntry[]): WeeklyRpeBucket[] {
  if (!Array.isArray(sessions) || sessions.length === 0) return [];

  const map = new Map<
    string,
    { totalLoad: number; rpeSum: number; sessionsCount: number }
  >();

  for (const session of sessions) {
    if (!session.date) continue;
    const weekKey = getIsoWeekMonday(session.date);
    const load = computeSessionLoad(session.durationMinutes, session.rpe);
    const cur = map.get(weekKey) ?? { totalLoad: 0, rpeSum: 0, sessionsCount: 0 };
    cur.totalLoad += load;
    cur.rpeSum += Math.max(1, Math.min(10, Number(session.rpe)));
    cur.sessionsCount += 1;
    map.set(weekKey, cur);
  }

  const sortedKeys = Array.from(map.keys()).sort();
  const buckets: WeeklyRpeBucket[] = [];

  for (let i = 0; i < sortedKeys.length; i++) {
    const key = sortedKeys[i];
    const data = map.get(key)!;
    const prev = i > 0 ? buckets[i - 1] : null;
    const deltaPct =
      prev && prev.totalLoad > 0
        ? Math.round(((data.totalLoad - prev.totalLoad) / prev.totalLoad) * 100)
        : null;
    const hasOverloadAlert = deltaPct !== null && deltaPct > 25;
    const [, month, day] = key.split('-');
    buckets.push({
      weekKey: key,
      weekLabel: `Sem ${day}/${month}`,
      totalLoad: data.totalLoad,
      avgRpe: Math.round((data.rpeSum / data.sessionsCount) * 10) / 10,
      sessionsCount: data.sessionsCount,
      deltaPct,
      hasOverloadAlert,
    });
  }

  return buckets.slice(-8);
}

export function buildWhatsappProgressMessage(params: {
  studentName: string;
  courseName: string;
  portalUrl: string;
  attendancePct?: number;
  averageGrade?: number | null;
}): string {
  const parts = [
    `Hola! Comparto el portal privado de progreso de *${params.studentName}* en *${params.courseName}*.`,
  ];
  if (typeof params.attendancePct === 'number') {
    parts.push(`• Asistencia acumulada: ${Math.round(params.attendancePct)}%`);
  }
  if (typeof params.averageGrade === 'number' && params.averageGrade > 0) {
    parts.push(`• Promedio actual: ${params.averageGrade.toFixed(1).replace('.', ',')}`);
  }
  parts.push(`Revisa el detalle actualizado aquí: ${params.portalUrl}`);
  return parts.join('\n');
}
