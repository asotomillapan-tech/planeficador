import type { Course, LessonPlan } from '../types.ts';

export type CourtBlockKey = 'inicio' | 'desarrollo' | 'cierre';

export interface CourtBlockItem {
  key: CourtBlockKey;
  label: string;
  minutes: number;
  content: string;
}

function extractMinutesFromText(text: string): number | null {
  if (!text) return null;
  const match = text.match(/(\d{1,3})\s*(?:min|minutos|m\b)/i);
  if (!match) return null;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 180) return null;
  return parsed;
}

/**
 * Splits a LessonPlan into timed Inicio, Desarrollo, and Cierre blocks for live court execution.
 */
export function computeCourtBlocks(plan: LessonPlan): CourtBlockItem[] {
  const total = Math.max(20, Number(plan.durationMinutes) || 90);
  const explicitInicio =
    typeof plan.inicioMinutes === 'number' && plan.inicioMinutes > 0 ? plan.inicioMinutes : null;
  const explicitDesarrollo =
    typeof plan.desarrolloMinutes === 'number' && plan.desarrolloMinutes > 0
      ? plan.desarrolloMinutes
      : null;
  const explicitCierre =
    typeof plan.cierreMinutes === 'number' && plan.cierreMinutes > 0 ? plan.cierreMinutes : null;

  const parsedInicio = explicitInicio ?? extractMinutesFromText(plan.inicio);
  const parsedDesarrollo = explicitDesarrollo ?? extractMinutesFromText(plan.desarrollo);
  const parsedCierre = explicitCierre ?? extractMinutesFromText(plan.cierre);

  const defaultInicio = Math.max(5, Math.round(total * 0.17));
  const defaultCierre = Math.max(5, Math.round(total * 0.15));
  const defaultDesarrollo = Math.max(10, total - defaultInicio - defaultCierre);

  const inicioMin = parsedInicio ?? defaultInicio;
  const cierreMin = parsedCierre ?? defaultCierre;
  const desarrolloMin =
    parsedDesarrollo ?? Math.max(10, total - inicioMin - cierreMin);

  return [
    {
      key: 'inicio',
      label: 'Inicio · Activación',
      minutes: inicioMin,
      content: plan.inicio.trim() || 'Activación articular, saludo inicial y explicación de objetivos.',
    },
    {
      key: 'desarrollo',
      label: 'Desarrollo · Bloque central',
      minutes: desarrolloMin,
      content: plan.desarrollo.trim() || 'Actividades motrices principales, estaciones o juegos aplicados.',
    },
    {
      key: 'cierre',
      label: 'Cierre · Vuelta a la calma',
      minutes: cierreMin,
      content: plan.cierre.trim() || 'Elongación guiada, hidratación y retroalimentación final.',
    },
  ];
}

/**
 * Formats seconds as MM:SS with zero-padding for tabular display.
 */
export function formatClockMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Updates a course's daily attendance session and recalculates each student's attendancePct.
 */
export function applyDailyAttendanceToCourse(
  course: Course,
  dateISO: string,
  presentStudentIds: string[]
): Course {
  const presentSet = new Set(presentStudentIds);
  const nextSessions: Record<string, string[]> = {
    ...(course.attendanceSessions ?? {}),
    [dateISO]: Array.from(presentSet),
  };
  const sessionDates = Object.keys(nextSessions);
  const totalSessions = sessionDates.length;

  const updatedStudents = course.students.map((st) => {
    if (totalSessions === 0) return st;
    let presentCount = 0;
    for (const d of sessionDates) {
      if (nextSessions[d].includes(st.id)) {
        presentCount += 1;
      }
    }
    const pct = Math.round((presentCount / totalSessions) * 100);
    return {
      ...st,
      attendancePct: pct,
    };
  });

  return {
    ...course,
    attendanceSessions: nextSessions,
    students: updatedStudents,
  };
}
