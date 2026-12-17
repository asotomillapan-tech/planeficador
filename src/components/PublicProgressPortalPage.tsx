import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type { PublicProgressPortalPayload } from '../types';
import {
  fetchPublicProgressPortal,
  unlockPublicProgressPortal,
  type LockedPortalMeta,
} from '../services/progressPortalClient';
import { formatChileanGrade } from '../utils/themeTokens';

interface PublicProgressPortalPageProps {
  token: string;
  onGoHome: () => void;
}

const TEST_LABELS: Record<string, string> = {
  course_navette: 'Course Navette (paliers)',
  velocidad_50m: 'Velocidad 50m (seg)',
  salto_largo: 'Salto largo sin impulso (cm)',
  abdominales_60s: 'Abdominales 60s (rep)',
  flexibilidad_sit_reach: 'Flexibilidad Sit & Reach (cm)',
  circuito_oa: 'Circuito Motriz OA (pts)',
};

export const PublicProgressPortalPage: React.FC<PublicProgressPortalPageProps> = ({
  token,
  onGoHome,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portal, setPortal] = useState<PublicProgressPortalPayload | null>(null);
  const [lockedMeta, setLockedMeta] = useState<LockedPortalMeta | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  useEffect(() => {
    let robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const created = !robotsMeta;
    const prevContent = robotsMeta?.getAttribute('content') ?? '';
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = 'noindex, nofollow, noarchive';
    return () => {
      if (!robotsMeta) return;
      if (created) {
        robotsMeta.remove();
      } else {
        robotsMeta.content = prevContent;
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setLockedMeta(null);
    setPortal(null);
    fetchPublicProgressPortal(token)
      .then((res) => {
        if (!active) return;
        if (res.requiresPin) {
          setLockedMeta(res.portalMeta);
        } else {
          setPortal(res.portal);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar este enlace de progreso.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pinInput.replace(/\D/g, '').slice(0, 6);
    if (cleanPin.length < 4) {
      setPinError('Ingresa el PIN de 4 a 6 dígitos entregado por tu docente o entrenador.');
      return;
    }
    setPinError(null);
    setUnlocking(true);
    try {
      const unlocked = await unlockPublicProgressPortal(token, cleanPin);
      setPortal(unlocked);
      setLockedMeta(null);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'PIN incorrecto.');
    } finally {
      setUnlocking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFBFD] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-2xl bg-white border border-[#ECEEF2] px-6 py-4 text-sm font-medium text-[#111214]">
          <Loader2 className="h-5 w-5 animate-spin text-[#503BB0]" aria-hidden="true" />
          <span>Cargando reporte de progreso...</span>
        </div>
      </div>
    );
  }

  if (lockedMeta && !portal) {
    return (
      <div className="min-h-screen bg-[#FAFBFD] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[28px] border border-[#ECEEF2] bg-white p-7 space-y-5 shadow-[0_18px_48px_rgba(17,18,20,0.08)]">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#503BB0]">
              Portal Protegido con PIN · Ley 21.719
            </p>
            <h1 className="font-display text-xl font-bold text-[#111214]">
              Ingresa el PIN de acceso
            </h1>
            <p className="text-xs text-[#525866]">
              {lockedMeta.courseName} · {lockedMeta.institutionName}
              <br />
              Docente / Entrenador: {lockedMeta.coachName}
            </p>
          </div>

          <form onSubmit={(e) => void handleUnlock(e)} className="space-y-3">
            <label htmlFor="unlock-portal-pin" className="sr-only">
              PIN numérico de acceso
            </label>
            <input
              id="unlock-portal-pin"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••"
              className="min-h-[48px] w-full rounded-2xl border border-[#D1D5DB] bg-[#FAFBFD] px-4 text-center font-mono text-xl font-bold tracking-[0.4em] text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
            />
            {pinError && (
              <p role="alert" className="rounded-xl bg-[#FCEEEC] px-3 py-2 text-center text-xs font-medium text-[#B84A47]">
                {pinError}
              </p>
            )}
            <button
              type="submit"
              disabled={unlocking}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#111214] px-5 py-2.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] disabled:opacity-60"
            >
              {unlocking ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Desbloquear reporte</span>
            </button>
          </form>

          <p className="text-center text-[11px] text-[#8E929B]">
            Este portal es de solo lectura, no se indexa en buscadores y nunca expone datos médicos ni pagos.
          </p>
        </div>
      </div>
    );
  }

  if (error || !portal) {
    return (
      <div className="min-h-screen bg-[#FAFBFD] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-[28px] border border-[#ECEEF2] bg-white p-7 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCEEEC] text-[#B84A47]">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#111214]">
            Enlace no disponible
          </h1>
          <p className="text-xs leading-relaxed text-[#525866]">
            {error || 'Este portal privado de progreso no existe o fue revocado.'}
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-white hover:bg-[#24262C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ir a PlanEFIcador</span>
          </button>
        </div>
      </div>
    );
  }

  const maxLoad = Math.max(
    100,
    ...(portal.recentWeeklyLoad ?? []).map((w) => w.totalLoad)
  );

  return (
    <div className="min-h-screen bg-[#FAFBFD] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Header Card */}
        <header className="rounded-[30px] bg-[#111214] p-6 sm:p-7 text-white space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#E8EE63]">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>PORTAL PRIVADO DE PROGRESO · SOLO LECTURA</span>
            </span>
            <span className="text-white/70">
              Actualizado: {portal.updatedAt.slice(0, 10)}
            </span>
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {portal.studentName}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-white/80">
              {portal.courseName} · {portal.institutionName}
              {portal.institutionSubtitle ? ` (${portal.institutionSubtitle})` : ''}
            </p>
            <p className="mt-0.5 text-[11px] text-white/60">
              Docente / Entrenador a cargo: {portal.coachName}
            </p>
          </div>
        </header>

        {/* Top KPI Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {portal.includeAttendance && typeof portal.attendancePct === 'number' && (
            <div className="rounded-[24px] border border-[#ECEEF2] bg-white p-5">
              <p className="text-xs text-[#6B7280]">Asistencia acumulada</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-[#111214] tabular-nums">
                {portal.attendancePct}%
              </p>
              <p className="mt-0.5 text-[11px] text-[#166534] inline-flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                <span>Registro actualizado</span>
              </p>
            </div>
          )}

          {portal.includeGrades && (
            <div className="rounded-[24px] border border-[#ECEEF2] bg-white p-5">
              <p className="text-xs text-[#6B7280]">Promedio general</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-[#503BB0] tabular-nums">
                {portal.averageGrade ? formatChileanGrade(portal.averageGrade) : '—'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums">
                {(portal.grades ?? []).length} evaluación(es)
              </p>
            </div>
          )}

          {portal.includeFitness && (
            <div className="rounded-[24px] border border-[#ECEEF2] bg-white p-5 col-span-2 sm:col-span-1">
              <p className="text-xs text-[#6B7280]">Pruebas físicas</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-[#111214] tabular-nums">
                {(portal.fitnessRecords ?? []).length}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">Mediciones registradas</p>
            </div>
          )}
        </section>

        {/* Grades Section */}
        {portal.includeGrades && (portal.grades ?? []).length > 0 && (
          <section className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-[#503BB0]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#111214]">
                Evaluaciones y calificaciones
              </h2>
            </div>
            <div className="divide-y divide-[#F1F2F5]">
              {(portal.grades ?? []).map((g, idx) => (
                <div
                  key={`${g.title}-${idx}`}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#111214]">{g.title}</p>
                    <p className="font-mono text-[11px] text-[#6B7280]">
                      {g.category} · {g.date || 'Sin fecha'}
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#F4F5F7] px-3 py-1 font-mono text-sm font-bold text-[#111214] tabular-nums">
                    {formatChileanGrade(g.score)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Fitness Battery Section */}
        {portal.includeFitness && (portal.fitnessRecords ?? []).length > 0 && (
          <section className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#166534]" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-[#111214]">
                Batería de Pruebas Físicas
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(portal.fitnessRecords ?? []).map((f, idx) => (
                <div
                  key={`${f.testId}-${idx}`}
                  className="rounded-2xl bg-[#FAFBFD] border border-[#ECEEF2] p-3.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-[#111214]">
                      {TEST_LABELS[f.testId] ?? f.testId}
                    </p>
                    <p className="font-mono text-[10px] text-[#6B7280] uppercase">
                      Fase {f.phase} · {f.date}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-base font-bold text-[#111214] tabular-nums">
                      {f.value}
                    </p>
                    <p className="font-mono text-[10px] font-semibold text-[#503BB0] tabular-nums">
                      Nota {formatChileanGrade(f.grade)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Weekly RPE Load Section */}
        {(portal.recentWeeklyLoad ?? []).length > 0 && (
          <section className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#111214]">
              Carga semanal de entrenamiento del grupo (sRPE)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
              {(portal.recentWeeklyLoad ?? []).map((w) => {
                const pct = Math.max(14, Math.round((w.totalLoad / maxLoad) * 100));
                return (
                  <div key={w.weekLabel} className="flex flex-col items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-[#111214] tabular-nums">
                      {w.totalLoad} UA
                    </span>
                    <div className="flex h-24 w-full items-end rounded-xl bg-[#F4F5F7] p-1.5">
                      <div
                        className="w-full rounded-lg bg-[#9884F4]"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-[#525866]">
                      {w.weekLabel} · RPE {w.avgRpe}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Subtle organic discovery banner (hidden on white-label Pro portals with custom branding) */}
        {!portal.institutionSubtitle && !portal.institutionAccentColor && (
          <section className="rounded-[26px] border border-[#E6E8EE] bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#503BB0]">
                PlanEFIcador · BETA
              </p>
              <p className="mt-0.5 font-display text-sm font-bold text-[#111214]">
                ¿Eres profesor de Educación Física o entrenador?
              </p>
              <p className="text-xs text-[#6B7280]">
                Planifica clases MINEDUC, registra pruebas físicas y comparte portales de progreso como este en 1 clic.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-full bg-[#111214] px-4 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] whitespace-nowrap"
            >
              Probar gratis →
            </button>
          </section>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[#8E929B]">
          <span>
            Vista privada de solo lectura · No incluye datos médicos ni observaciones internas.
          </span>
          <button
            type="button"
            onClick={onGoHome}
            className="font-semibold text-[#111214] hover:underline"
          >
            PlanEFIcador (BETA)
          </button>
        </footer>
      </div>
    </div>
  );
};
