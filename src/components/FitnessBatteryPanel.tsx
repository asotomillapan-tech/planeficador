import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  CheckCircle2,
  Lock,
  TrendingUp,
} from 'lucide-react';
import type {
  Course,
  FitnessAssessmentRecord,
  FitnessPhase,
  FitnessTestId,
  GradeEntry,
} from '../types';
import {
  FITNESS_PHASE_LABELS,
  FITNESS_TEST_PRESETS,
  computeFitnessEvolutionSummary,
  computeFitnessGrade,
  getFitnessTestPreset,
} from '../utils/fitnessBatteryLogic';
import { getTodayISO } from '../utils/storage';
import { formatChileanGrade } from '../utils/themeTokens';

interface FitnessBatteryPanelProps {
  course: Course;
  canUseFitnessBattery: boolean;
  onUpdateCourse: (course: Course) => void;
  onOpenPricing?: () => void;
  onNotify?: (msg: string) => void;
}

export const FitnessBatteryPanel: React.FC<FitnessBatteryPanelProps> = ({
  course,
  canUseFitnessBattery,
  onUpdateCourse,
  onOpenPricing,
  onNotify,
}) => {
  const [selectedTestId, setSelectedTestId] = useState<FitnessTestId>('course_navette');
  const [selectedPhase, setSelectedPhase] = useState<FitnessPhase>('diagnostica');
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});

  const preset = useMemo(() => getFitnessTestPreset(selectedTestId), [selectedTestId]);
  const records = course.fitnessAssessments ?? [];

  const evolution = useMemo(
    () => computeFitnessEvolutionSummary(course.students, records, selectedTestId),
    [course.students, records, selectedTestId]
  );

  // Map existing record for active test + phase
  const existingForActive = useMemo(() => {
    const map = new Map<string, FitnessAssessmentRecord>();
    for (const r of records) {
      if (r.testId === selectedTestId && r.phase === selectedPhase) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [records, selectedTestId, selectedPhase]);

  if (!canUseFitnessBattery) {
    return (
      <section
        data-testid="fitness-battery-locked"
        className="rounded-[26px] border border-[#E6E8EE] bg-white p-7 sm:p-9 space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <p className="font-mono text-[11px] font-semibold text-[#503BB0]">
              Exclusivo Plan PRO
            </p>
            <h3 className="font-display text-xl font-bold text-[#111214]">
              Batería de Pruebas Físicas y Evaluación en Terreno
            </h3>
            <p className="text-sm text-[#525866] leading-relaxed">
              Registra marcas reales en cancha (Course Navette, 50m velocidad, Salto largo, Abdominales 60s, Flexibilidad y Circuitos OA) con conversión automática a nota 1,0–7,0 y comparativa diagnóstica vs. final por estudiante.
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          {[
            { title: '6 protocolos listos', desc: 'Navette, 50m, Salto largo, Abdominales, Flexibilidad y Circuito OA.' },
            { title: 'Nota chilena 1,0–7,0', desc: 'Cálculo instantáneo y traspaso en 1 clic al libro del curso.' },
            { title: 'Progresión real', desc: 'Compara Diagnóstica vs. Final por estudiante y promedio del curso.' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl bg-[#F6F7F9] p-4">
              <p className="font-semibold text-[#111214]">{item.title}</p>
              <p className="mt-1 text-[#6B7280]">{item.desc}</p>
            </div>
          ))}
        </div>

        {onOpenPricing && (
          <button
            type="button"
            onClick={onOpenPricing}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#111214] px-6 py-2.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] transition-colors whitespace-nowrap"
          >
            <span>Activar Plan PRO</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </section>
    );
  }

  const handleSaveMeasurement = (studentId: string) => {
    const rawStr = (draftValues[studentId] ?? '').replace(',', '.').trim();
    if (!rawStr) return;
    const numeric = Number(rawStr);
    if (!Number.isFinite(numeric)) return;

    const grade = computeFitnessGrade(selectedTestId, numeric);
    const today = getTodayISO();
    const existing = existingForActive.get(studentId);
    const nextRecord: FitnessAssessmentRecord = {
      id: existing?.id ?? `fit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      studentId,
      testId: selectedTestId,
      phase: selectedPhase,
      value: Math.round(numeric * 100) / 100,
      grade,
      date: today,
    };

    const nextRecords = existing
      ? records.map((r) => (r.id === existing.id ? nextRecord : r))
      : [...records, nextRecord];

    onUpdateCourse({
      ...course,
      fitnessAssessments: nextRecords,
    });
    setDraftValues((prev) => {
      const next = { ...prev };
      delete next[studentId];
      return next;
    });
    onNotify?.(`Marca guardada (${nextRecord.value} ${preset.unit} → Nota ${formatChileanGrade(grade)}).`);
  };

  const handlePushGradesToGradebook = () => {
    if (existingForActive.size === 0) return;
    const label = `${preset.shortName} (${FITNESS_PHASE_LABELS[selectedPhase]})`;
    const today = getTodayISO();
    let pushed = 0;

    const updatedStudents = course.students.map((st) => {
      const rec = existingForActive.get(st.id);
      if (!rec) return st;
      pushed += 1;
      const alreadyIdx = st.grades.findIndex((g) => g.title === label);
      const entry: GradeEntry = {
        id: alreadyIdx >= 0 ? st.grades[alreadyIdx].id : `gr-fit-${Date.now()}-${st.id.slice(-4)}`,
        title: label,
        score: rec.grade,
        date: today,
        category: 'Test Físico',
      };
      const nextGrades =
        alreadyIdx >= 0
          ? st.grades.map((g, i) => (i === alreadyIdx ? entry : g))
          : [...st.grades, entry];
      return { ...st, grades: nextGrades };
    });

    onUpdateCourse({ ...course, students: updatedStudents });
    onNotify?.(`${pushed} calificaciones de ${label} pasadas al libro del curso.`);
  };

  return (
    <div className="space-y-5" data-testid="fitness-battery-panel">
      {/* Test Selector + Phase Selector */}
      <section className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#111214]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#111214]">
                Batería de Pruebas Físicas · {course.name}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#6B7280]">{preset.protocolSummary}</p>
          </div>

          <div className="inline-flex w-fit items-center rounded-2xl bg-[#F4F5F7] p-1">
            {(['diagnostica', 'intermedia', 'final'] as FitnessPhase[]).map((phase) => (
              <button
                key={phase}
                type="button"
                onClick={() => setSelectedPhase(phase)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedPhase === phase
                    ? 'bg-[#111214] text-white'
                    : 'text-[#6B7280] hover:text-[#111214]'
                }`}
              >
                {FITNESS_PHASE_LABELS[phase]}
              </button>
            ))}
          </div>
        </div>

        {/* 6 Protocol Buttons */}
        <div className="flex flex-wrap gap-2">
          {FITNESS_TEST_PRESETS.map((t) => {
            const active = t.id === selectedTestId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTestId(t.id)}
                className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#111214] bg-[#111214] text-[#E8EE63]'
                    : 'border-[#ECEEF2] bg-[#F8F9FB] text-[#374151] hover:border-[#111214]/30'
                }`}
              >
                {t.shortName} ({t.unit})
              </button>
            );
          })}
        </div>

        {/* Benchmark strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F6F7F9] px-4 py-2.5 text-xs text-[#525866]">
          <span>
            Escala automática 1,0–7,0 · Nota 4,0 desde{' '}
            <strong className="font-mono text-[#111214]">
              {preset.passingBenchmark} {preset.unit}
            </strong>{' '}
            · Nota 7,0 en{' '}
            <strong className="font-mono text-[#111214]">
              {preset.maxBenchmark} {preset.unit}
            </strong>
          </span>

          <button
            type="button"
            disabled={existingForActive.size === 0}
            onClick={handlePushGradesToGradebook}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-semibold text-[#E8EE63] hover:bg-[#26282E] disabled:opacity-40 whitespace-nowrap"
          >
            <Award className="h-3.5 w-3.5" aria-hidden="true" />
            Pasar {existingForActive.size} notas al libro
          </button>
        </div>
      </section>

      {/* Course Evolution KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
          <p className="text-xs text-[#6B7280]">Promedio Diagnóstica</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#111214] tabular-nums">
            {evolution.avgDiagnostic !== null
              ? `${evolution.avgDiagnostic} ${preset.unit}`
              : 'Sin registros'}
          </p>
          {evolution.avgDiagnosticGrade !== null && (
            <p className="mt-0.5 font-mono text-xs text-[#6B7280] tabular-nums">
              Nota media {formatChileanGrade(evolution.avgDiagnosticGrade)}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
          <p className="text-xs text-[#6B7280]">Promedio Final / Intermedia</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#111214] tabular-nums">
            {evolution.avgFinal !== null ? `${evolution.avgFinal} ${preset.unit}` : 'Sin registros'}
          </p>
          {evolution.avgFinalGrade !== null && (
            <p className="mt-0.5 font-mono text-xs text-[#166534] tabular-nums">
              Nota media {formatChileanGrade(evolution.avgFinalGrade)}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4">
          <p className="text-xs text-[#6B7280]">Estudiantes con mejora real</p>
          <p className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-[#111214] tabular-nums">
            <TrendingUp className="h-5 w-5 text-[#166534]" aria-hidden="true" />
            {evolution.comparedCount > 0
              ? `${evolution.improvedCount} / ${evolution.comparedCount}`
              : '—'}
          </p>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Compara Diagnóstica vs. Final automáticamente
          </p>
        </div>
      </div>

      {/* Field Entry & Evolution Table */}
      <section className="overflow-x-auto rounded-[26px] border border-[#ECEEF2] bg-white">
        {course.students.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#6B7280]">
            Agrega o importa estudiantes en la pestaña Estudiantes para registrar marcas en terreno.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#ECEEF2] bg-[#FAFBFD] text-[11px] font-semibold text-[#6B7280]">
                <th className="px-4 py-3">Estudiante</th>
                <th className="px-4 py-3">
                  Marca {FITNESS_PHASE_LABELS[selectedPhase]} ({preset.unit})
                </th>
                <th className="px-4 py-3">Nota calculada</th>
                <th className="px-4 py-3">Diagnóstica → Final</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F2F5]">
              {evolution.rows.map((row) => {
                const currentRec = existingForActive.get(row.studentId);
                const draftVal = draftValues[row.studentId] ?? (currentRec ? String(currentRec.value) : '');
                const parsedNum = Number(draftVal.replace(',', '.'));
                const previewGrade =
                  draftVal.trim() !== '' && Number.isFinite(parsedNum)
                    ? computeFitnessGrade(selectedTestId, parsedNum)
                    : currentRec?.grade ?? null;

                return (
                  <tr key={row.studentId} className="hover:bg-[#FAFBFD]">
                    <td className="px-4 py-3 font-semibold text-[#111214]">{row.studentName}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={draftVal}
                          placeholder={preset.placeholder}
                          onChange={(e) =>
                            setDraftValues((prev) => ({ ...prev, [row.studentId]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveMeasurement(row.studentId);
                            }
                          }}
                          className="w-24 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-2.5 py-1.5 font-mono text-xs text-[#111214] tabular-nums focus:border-[#111214] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveMeasurement(row.studentId)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#111214] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3 w-3 text-[#E8EE63]" aria-hidden="true" />
                          Guardar
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">
                      {previewGrade !== null ? (
                        <span
                          className={
                            previewGrade >= 4.0 ? 'text-[#166534]' : 'text-[#B84A47]'
                          }
                        >
                          {formatChileanGrade(previewGrade)}
                        </span>
                      ) : (
                        <span className="text-[#9CA3AF]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] tabular-nums">
                      {row.diagnosticValue !== null || row.finalValue !== null ? (
                        <div className="flex items-center gap-2">
                          <span className="text-[#6B7280]">
                            {row.diagnosticValue !== null ? `${row.diagnosticValue}` : '—'}
                          </span>
                          <span aria-hidden="true" className="text-[#9CA3AF]">→</span>
                          <span className="font-semibold text-[#111214]">
                            {row.finalValue !== null ? `${row.finalValue} ${preset.unit}` : '—'}
                          </span>
                          {row.deltaValue !== null && (
                            <span
                              className={`font-semibold ${
                                row.improved ? 'text-[#166534]' : 'text-[#B84A47]'
                              }`}
                            >
                              ({row.deltaValue > 0 ? `+${row.deltaValue}` : row.deltaValue})
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#9CA3AF]">Sin comparativa</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
};
