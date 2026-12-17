import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CreditCard,
  HeartPulse,
  Lock,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ClientPaymentStatus,
  Course,
  RpeSessionEntry,
  Student,
  StudentHealthProfile,
} from '../types';
import {
  calculateBMI,
  computeCourseBillingSummary,
  computeSessionLoad,
  computeWeeklyRpeLoadSeries,
  normalizePaymentStatus,
} from '../utils/coachManagementLogic';
import { formatExactCLP } from '../utils/paymentLogic';
import { getTodayISO } from '../utils/storage';

interface CoachClientManagementPanelProps {
  course: Course;
  canUseOverloadAlerts: boolean;
  onUpdateCourse: (updatedCourse: Course) => void;
  onOpenPricing: () => void;
}

const PAYMENT_STATUS_META: Record<
  ClientPaymentStatus,
  { label: string; badgeClass: string; next: ClientPaymentStatus }
> = {
  al_dia: {
    label: 'Al día',
    badgeClass: 'bg-[#DCF9E6] text-[#166534]',
    next: 'pendiente',
  },
  pendiente: {
    label: 'Pendiente',
    badgeClass: 'bg-[#FEF3C7] text-[#9A6700]',
    next: 'vencido',
  },
  vencido: {
    label: 'Vencido',
    badgeClass: 'bg-[#FCEEEC] text-[#B84A47]',
    next: 'al_dia',
  },
};

export const CoachClientManagementPanel: React.FC<CoachClientManagementPanelProps> = ({
  course,
  canUseOverloadAlerts,
  onUpdateCourse,
  onOpenPricing,
}) => {
  const [section, setSection] = useState<'pagos' | 'ficha' | 'rpe'>('pagos');
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(
    course.students[0]?.id ?? null
  );
  const [confirmClearHealthId, setConfirmClearHealthId] = useState<string | null>(null);

  // RPE session form
  const [rpeTitle, setRpeTitle] = useState('');
  const [rpeDate, setRpeDate] = useState(getTodayISO());
  const [rpeDuration, setRpeDuration] = useState(60);
  const [rpeValue, setRpeValue] = useState(7);
  const [rpeMesocycle, setRpeMesocycle] = useState('Mesociclo Base');

  const billingSummary = useMemo(
    () => computeCourseBillingSummary(course.students),
    [course.students]
  );

  const weeklySeries = useMemo(
    () => computeWeeklyRpeLoadSeries(course.rpeSessions ?? []),
    [course.rpeSessions]
  );

  const maxWeeklyLoad = useMemo(
    () => Math.max(100, ...weeklySeries.map((b) => b.totalLoad)),
    [weeklySeries]
  );

  const overloadCount = useMemo(
    () => weeklySeries.filter((b) => b.hasOverloadAlert).length,
    [weeklySeries]
  );

  const updateStudent = (studentId: string, updater: (student: Student) => Student) => {
    onUpdateCourse({
      ...course,
      students: course.students.map((s) => (s.id === studentId ? updater(s) : s)),
    });
  };

  const handleMarkPaidToday = (student: Student) => {
    const today = getTodayISO();
    const monthKey = today.slice(0, 7);
    const amountCLP =
      typeof student.monthlyFeeCLP === 'number' && student.monthlyFeeCLP > 0
        ? student.monthlyFeeCLP
        : 25000;
    const record = {
      id: `pay-${Date.now()}`,
      monthKey,
      amountCLP,
      status: 'al_dia' as const,
      paidAt: today,
      note: 'Pago registrado en panel Entrenador',
    };
    updateStudent(student.id, (s) => ({
      ...s,
      monthlyFeeCLP: amountCLP,
      paymentStatus: 'al_dia',
      paymentHistory: [record, ...(s.paymentHistory ?? [])].slice(0, 12),
    }));
  };

  const updateHealthField = (
    studentId: string,
    patch: Partial<StudentHealthProfile>
  ) => {
    updateStudent(studentId, (s) => ({
      ...s,
      healthProfile: {
        ...(s.healthProfile ?? {}),
        ...patch,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleClearHealthProfile = (studentId: string) => {
    updateStudent(studentId, (s) => {
      const { healthProfile: _omit, ...rest } = s;
      return rest;
    });
    setConfirmClearHealthId(null);
  };

  const handleAddRpeSession = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = rpeTitle.trim() || 'Sesión de entrenamiento';
    const entry: RpeSessionEntry = {
      id: `rpe-${Date.now()}`,
      date: rpeDate || getTodayISO(),
      title: cleanTitle,
      durationMinutes: Math.max(10, Math.min(240, Number(rpeDuration) || 60)),
      rpe: Math.max(1, Math.min(10, Number(rpeValue) || 6)),
      mesocycleName: rpeMesocycle.trim() || 'Mesociclo General',
    };
    onUpdateCourse({
      ...course,
      rpeSessions: [entry, ...(course.rpeSessions ?? [])],
    });
    setRpeTitle('');
  };

  const handleDeleteRpeSession = (sessionId: string) => {
    onUpdateCourse({
      ...course,
      rpeSessions: (course.rpeSessions ?? []).filter((s) => s.id !== sessionId),
    });
  };

  return (
    <div className="space-y-5" data-testid="coach-client-management-panel">
      {/* Sub-navigation */}
      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl bg-[#F4F5F7] p-1 w-full sm:w-fit">
        {(
          [
            { id: 'pagos', label: 'Mensualidades y Pagos', icon: CreditCard },
            { id: 'ficha', label: 'Ficha Médica e IMC', icon: HeartPulse },
            { id: 'rpe', label: 'Mesociclos y Carga sRPE', icon: Activity },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`coach-subtab-${tab.id}`}
              onClick={() => setSection(tab.id)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#111214] text-[#E8EE63]'
                  : 'text-[#525866] hover:text-[#111214]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {section === 'pagos' && (
        <div className="space-y-4">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
              <p className="text-[11px] font-medium text-[#6B7280]">Cobrado del mes</p>
              <p className="mt-1 font-display text-xl font-bold text-[#166534] tabular-nums">
                {formatExactCLP(billingSummary.collectedCLP)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums">
                {billingSummary.upToDateCount} al día
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
              <p className="text-[11px] font-medium text-[#6B7280]">Por cobrar</p>
              <p className="mt-1 font-display text-xl font-bold text-[#9A6700] tabular-nums">
                {formatExactCLP(billingSummary.pendingCLP)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums">
                {billingSummary.pendingCount} pendiente(s)
              </p>
            </div>
            <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
              <p className="text-[11px] font-medium text-[#6B7280]">Cuotas vencidas</p>
              <p className="mt-1 font-display text-xl font-bold text-[#B84A47] tabular-nums">
                {billingSummary.overdueCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">Requieren recordatorio</p>
            </div>
            <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
              <p className="text-[11px] font-medium text-[#6B7280]">Total proyectado</p>
              <p className="mt-1 font-display text-xl font-bold text-[#111214] tabular-nums">
                {formatExactCLP(billingSummary.totalExpectedCLP)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280] tabular-nums">
                {course.students.length} clientes / alumnos
              </p>
            </div>
          </div>

          {course.students.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6D9E2] bg-[#F9FAFB] p-6 text-center text-xs text-[#6B7280]">
              Agrega clientes o estudiantes a este grupo para llevar el control de mensualidades.
            </div>
          ) : (
            <div className="overflow-hidden rounded-[24px] border border-[#ECEEF2] bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="bg-[#F6F7F9] text-[#525866]">
                      <th className="py-3 pl-5 pr-3 font-semibold">Cliente / Alumno</th>
                      <th className="py-3 px-3 font-semibold">Mensualidad (CLP)</th>
                      <th className="py-3 px-3 font-semibold">Próx. vencimiento</th>
                      <th className="py-3 px-3 font-semibold">Estado</th>
                      <th className="py-3 pl-3 pr-5 font-semibold text-right">Acción rápida</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F2F5]">
                    {course.students.map((student) => {
                      const status = normalizePaymentStatus(student.paymentStatus);
                      const meta = PAYMENT_STATUS_META[status];
                      return (
                        <tr key={student.id} className="hover:bg-[#FAFAFB]">
                          <td className="py-3 pl-5 pr-3">
                            <p className="font-semibold text-[#111214]">{student.name}</p>
                            {student.paymentHistory && student.paymentHistory.length > 0 && (
                              <p className="font-mono text-[10px] text-[#6B7280]">
                                Último pago: {student.paymentHistory[0].paidAt ?? student.paymentHistory[0].monthKey}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              aria-label={`Mensualidad de ${student.name}`}
                              value={student.monthlyFeeCLP ?? ''}
                              placeholder="25000"
                              onChange={(e) => {
                                const val = e.target.value ? Number(e.target.value) : null;
                                updateStudent(student.id, (s) => ({
                                  ...s,
                                  monthlyFeeCLP: val,
                                }));
                              }}
                              className="min-h-[36px] w-28 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 font-mono text-xs text-[#111214] tabular-nums focus:border-[#111214] focus:bg-white focus:outline-none"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="date"
                              aria-label={`Próximo vencimiento de ${student.name}`}
                              value={student.nextPaymentDue ?? ''}
                              onChange={(e) =>
                                updateStudent(student.id, (s) => ({
                                  ...s,
                                  nextPaymentDue: e.target.value || null,
                                }))
                              }
                              className="min-h-[36px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 font-mono text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() =>
                                updateStudent(student.id, (s) => ({
                                  ...s,
                                  paymentStatus: meta.next,
                                }))
                              }
                              title="Clic para cambiar estado"
                              className={`min-h-[32px] rounded-full px-3 py-1 text-[11px] font-bold transition-opacity hover:opacity-85 ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </button>
                          </td>
                          <td className="py-3 pl-3 pr-5 text-right">
                            <button
                              type="button"
                              onClick={() => handleMarkPaidToday(student)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#111214] px-3 py-1 text-[11px] font-semibold text-[#E8EE63] hover:bg-[#24262C] whitespace-nowrap"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Registrar pago</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'ficha' && (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#BBF7D0] bg-[#ECFDF5] px-4 py-3 text-[11px] text-[#166534]">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong>Protección de datos sensibles (Ley 21.719 · Art. 16 bis):</strong> para registrar peso, estatura, alergias, lesiones o contacto de emergencia debes confirmar consentimiento expreso del titular o apoderado (obligatorio para menores de 16 años). Además, esta ficha <strong>no se guarda en el caché local del navegador</strong> para proteger computadores compartidos de colegios.
            </p>
          </div>

          {course.students.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D6D9E2] bg-[#F9FAFB] p-6 text-center text-xs text-[#6B7280]">
              No hay integrantes en este grupo todavía.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {course.students.map((student) => {
                const hp = student.healthProfile ?? {};
                const hasConsent = hp.consentStatus === 'autorizado';
                const hasAnyHealthData = Boolean(
                  hp.weightKg != null ||
                    hp.heightCm != null ||
                    hp.allergies?.trim() ||
                    hp.injuries?.trim() ||
                    hp.emergencyContact?.trim() ||
                    hp.trainingGoal?.trim()
                );
                const bmi = calculateBMI(hp.weightKg, hp.heightCm);
                const isOpen = expandedStudentId === student.id;
                return (
                  <div
                    key={student.id}
                    className="rounded-2xl border border-[#ECEEF2] bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedStudentId(isOpen ? null : student.id)
                      }
                      className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-left hover:bg-[#FAFBFD]"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-sm font-bold text-[#111214]">
                            {student.name}
                          </p>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              hasConsent
                                ? 'bg-[#DCF9E6] text-[#166534]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            {hasConsent ? 'Consentimiento OK' : 'Sin consentimiento'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#6B7280]">
                          {hp.trainingGoal
                            ? `Objetivo: ${hp.trainingGoal}`
                            : 'Sin objetivo físico registrado'}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        {bmi ? (
                          <span className={`font-mono font-bold tabular-nums ${bmi.toneClass}`}>
                            IMC {bmi.bmi.toFixed(1)} · {bmi.category}
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] text-[#8E929B]">
                            Sin peso/estatura
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-[#503BB0]">
                          {isOpen ? 'Ocultar' : 'Editar ficha'}
                        </span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-[#F1F2F5] bg-[#FAFBFD] p-4 space-y-3.5">
                        {/* Consent Verification Strip */}
                        <div
                          className={`rounded-2xl border p-3.5 space-y-2.5 ${
                            hasConsent
                              ? 'border-[#BBF7D0] bg-[#F4FBF6]'
                              : 'border-[#FDE68A] bg-[#FFFBEB]'
                          }`}
                        >
                          <label className="flex items-start gap-2.5 text-xs font-semibold text-[#111214] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={hasConsent}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                updateHealthField(student.id, {
                                  consentStatus: checked ? 'autorizado' : 'pendiente',
                                  consentRecordedAt: checked
                                    ? new Date().toISOString().slice(0, 10)
                                    : undefined,
                                });
                              }}
                              className="mt-0.5 h-4 w-4 accent-[#166534] shrink-0"
                            />
                            <span>
                              Confirmo contar con consentimiento expreso del{' '}
                              {course.context === 'escolar'
                                ? 'apoderado / representante legal'
                                : 'cliente o apoderado'}{' '}
                              para registrar antecedentes físicos y de salud (Ley 21.719).
                            </span>
                          </label>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                            <input
                              type="text"
                              value={hp.consentHolderName ?? ''}
                              onChange={(e) =>
                                updateHealthField(student.id, {
                                  consentHolderName: e.target.value,
                                })
                              }
                              placeholder="Nombre de quien autoriza (opcional)"
                              className="min-h-[36px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs text-[#111214]"
                            />
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#525866]">
                              <span>
                                {hp.consentRecordedAt
                                  ? `Autorizado el ${hp.consentRecordedAt}`
                                  : 'Campos clínicos bloqueados hasta confirmar consentimiento.'}
                              </span>
                              {hasAnyHealthData && (
                                confirmClearHealthId === student.id ? (
                                  <div className="inline-flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleClearHealthProfile(student.id)}
                                      className="rounded-lg bg-[#B84A47] px-2.5 py-1 text-[10px] font-bold text-white"
                                    >
                                      Confirmar borrado
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmClearHealthId(null)}
                                      className="rounded-lg bg-white border border-[#E5E7EB] px-2 py-1 text-[10px] font-semibold text-[#525866]"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmClearHealthId(student.id)}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B84A47] hover:underline shrink-0"
                                  >
                                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                                    Borrar ficha
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          <div>
                            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#525866]">
                              {!hasConsent && <Lock className="h-3 w-3 text-[#92400E]" aria-hidden="true" />}
                              <span>Peso (kg)</span>
                            </label>
                            <input
                              type="number"
                              min={15}
                              max={250}
                              step={0.1}
                              disabled={!hasConsent}
                              value={hp.weightKg ?? ''}
                              onChange={(e) =>
                                updateHealthField(student.id, {
                                  weightKg: e.target.value ? Number(e.target.value) : null,
                                })
                              }
                              placeholder="Ej. 72.5"
                              className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-mono text-[#111214] tabular-nums disabled:opacity-50 disabled:bg-[#F4F5F7]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#525866]">
                              {!hasConsent && <Lock className="h-3 w-3 text-[#92400E]" aria-hidden="true" />}
                              <span>Estatura (cm)</span>
                            </label>
                            <input
                              type="number"
                              min={80}
                              max={235}
                              step={1}
                              disabled={!hasConsent}
                              value={hp.heightCm ?? ''}
                              onChange={(e) =>
                                updateHealthField(student.id, {
                                  heightCm: e.target.value ? Number(e.target.value) : null,
                                })
                              }
                              placeholder="Ej. 175"
                              className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs font-mono text-[#111214] tabular-nums disabled:opacity-50 disabled:bg-[#F4F5F7]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[#525866]">
                              Objetivo físico / deportivo
                            </label>
                            <input
                              type="text"
                              value={hp.trainingGoal ?? ''}
                              onChange={(e) =>
                                updateHealthField(student.id, { trainingGoal: e.target.value })
                              }
                              placeholder="Ej. Mejorar resistencia 10K / fuerza"
                              className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs text-[#111214]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#525866]">
                              {!hasConsent && <Lock className="h-3 w-3 text-[#92400E]" aria-hidden="true" />}
                              <span>Lesiones o precauciones articulares</span>
                            </label>
                            <input
                              type="text"
                              disabled={!hasConsent}
                              value={hp.injuries ?? ''}
                              onChange={(e) =>
                                updateHealthField(student.id, { injuries: e.target.value })
                              }
                              placeholder="Ej. Esguince tobillo der. 2025"
                              className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs text-[#111214] disabled:opacity-50 disabled:bg-[#F4F5F7]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#525866]">
                              {!hasConsent && <Lock className="h-3 w-3 text-[#92400E]" aria-hidden="true" />}
                              <span>Alergias / condiciones médicas</span>
                            </label>
                            <input
                              type="text"
                              disabled={!hasConsent}
                              value={hp.allergies ?? ''}
                              onChange={(e) =>
                                updateHealthField(student.id, { allergies: e.target.value })
                              }
                              placeholder="Ej. Asma inducida por ejercicio"
                              className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs text-[#111214] disabled:opacity-50 disabled:bg-[#F4F5F7]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-[#525866]">
                              {!hasConsent && <Lock className="h-3 w-3 text-[#92400E]" aria-hidden="true" />}
                              <span>Contacto de emergencia</span>
                            </label>
                            <input
                              type="text"
                              disabled={!hasConsent}
                              value={hp.emergencyContact ?? ''}
                              onChange={(e) =>
                                updateHealthField(student.id, { emergencyContact: e.target.value })
                              }
                              placeholder="Nombre y teléfono"
                              className="min-h-[40px] w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-xs text-[#111214] disabled:opacity-50 disabled:bg-[#F4F5F7]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {section === 'rpe' && (
        <div className="space-y-5">
          {/* Session Logger Form */}
          <form
            onSubmit={handleAddRpeSession}
            className="rounded-2xl border border-[#ECEEF2] bg-white p-4 sm:p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-bold text-[#111214]">
                  Registrar sesión de entrenamiento (sRPE = RPE × minutos)
                </h4>
                <p className="text-[11px] text-[#6B7280]">
                  Carga calculada de esta sesión:{' '}
                  <strong className="font-mono text-[#111214] tabular-nums">
                    {computeSessionLoad(rpeDuration, rpeValue)} UA
                  </strong>
                </p>
              </div>
              {overloadCount > 0 && (
                canUseOverloadAlerts ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCEEEC] px-3 py-1 text-[11px] font-bold text-[#B84A47]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Alerta sobrecarga (&gt;25% semanal)</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenPricing}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-3 py-1 text-[11px] font-bold text-[#E8EE63]"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Alertas sobrecarga en PRO</span>
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <input
                type="date"
                aria-label="Fecha de la sesión"
                value={rpeDate}
                onChange={(e) => setRpeDate(e.target.value)}
                className="min-h-[40px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 font-mono text-xs text-[#111214]"
              />
              <input
                type="text"
                aria-label="Título de la sesión"
                value={rpeTitle}
                onChange={(e) => setRpeTitle(e.target.value)}
                placeholder="Ej. Fuerza explosiva + partidos 4v4"
                className="min-h-[40px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-xs text-[#111214] lg:col-span-2"
              />
              <input
                type="text"
                aria-label="Mesociclo"
                value={rpeMesocycle}
                onChange={(e) => setRpeMesocycle(e.target.value)}
                placeholder="Mesociclo"
                className="min-h-[40px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-xs text-[#111214]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={10}
                  max={240}
                  aria-label="Duración en minutos"
                  value={rpeDuration}
                  onChange={(e) => setRpeDuration(Number(e.target.value) || 45)}
                  placeholder="Min"
                  className="min-h-[40px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 font-mono text-xs text-[#111214] tabular-nums"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  step={0.5}
                  aria-label="RPE 1 a 10"
                  value={rpeValue}
                  onChange={(e) => setRpeValue(Number(e.target.value) || 6)}
                  placeholder="RPE"
                  className="min-h-[40px] rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 font-mono text-xs text-[#111214] tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                data-testid="add-rpe-session-btn"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Guardar sesión sRPE</span>
              </button>
            </div>
          </form>

          {/* Weekly Load Bar Chart */}
          <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-sm font-bold text-[#111214]">
                Carga semanal acumulada (Unidades Arbitrarias sRPE)
              </h4>
              <span className="font-mono text-[11px] text-[#6B7280]">
                Últimas {weeklySeries.length} semana(s)
              </span>
            </div>

            {weeklySeries.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B7280]">
                Registra tu primera sesión arriba para visualizar la evolución de carga semanal.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end pt-2">
                {weeklySeries.map((bucket) => {
                  const pct = Math.max(12, Math.round((bucket.totalLoad / maxWeeklyLoad) * 100));
                  const showAlert = bucket.hasOverloadAlert && canUseOverloadAlerts;
                  return (
                    <div key={bucket.weekKey} className="flex flex-col items-center gap-1.5">
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums ${
                          showAlert ? 'text-[#B84A47]' : 'text-[#111214]'
                        }`}
                      >
                        {bucket.totalLoad}
                      </span>
                      <div className="flex h-28 w-full items-end justify-center rounded-xl bg-[#F4F5F7] p-1.5">
                        <div
                          className={`w-full rounded-lg transition-all ${
                            showAlert ? 'bg-[#F26666]' : 'bg-[#111214]'
                          }`}
                          style={{ height: `${pct}%` }}
                          title={`${bucket.weekLabel}: ${bucket.totalLoad} UA · RPE prom. ${bucket.avgRpe}`}
                        />
                      </div>
                      <span className="font-mono text-[10px] font-semibold text-[#525866]">
                        {bucket.weekLabel}
                      </span>
                      <span className="text-[10px] text-[#6B7280] tabular-nums">
                        RPE {bucket.avgRpe}
                        {bucket.deltaPct !== null && (
                          <span
                            className={
                              showAlert ? ' font-bold text-[#B84A47]' : ' text-[#525866]'
                            }
                          >
                            {' '}
                            ({bucket.deltaPct > 0 ? `+${bucket.deltaPct}%` : `${bucket.deltaPct}%`})
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sessions Log */}
          {(course.rpeSessions ?? []).length > 0 && (
            <div className="rounded-2xl border border-[#ECEEF2] bg-white divide-y divide-[#F1F2F5]">
              {(course.rpeSessions ?? []).slice(0, 12).map((session) => (
                <div
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#111214]">{session.title}</p>
                    <p className="font-mono text-[11px] text-[#6B7280]">
                      {session.date} · {session.mesocycleName || 'General'} · {session.durationMinutes} min × RPE {session.rpe}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-[#111214] tabular-nums">
                      {computeSessionLoad(session.durationMinutes, session.rpe)} UA
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteRpeSession(session.id)}
                      aria-label="Eliminar sesión RPE"
                      className="rounded-lg p-1.5 text-[#8E929B] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
