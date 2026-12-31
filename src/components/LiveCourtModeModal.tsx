import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Course, LessonPlan } from '../types';
import {
  applyDailyAttendanceToCourse,
  computeCourtBlocks,
  formatClockMMSS,
} from '../utils/courtModeLogic';
import { getTodayISO } from '../utils/storage';

interface LiveCourtModeModalProps {
  open: boolean;
  plan: LessonPlan;
  courses: Course[];
  onClose: () => void;
  onUpdateCourse: (course: Course) => void;
}

function playWhistleTone(kind: 'short' | 'double' | 'rest') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const beep = (startOffset: number, freq: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.18, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };

    if (kind === 'double') {
      beep(0, 1180, 0.16);
      beep(0.22, 1380, 0.24);
    } else if (kind === 'rest') {
      beep(0, 620, 0.25);
    } else {
      beep(0, 1040, 0.18);
    }
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore audio context restrictions
  }
}

export const LiveCourtModeModal: React.FC<LiveCourtModeModalProps> = ({
  open,
  plan,
  courses,
  onClose,
  onUpdateCourse,
}) => {
  const blocks = useMemo(() => computeCourtBlocks(plan), [plan]);
  const [activeBlockIdx, setActiveBlockIdx] = useState(0);
  const [blockSecondsLeft, setBlockSecondsLeft] = useState(() => blocks[0].minutes * 60);
  const [blockRunning, setBlockRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sideTool, setSideTool] = useState<'intervals' | 'attendance'>('intervals');

  // Interval / Tabata timer
  const [workSecs, setWorkSecs] = useState(40);
  const [restSecs, setRestSecs] = useState(20);
  const [totalRounds, setTotalRounds] = useState(6);
  const [currentRound, setCurrentRound] = useState(1);
  const [intervalPhase, setIntervalPhase] = useState<'work' | 'rest'>('work');
  const [intervalSecondsLeft, setIntervalSecondsLeft] = useState(40);
  const [intervalRunning, setIntervalRunning] = useState(false);

  // Quick 1-tap attendance
  const todayISO = getTodayISO();
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    () => plan.courseId || courses[0]?.id || ''
  );
  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null,
    [courses, selectedCourseId]
  );
  const [presentIds, setPresentIds] = useState<string[]>([]);
  const [attendanceSavedToast, setAttendanceSavedToast] = useState(false);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  // Reset block timer when modal opens or plan changes
  useEffect(() => {
    if (!open) {
      setBlockRunning(false);
      setIntervalRunning(false);
      return;
    }
    setActiveBlockIdx(0);
    setBlockSecondsLeft(blocks[0].minutes * 60);
    setBlockRunning(false);
    setSelectedCourseId(plan.courseId || courses[0]?.id || '');
  }, [open, plan.id, plan.courseId, blocks, courses]);

  // Hydrate today's attendance checklist when course changes
  useEffect(() => {
    if (!selectedCourse) {
      setPresentIds([]);
      return;
    }
    const existing = selectedCourse.attendanceSessions?.[todayISO];
    if (existing) {
      setPresentIds(existing);
    } else {
      // Default everyone present so teacher only taps absences in 1 second on court
      setPresentIds(selectedCourse.students.map((s) => s.id));
    }
  }, [selectedCourse, todayISO]);

  // Main lesson block countdown tick
  useEffect(() => {
    if (!open || !blockRunning) return;
    const timer = window.setInterval(() => {
      setBlockSecondsLeft((prev) => {
        if (prev <= 1) {
          if (soundRef.current) playWhistleTone('double');
          setBlockRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, blockRunning]);

  // Interval / Tabata countdown tick
  useEffect(() => {
    if (!open || !intervalRunning) return;
    const timer = window.setInterval(() => {
      setIntervalSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        if (intervalPhase === 'work') {
          if (currentRound >= totalRounds) {
            if (soundRef.current) playWhistleTone('double');
            setIntervalRunning(false);
            return 0;
          }
          if (soundRef.current) playWhistleTone('rest');
          setIntervalPhase('rest');
          return restSecs;
        } else {
          if (soundRef.current) playWhistleTone('short');
          setCurrentRound((r) => r + 1);
          setIntervalPhase('work');
          return workSecs;
        }
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, intervalRunning, intervalPhase, currentRound, totalRounds, workSecs, restSecs]);

  if (!open) return null;

  const activeBlock = blocks[activeBlockIdx] ?? blocks[0];
  const activeBlockTotalSeconds = Math.max(60, activeBlock.minutes * 60);
  const blockProgressPct = Math.min(
    100,
    Math.max(0, Math.round(((activeBlockTotalSeconds - blockSecondsLeft) / activeBlockTotalSeconds) * 100))
  );

  const selectBlock = (idx: number) => {
    setActiveBlockIdx(idx);
    setBlockSecondsLeft(blocks[idx].minutes * 60);
    setBlockRunning(false);
  };

  const applyIntervalPreset = (work: number, rest: number, rounds: number) => {
    setWorkSecs(work);
    setRestSecs(rest);
    setTotalRounds(rounds);
    setCurrentRound(1);
    setIntervalPhase('work');
    setIntervalSecondsLeft(work);
    setIntervalRunning(false);
  };

  const toggleStudentPresent = (studentId: string) => {
    setPresentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const handleSaveAttendance = () => {
    if (!selectedCourse) return;
    const updated = applyDailyAttendanceToCourse(selectedCourse, todayISO, presentIds);
    onUpdateCourse(updated);
    setAttendanceSavedToast(true);
    window.setTimeout(() => setAttendanceSavedToast(false), 2600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Clase en Cancha"
      data-testid="live-court-mode-modal"
      className="fixed inset-0 z-50 flex flex-col bg-[#0F0F0F] text-white overflow-y-auto"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-white/10 bg-[#0F0F0F]/95 px-4 py-3.5 sm:px-6 backdrop-blur-md">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#C7FF2E]">
            <span>MODO CLASE EN CANCHA</span>
            <span aria-hidden="true">·</span>
            <span className="text-white/70">{plan.level}</span>
            {plan.oaCodes[0] && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-white/70">{plan.oaCodes[0]}</span>
              </>
            )}
          </div>
          <h2 className="truncate font-display text-base sm:text-lg font-bold text-white">
            {plan.title || 'Sesión práctica en curso'}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playWhistleTone('short');
            }}
            aria-label={soundEnabled ? 'Silenciar alertas sonoras' : 'Activar alertas sonoras'}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              soundEnabled
                ? 'bg-white/10 text-white hover:bg-white/20'
                : 'bg-white/5 text-white/50 hover:bg-white/10'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#C7FF2E]" aria-hidden="true" />
            ) : (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'Silbato activo' : 'Silenciado'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white text-[#0F0F0F] px-4 text-xs font-bold hover:bg-[#C7FF2E] hover:text-[#0F0F0F] transition-colors whitespace-nowrap"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Salir</span>
          </button>
        </div>
      </header>

      {/* Main High-Contrast Grid */}
      <div className="mx-auto grid w-full max-w-[1360px] flex-1 grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-12">
        {/* LEFT: Lesson Blocks + Master Countdown */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          {/* Block Switcher */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white/[0.05] p-1.5">
            {blocks.map((b, idx) => {
              const active = idx === activeBlockIdx;
              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => selectBlock(idx)}
                  className={`rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <p className="text-[11px] font-bold uppercase tracking-wide truncate">
                    {b.key}
                  </p>
                  <p
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      active ? 'text-white/80' : 'text-white/50'
                    }`}
                  >
                    {b.minutes} min
                  </p>
                </button>
              );
            })}
          </div>

          {/* Master Clock Card */}
          <div className="rounded-[28px] border border-white/10 bg-[#1B1B1B] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#C7FF2E]">{activeBlock.label}</span>
              <span className="font-mono text-xs text-white/60 tabular-nums">
                Bloque {activeBlockIdx + 1} de {blocks.length} · {blockProgressPct}% transcurrido
              </span>
            </div>

            <div className="my-5 flex flex-col items-center justify-center sm:flex-row sm:justify-between gap-5">
              <div
                data-testid="court-block-clock"
                className={`font-mono text-6xl sm:text-7xl font-bold tracking-tight tabular-nums ${
                  blockSecondsLeft === 0
                    ? 'text-[#F26666]'
                    : blockSecondsLeft <= 60
                    ? 'text-[#C7FF2E]'
                    : 'text-white'
                }`}
              >
                {formatClockMMSS(blockSecondsLeft)}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!blockRunning && soundEnabled) playWhistleTone('short');
                    setBlockRunning((r) => !r);
                  }}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#C7FF2E] px-6 py-3 text-sm font-bold text-[#0F0F0F] hover:bg-[#B8F01D] transition-colors whitespace-nowrap"
                >
                  {blockRunning ? (
                    <>
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      Pausar
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" aria-hidden="true" />
                      {blockSecondsLeft === activeBlockTotalSeconds ? 'Iniciar bloque' : 'Continuar'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setBlockSecondsLeft((s) => s + 60)}
                  className="inline-flex min-h-[48px] items-center gap-1 rounded-full bg-white/10 px-4 py-3 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  1 min
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBlockRunning(false);
                    setBlockSecondsLeft(activeBlock.minutes * 60);
                  }}
                  aria-label="Reiniciar temporizador del bloque"
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>

                {activeBlockIdx < blocks.length - 1 && (
                  <button
                    type="button"
                    onClick={() => selectBlock(activeBlockIdx + 1)}
                    aria-label="Siguiente bloque"
                    className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full bg-white/10 px-4 py-3 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                  >
                    <span>Siguiente</span>
                    <SkipForward className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#C7FF2E] transition-all duration-300"
                style={{ width: `${blockProgressPct}%` }}
              />
            </div>

            {/* Active Block Content */}
            <div className="mt-6 space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-white/55">
                  Desarrollo en cancha
                </p>
                <p className="mt-2 whitespace-pre-wrap text-base sm:text-lg leading-relaxed text-white/95">
                  {activeBlock.content}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-3 border-t border-white/10">
                <div className="rounded-2xl bg-white/[0.04] p-3.5">
                  <p className="text-[11px] font-semibold text-white/80">Recursos y materiales</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/80">
                    {plan.recursos?.trim() || 'Conos, cronómetro y silbato.'}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/[0.04] p-3.5">
                  <p className="text-[11px] font-semibold text-[#C7FF2E]">Adaptaciones DUA / Seguridad</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/80">
                    {plan.adaptacionesDUA?.trim() || 'Ajustar distancias y pausas de hidratación según el grupo.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT: Interval / Tabata Timer OR 1-Tap Attendance */}
        <aside className="lg:col-span-5 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/[0.05] p-1.5">
            <button
              type="button"
              onClick={() => setSideTool('intervals')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                sideTool === 'intervals'
                  ? 'bg-white text-[#0F0F0F]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Timer className="h-4 w-4" aria-hidden="true" />
              Estaciones / Tabata
            </button>
            <button
              type="button"
              onClick={() => setSideTool('attendance')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                sideTool === 'attendance'
                  ? 'bg-white text-[#0F0F0F]'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              Asistencia rápida
            </button>
          </div>

          {sideTool === 'intervals' ? (
            <div className="rounded-[28px] border border-white/10 bg-[#1B1B1B] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Cronómetro de circuitos y estaciones
                  </h3>
                  <p className="text-xs text-white/60">
                    Alterna trabajo y descanso con aviso sonoro automático.
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                    intervalPhase === 'work'
                      ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                      : 'bg-[#E5E5E5] text-[#0F0F0F]'
                  }`}
                >
                  {intervalPhase === 'work' ? 'TRABAJO' : 'DESCANSO'}
                </span>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Tabata 20/10 × 8', w: 20, r: 10, n: 8 },
                  { label: 'Estaciones 40/20 × 6', w: 40, r: 20, n: 6 },
                  { label: 'Circuito 60/15 × 5', w: 60, r: 15, n: 5 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => applyIntervalPreset(p.w, p.r, p.n)}
                    className="rounded-xl bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-white/90 hover:bg-white/15 whitespace-nowrap"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Interval Big Display */}
              <div className="rounded-2xl bg-[#0F0F0F] p-5 text-center border border-white/10">
                <p className="font-mono text-xs text-white/60 tabular-nums">
                  Ronda {currentRound} de {totalRounds}
                </p>
                <p
                  data-testid="court-interval-clock"
                  className={`mt-1 font-mono text-6xl font-bold tabular-nums ${
                    intervalPhase === 'work' ? 'text-[#C7FF2E]' : 'text-white/80'
                  }`}
                >
                  {formatClockMMSS(intervalSecondsLeft)}
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!intervalRunning && soundEnabled) playWhistleTone('short');
                      setIntervalRunning((v) => !v);
                    }}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-bold text-[#0F0F0F] hover:bg-[#C7FF2E] hover:text-[#0F0F0F] transition-colors whitespace-nowrap"
                  >
                    {intervalRunning ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        Pausar
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Iniciar circuito
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyIntervalPreset(workSecs, restSecs, totalRounds)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reiniciar
                  </button>
                </div>
              </div>

              {/* Custom Work/Rest/Rounds Inputs */}
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <label className="rounded-xl bg-white/[0.04] p-2.5">
                  <span className="block text-[10px] text-white/60">Trabajo (s)</span>
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={workSecs}
                    onChange={(e) => {
                      const val = Math.max(5, Math.min(600, Number(e.target.value) || 30));
                      setWorkSecs(val);
                      if (!intervalRunning && intervalPhase === 'work') setIntervalSecondsLeft(val);
                    }}
                    className="mt-1 w-full bg-transparent font-mono text-sm font-bold text-white focus:outline-none"
                  />
                </label>
                <label className="rounded-xl bg-white/[0.04] p-2.5">
                  <span className="block text-[10px] text-white/60">Descanso (s)</span>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={restSecs}
                    onChange={(e) => {
                      const val = Math.max(5, Math.min(300, Number(e.target.value) || 15));
                      setRestSecs(val);
                      if (!intervalRunning && intervalPhase === 'rest') setIntervalSecondsLeft(val);
                    }}
                    className="mt-1 w-full bg-transparent font-mono text-sm font-bold text-white focus:outline-none"
                  />
                </label>
                <label className="rounded-xl bg-white/[0.04] p-2.5">
                  <span className="block text-[10px] text-white/60">Rondas</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={totalRounds}
                    onChange={(e) =>
                      setTotalRounds(Math.max(1, Math.min(30, Number(e.target.value) || 6)))
                    }
                    className="mt-1 w-full bg-transparent font-mono text-sm font-bold text-white focus:outline-none"
                  />
                </label>
              </div>
            </div>
          ) : (
            <div className="rounded-[28px] border border-white/10 bg-[#1B1B1B] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    Asistencia rápida · {todayISO}
                  </h3>
                  <p className="text-xs text-white/60">
                    Toca cada estudiante para marcar presente o ausente en terreno.
                  </p>
                </div>
                {courses.length > 0 && (
                  <select
                    value={selectedCourse?.id ?? ''}
                    onChange={(e) => setSelectedCourseId(e.target.value)}
                    className="rounded-xl border border-white/15 bg-[#0F0F0F] px-3 py-1.5 text-xs text-white"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.students.length})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {!selectedCourse || selectedCourse.students.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-xs text-white/65">
                  Este curso aún no tiene estudiantes cargados. Importa tu nómina desde Excel en la sección Cursos.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-white/75">
                    <span>
                      Presentes: <strong className="text-[#C7FF2E]">{presentIds.length}</strong> /{' '}
                      {selectedCourse.students.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPresentIds(selectedCourse.students.map((s) => s.id))}
                      className="text-[11px] text-white/80 hover:underline"
                    >
                      Marcar todos presentes
                    </button>
                  </div>

                  <div className="max-h-[320px] overflow-y-auto space-y-1.5 pr-1">
                    {selectedCourse.students.map((st) => {
                      const isPresent = presentIds.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => toggleStudentPresent(st.id)}
                          className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left transition-colors ${
                            isPresent
                              ? 'bg-[#1B1B1B] border border-[#C7FF2E]/40 text-white'
                              : 'bg-white/[0.04] border border-white/10 text-white/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{st.name}</p>
                            {st.notes && (
                              <p className="truncate text-xs text-[#C7FF2E]/90">{st.notes}</p>
                            )}
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                              isPresent
                                ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                                : 'bg-white/10 text-white/75'
                            }`}
                          >
                            {isPresent && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                            {isPresent ? 'Presente' : 'Ausente'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveAttendance}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#C7FF2E] px-5 py-2.5 text-xs font-bold text-[#0F0F0F] hover:bg-[#B8F01D] transition-colors"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Guardar asistencia de hoy
                  </button>

                  {attendanceSavedToast && (
                    <p className="text-center text-xs font-semibold text-[#C7FF2E]">
                      Asistencia guardada y porcentaje actualizado en el libro del curso.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
