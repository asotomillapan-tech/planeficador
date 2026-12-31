import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Lock,
  MessageCircle,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { Course, ProgressShareLinkSummary, Student } from '../types';
import { calculateStudentAverage } from '../utils/curriculumLogic';
import {
  buildWhatsappProgressMessage,
  computeWeeklyRpeLoadSeries,
} from '../utils/coachManagementLogic';
import {
  createProgressShareLink,
  listMyProgressLinks,
  revokeProgressShareLink,
} from '../services/progressPortalClient';
import {
  formatPortalDisplayIdentity,
  resolveStudentPublicCode,
} from '../utils/studentPrivacyLogic';

interface ProgressPortalShareModalProps {
  course: Course;
  student: Student;
  canUseClientPortal: boolean;
  maxClientPortals: number;
  onOpenPricing: () => void;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export const ProgressPortalShareModal: React.FC<ProgressPortalShareModalProps> = ({
  course,
  student,
  canUseClientPortal,
  maxClientPortals,
  onOpenPricing,
  onClose,
  onNotify,
}) => {
  const [includeAttendance, setIncludeAttendance] = useState(true);
  const [includeGrades, setIncludeGrades] = useState(true);
  const [includeFitness, setIncludeFitness] = useState(true);
  const [pseudonymizeName, setPseudonymizeName] = useState(course.context === 'escolar');
  const [expiresInDays, setExpiresInDays] = useState<30 | 90 | 180>(30);
  const [optionalPin, setOptionalPin] = useState('');
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [creating, setCreating] = useState(false);
  const [revokingToken, setRevokingToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allLinks, setAllLinks] = useState<ProgressShareLinkSummary[]>([]);
  const [freshLinkUrl, setFreshLinkUrl] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const studentPublicCode = useMemo(
    () => resolveStudentPublicCode(student, course.context),
    [student, course.context]
  );
  const portalDisplayIdentity = useMemo(
    () => formatPortalDisplayIdentity(student, course.context, pseudonymizeName),
    [student, course.context, pseudonymizeName]
  );

  const studentLinks = useMemo(
    () =>
      allLinks.filter(
        (l) => l.courseId === course.id && l.studentId === student.id
      ),
    [allLinks, course.id, student.id]
  );

  const activeCount = allLinks.length;
  const isUnlimitedPortals = maxClientPortals >= 999;

  const studentFitnessRecords = useMemo(
    () => (course.fitnessAssessments ?? []).filter((f) => f.studentId === student.id),
    [course.fitnessAssessments, student.id]
  );

  useEffect(() => {
    if (!canUseClientPortal) return;
    let mounted = true;
    setLoadingLinks(true);
    listMyProgressLinks()
      .then((links) => {
        if (mounted) setAllLinks(links);
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar los enlaces.');
        }
      })
      .finally(() => {
        if (mounted) setLoadingLinks(false);
      });
    return () => {
      mounted = false;
    };
  }, [canUseClientPortal]);

  const buildFullUrl = (tokenOrUrl: string): string => {
    if (tokenOrUrl.startsWith('http://') || tokenOrUrl.startsWith('https://')) {
      return tokenOrUrl;
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const path = tokenOrUrl.startsWith('/') ? tokenOrUrl : `/progreso/${tokenOrUrl}`;
    return `${origin}${path}`;
  };

  const handleCreate = async () => {
    setError(null);
    const cleanPin = optionalPin.replace(/\D/g, '').slice(0, 6);
    if (cleanPin && cleanPin.length < 4) {
      setError('Si usas PIN de acceso, ingresa entre 4 y 6 dígitos numéricos.');
      return;
    }
    setCreating(true);
    try {
      const avgGrade = calculateStudentAverage(student.grades);
      const rpeSeries = computeWeeklyRpeLoadSeries(course.rpeSessions ?? []).slice(-4);
      const result = await createProgressShareLink({
        courseId: course.id,
        studentId: student.id,
        studentName: portalDisplayIdentity,
        courseName: course.name,
        includeAttendance,
        includeGrades,
        includeFitness,
        expiresInDays,
        pin: cleanPin || undefined,
        snapshot: {
          attendancePct: includeAttendance ? student.attendancePct : undefined,
          averageGrade: includeGrades ? avgGrade : undefined,
          grades: includeGrades
            ? student.grades.map((g) => ({
                title: g.title,
                score: g.score,
                date: g.date,
                category: g.category,
              }))
            : [],
          fitnessRecords: includeFitness
            ? studentFitnessRecords.map((f) => ({
                testId: f.testId,
                phase: f.phase,
                value: f.value,
                grade: f.grade,
                date: f.date,
              }))
            : [],
          recentWeeklyLoad: rpeSeries.map((b) => ({
            weekLabel: b.weekLabel,
            totalLoad: b.totalLoad,
            avgRpe: b.avgRpe,
            sessionsCount: b.sessionsCount,
          })),
        },
      });
      const fullUrl = buildFullUrl(result.portalUrl || result.link.token);
      setFreshLinkUrl(fullUrl);
      setAllLinks((prev) => [result.link, ...prev]);
      onNotify?.(`Portal privado creado para ${student.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar el enlace.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (url: string, key: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(key);
      window.setTimeout(() => setCopiedToken(null), 2000);
      onNotify?.('Enlace de progreso copiado al portapapeles.');
    } catch {
      setError('No se pudo copiar automáticamente. Selecciona el enlace manualmente.');
    }
  };

  const handleRevoke = async (token: string) => {
    setRevokingToken(token);
    setError(null);
    try {
      await revokeProgressShareLink(token);
      setAllLinks((prev) => prev.filter((l) => l.token !== token));
      if (freshLinkUrl?.includes(token)) {
        setFreshLinkUrl(null);
      }
      onNotify?.('Enlace de progreso revocado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo revocar el enlace.');
    } finally {
      setRevokingToken(null);
    }
  };

  const latestActiveUrl = freshLinkUrl || (studentLinks[0] ? buildFullUrl(studentLinks[0].token) : null);
  const whatsappHref = latestActiveUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        buildWhatsappProgressMessage({
          studentName: portalDisplayIdentity,
          courseName: course.name,
          portalUrl: latestActiveUrl,
        })
      )}`
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Portal privado de progreso de ${student.name}`}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F0F0F]/50 backdrop-blur-[2px] p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-6 shadow-[0_24px_60px_rgba(17,18,20,0.22)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#3B5200]">
              <Link2 className="h-3 w-3" aria-hidden="true" />
              Portal Privado · Solo Lectura
            </span>
            <h2 className="mt-1.5 font-display text-lg font-bold text-[#0F0F0F]">
              {student.name}
            </h2>
            <p className="text-xs text-[#808080]">
              {course.name} · Código personal{' '}
              <span className="font-mono font-semibold text-[#3B5200]">{studentPublicCode}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5] shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!canUseClientPortal ? (
          <div className="mt-5 rounded-3xl border border-[#E5E5E5] bg-[#FAFAFA] p-5 space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#C7FF2E] text-[#0F0F0F] shrink-0">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F0F0F]">
                  Disponible en Plan Entrenador y Pro
                </h3>
                <p className="text-xs text-[#808080]">
                  Genera un enlace privado de solo lectura para compartir asistencia, marcas físicas y evolución por WhatsApp con clientes o apoderados.
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs text-[#525252]">
              <li>• Plan Entrenador: hasta 30 portales privados activos simultáneos.</li>
              <li>• Plan Pro: portales ilimitados con tu logo institucional.</li>
              <li>• Nunca expone datos médicos sensibles, RUT ni mensualidades.</li>
            </ul>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPricing();
              }}
              className="w-full min-h-[44px] rounded-2xl bg-[#0F0F0F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2E2E2E]"
            >
              Ver Planes Entrenador y Pro
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Privacy Guarantee */}
            <div className="flex items-start gap-2.5 rounded-2xl bg-[#F2FFCC] border border-[#D9F59E] px-3.5 py-2.5 text-[11px] text-[#3B5200]">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Por privacidad, este enlace <strong>nunca</strong> incluye lesiones, antecedentes médicos, IMC, RUT ni estado de pagos. Puedes revocarlo en cualquier momento.
              </p>
            </div>

            {/* Quota Pill */}
            <div className="flex items-center justify-between text-xs text-[#808080]">
              <span>Enlaces activos en tu cuenta</span>
              <span className="font-mono font-semibold text-[#0F0F0F] tabular-nums">
                {isUnlimitedPortals ? `${activeCount} / Ilimitados` : `${activeCount} / ${maxClientPortals}`}
              </span>
            </div>

            {/* Visibility Toggles */}
            <div className="rounded-2xl bg-[#F4F4F4] p-3.5 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#808080]">
                ¿Qué verá el cliente o apoderado?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#0F0F0F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeAttendance}
                    onChange={(e) => setIncludeAttendance(e.target.checked)}
                    className="h-4 w-4 accent-[#0F0F0F]"
                  />
                  Asistencia
                </label>
                <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#0F0F0F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeGrades}
                    onChange={(e) => setIncludeGrades(e.target.checked)}
                    className="h-4 w-4 accent-[#0F0F0F]"
                  />
                  Notas ({student.grades.length})
                </label>
                <label className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-medium text-[#0F0F0F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeFitness}
                    onChange={(e) => setIncludeFitness(e.target.checked)}
                    className="h-4 w-4 accent-[#0F0F0F]"
                  />
                  Pruebas ({studentFitnessRecords.length})
                </label>
              </div>
              <label className="mt-1 flex items-start gap-2 rounded-xl border border-[#E5E5E5] bg-[#F2FFCC] px-3 py-2 text-[11px] font-medium text-[#3B5200] cursor-pointer">
                <input
                  type="checkbox"
                  checked={pseudonymizeName}
                  onChange={(e) => setPseudonymizeName(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#3B5200] shrink-0"
                />
                <span>
                  Mostrar solo <strong>Código Personal ({studentPublicCode})</strong> en vez del nombre completo (recomendado para menores de edad · Ley 21.719).
                </span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div>
                  <label
                    htmlFor="portal-expiry-select"
                    className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#808080]"
                  >
                    Vigencia del enlace
                  </label>
                  <select
                    id="portal-expiry-select"
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(Number(e.target.value) as 30 | 90 | 180)}
                    className="min-h-[38px] w-full rounded-xl border border-[#E5E5E5] bg-white px-3 text-xs font-medium text-[#0F0F0F]"
                  >
                    <option value={30}>30 días (Recomendado)</option>
                    <option value={90}>90 días (Trimestral)</option>
                    <option value={180}>180 días (Semestral)</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="portal-pin-input"
                    className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#808080]"
                  >
                    PIN de acceso opcional (4–6 dígitos)
                  </label>
                  <input
                    id="portal-pin-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={optionalPin}
                    onChange={(e) => setOptionalPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Ej. 4821 (dejar vacío sin PIN)"
                    className="min-h-[38px] w-full rounded-xl border border-[#E5E5E5] bg-white px-3 font-mono text-xs text-[#0F0F0F]"
                  />
                </div>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-[#FCEEEC] px-3.5 py-2.5 text-xs font-medium text-[#B84A47]">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0F0F0F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#2E2E2E] disabled:opacity-60"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Link2 className="h-4 w-4 text-[#C7FF2E]" aria-hidden="true" />
              )}
              <span>{studentLinks.length > 0 ? 'Generar nuevo enlace actualizado' : 'Crear enlace privado de progreso'}</span>
            </button>

            {/* Quick Share Panel for latest link */}
            {latestActiveUrl && (
              <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3.5 space-y-2.5">
                <p className="text-[11px] font-semibold text-[#0F0F0F]">
                  Enlace listo para compartir
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={latestActiveUrl}
                    aria-label="URL del portal privado"
                    className="flex-1 min-w-0 rounded-xl border border-[#E5E5E5] bg-white px-3 py-2 font-mono text-[11px] text-[#2E2E2E]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy(latestActiveUrl, 'latest')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F0F0F] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2E] shrink-0 whitespace-nowrap"
                  >
                    {copiedToken === 'latest' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#C7FF2E]" aria-hidden="true" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C7FF2E] px-4 py-2 text-xs font-bold text-[#0F0F0F] hover:bg-[#B8F01D] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      Enviar por WhatsApp
                    </a>
                  )}
                  <a
                    href={latestActiveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-semibold text-[#0F0F0F] hover:border-[#0F0F0F] transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    Abrir vista previa
                  </a>
                </div>
              </div>
            )}

            {/* Existing active links for this student */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#808080]">
                Enlaces activos de {student.name} ({studentLinks.length})
              </p>
              {loadingLinks ? (
                <div className="flex items-center gap-2 py-3 text-xs text-[#808080]">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Cargando enlaces...
                </div>
              ) : studentLinks.length === 0 ? (
                <p className="text-xs text-[#808080]">
                  Aún no hay enlaces activos para este perfil.
                </p>
              ) : (
                <div className="space-y-2">
                  {studentLinks.map((link) => {
                    const url = buildFullUrl(link.token);
                    return (
                      <div
                        key={link.token}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F4F4] px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-mono text-[11px] font-semibold text-[#0F0F0F] truncate">
                              /progreso/{link.token.slice(0, 10)}…
                            </p>
                            {link.hasPin && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#F4F4F4] px-1.5 py-0.5 text-[9px] font-bold text-[#3B5200] shrink-0">
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                PIN
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-[#808080] tabular-nums">
                            Creado {link.createdAt.slice(0, 10)}
                            {link.expiresAt ? ` · Válido hasta ${link.expiresAt.slice(0, 10)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopy(url, link.token)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-semibold text-[#0F0F0F] border border-[#E5E5E5]"
                          >
                            {copiedToken === link.token ? <Check className="h-3 w-3 text-[#3B5200]" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedToken === link.token ? 'Listo' : 'Copiar'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={revokingToken === link.token}
                            onClick={() => void handleRevoke(link.token)}
                            aria-label="Revocar enlace"
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FCEEEC] px-2.5 text-[11px] font-semibold text-[#B84A47] hover:brightness-95"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Revocar</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
