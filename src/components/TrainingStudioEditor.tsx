import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Copy,
  Dumbbell,
  Flame,
  Layers,
  ListPlus,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  Course,
  LessonPlan,
  TrainingBlock,
  TrainingBlockFormat,
  TrainingEnvironmentMode,
  TrainingExerciseItem,
  TrainingMicrocycleType,
  TrainingPhase,
  TrainingSessionSpec,
} from '../types';
import {
  GYM_AND_SPORT_QUICK_EXERCISES,
  type QuickExerciseCatalogItem,
  TRAINING_BLOCK_FORMAT_META,
  TRAINING_DISCIPLINE_OPTIONS,
  TRAINING_MICROCYCLE_LABELS,
  TRAINING_PHASE_LABELS,
  TRAINING_PRESET_TEMPLATES,
  type TrainingPresetTemplate,
  computeTrainingMetrics,
  createEmptyBlock,
  createEmptyExercise,
  ensureTrainingSpecFromPlan,
  syncPlanWithTrainingSpec,
} from '../utils/trainingStudioLogic';

interface TrainingStudioEditorProps {
  draft: LessonPlan;
  courses: Course[];
  onCommitPlan: (
    updater: (prev: LessonPlan) => LessonPlan,
    sectionChanged: string,
    changedKeys?: Array<keyof LessonPlan>,
    options?: { createSnapshot?: boolean; snapshotLabel?: string }
  ) => void;
  onOpenExerciseBank?: () => void;
  onNotify?: (type: 'success' | 'info' | 'error', message: string) => void;
}

const BLOCK_FORMATS: TrainingBlockFormat[] = [
  'ramp',
  'fuerza',
  'superserie',
  'circuito',
  'tactico',
  'regenerativo',
];

const QUICK_CATEGORIES: QuickExerciseCatalogItem['category'][] = [
  'Movilidad / RAMP',
  'Fuerza Tren Inferior',
  'Fuerza Tren Superior',
  'Core y Estabilidad',
  'Potencia y Pliometría',
  'Cancha / Táctico',
];

export const TrainingStudioEditor: React.FC<TrainingStudioEditorProps> = ({
  draft,
  courses,
  onCommitPlan,
  onOpenExerciseBank,
  onNotify,
}) => {
  const spec = useMemo(() => ensureTrainingSpecFromPlan(draft), [draft]);
  const metrics = useMemo(
    () => computeTrainingMetrics(spec, draft.durationMinutes),
    [spec, draft.durationMinutes]
  );

  const [showPresetsDrawer, setShowPresetsDrawer] = useState(false);
  const [presetFilter, setPresetFilter] = useState<'all' | TrainingEnvironmentMode>('all');
  const [catalogBlockId, setCatalogBlockId] = useState<string | null>(null);
  const [catalogCategory, setCatalogCategory] = useState<QuickExerciseCatalogItem['category']>('Fuerza Tren Inferior');

  const isGym = spec.environment === 'gimnasio';

  const updateSpec = (
    updater: (current: TrainingSessionSpec) => TrainingSessionSpec,
    sectionLabel: string,
    options?: { createSnapshot?: boolean; snapshotLabel?: string }
  ) => {
    onCommitPlan(
      (prev) => {
        const currentSpec = ensureTrainingSpecFromPlan(prev);
        const nextSpec = updater(currentSpec);
        return syncPlanWithTrainingSpec(prev, nextSpec);
      },
      sectionLabel,
      [
        'trainingSpec',
        'durationMinutes',
        'inicioMinutes',
        'desarrolloMinutes',
        'cierreMinutes',
        'oaText',
        'aptitudesHabilidades',
        'inicio',
        'desarrollo',
        'cierre',
        'evaluacion',
        'instrumentoEvaluacion',
        'adaptacionesDUA',
      ],
      options
    );
  };

  const handleSwitchEnvironment = (nextEnv: TrainingEnvironmentMode) => {
    if (spec.environment === nextEnv) return;
    updateSpec(
      (curr) => ({
        ...curr,
        environment: nextEnv,
        discipline: TRAINING_DISCIPLINE_OPTIONS[nextEnv][0],
        athleteCategory:
          nextEnv === 'gimnasio' ? 'Adulto / Intermedio' : 'Formativo / Plantel',
      }),
      nextEnv === 'gimnasio' ? 'Modo Gimnasio' : 'Modo Deporte'
    );
  };

  const handleApplyPreset = (preset: TrainingPresetTemplate) => {
    // Deep clone blocks & items with fresh IDs
    const clonedSpec: TrainingSessionSpec = {
      ...preset.spec,
      blocks: preset.spec.blocks.map((b, bi) => ({
        ...b,
        id: `blk-${Date.now()}-${bi}`,
        exercises: b.exercises.map((e, ei) => ({
          ...e,
          id: `ex-${Date.now()}-${bi}-${ei}`,
        })),
      })),
    };

    onCommitPlan(
      (prev) =>
        syncPlanWithTrainingSpec(
          {
            ...prev,
            title: preset.title,
            unidad: preset.unidad,
            objetivoClase: preset.objetivo,
            recursos: preset.recursos,
            durationMinutes: preset.durationMinutes,
          },
          clonedSpec
        ),
      `Plantilla · ${preset.label}`,
      undefined,
      { createSnapshot: true, snapshotLabel: `Plantilla ${preset.label}` }
    );
    setShowPresetsDrawer(false);
    onNotify?.('success', `Estructura cargada: ${preset.label}`);
  };

  const handleAddBlock = (format: TrainingBlockFormat) => {
    const newBlock = createEmptyBlock(format, spec.environment);
    updateSpec(
      (curr) => ({
        ...curr,
        blocks: [...curr.blocks, newBlock],
      }),
      'Bloques de entrenamiento'
    );
  };

  const handleMoveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= spec.blocks.length) return;
    updateSpec((curr) => {
      const next = [...curr.blocks];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...curr, blocks: next };
    }, 'Orden de bloques');
  };

  const handleDuplicateBlock = (block: TrainingBlock) => {
    const copy: TrainingBlock = {
      ...block,
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${block.title} (copia)`,
      exercises: block.exercises.map((ex, i) => ({
        ...ex,
        id: `ex-${Date.now()}-${i}`,
      })),
    };
    updateSpec((curr) => ({ ...curr, blocks: [...curr.blocks, copy] }), 'Duplicar bloque');
  };

  const handleDeleteBlock = (blockId: string) => {
    if (spec.blocks.length <= 1) return;
    updateSpec(
      (curr) => ({ ...curr, blocks: curr.blocks.filter((b) => b.id !== blockId) }),
      'Eliminar bloque'
    );
  };

  const handleUpdateBlockField = <K extends keyof TrainingBlock>(
    blockId: string,
    key: K,
    value: TrainingBlock[K]
  ) => {
    updateSpec(
      (curr) => ({
        ...curr,
        blocks: curr.blocks.map((b) => (b.id === blockId ? { ...b, [key]: value } : b)),
      }),
      'Bloque de entrenamiento'
    );
  };

  const handleAddExercise = (blockId: string) => {
    const ex = createEmptyExercise(spec.environment);
    updateSpec(
      (curr) => ({
        ...curr,
        blocks: curr.blocks.map((b) =>
          b.id === blockId ? { ...b, exercises: [...b.exercises, ex] } : b
        ),
      }),
      'Agregar ejercicio'
    );
  };

  const handleInsertCatalogExercise = (blockId: string, item: QuickExerciseCatalogItem) => {
    const ex: TrainingExerciseItem = {
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: item.name,
      sets: item.defaultSets,
      repsOrTime: item.defaultRepsOrTime,
      loadTarget: item.defaultLoad,
      rest: item.defaultRest,
      tempoOrSpace: item.defaultTempoOrSpace,
      coachingCue: item.coachingCue,
    };
    updateSpec(
      (curr) => ({
        ...curr,
        blocks: curr.blocks.map((b) => {
          if (b.id !== blockId) return b;
          const nonEmpty = b.exercises.filter((e) => e.name.trim().length > 0);
          return { ...b, exercises: [...nonEmpty, ex] };
        }),
      }),
      `Catálogo · ${item.name}`
    );
    setCatalogBlockId(null);
  };

  const handleUpdateExercise = <K extends keyof TrainingExerciseItem>(
    blockId: string,
    exId: string,
    key: K,
    value: TrainingExerciseItem[K]
  ) => {
    updateSpec(
      (curr) => ({
        ...curr,
        blocks: curr.blocks.map((b) =>
          b.id === blockId
            ? {
                ...b,
                exercises: b.exercises.map((e) =>
                  e.id === exId ? { ...e, [key]: value } : e
                ),
              }
            : b
        ),
      }),
      'Ejercicio'
    );
  };

  const handleDuplicateExercise = (blockId: string, ex: TrainingExerciseItem) => {
    const copy: TrainingExerciseItem = {
      ...ex,
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    updateSpec(
      (curr) => ({
        ...curr,
        blocks: curr.blocks.map((b) =>
          b.id === blockId ? { ...b, exercises: [...b.exercises, copy] } : b
        ),
      }),
      'Duplicar ejercicio'
    );
  };

  const handleDeleteExercise = (blockId: string, exId: string) => {
    updateSpec(
      (curr) => ({
        ...curr,
        blocks: curr.blocks.map((b) => {
          if (b.id !== blockId) return b;
          const remaining = b.exercises.filter((e) => e.id !== exId);
          return {
            ...b,
            exercises: remaining.length > 0 ? remaining : [createEmptyExercise(spec.environment)],
          };
        }),
      }),
      'Eliminar ejercicio'
    );
  };

  const filteredPresets =
    presetFilter === 'all'
      ? TRAINING_PRESET_TEMPLATES
      : TRAINING_PRESET_TEMPLATES.filter((p) => p.environment === presetFilter);

  const visibleCatalogItems = GYM_AND_SPORT_QUICK_EXERCISES.filter(
    (item) => item.category === catalogCategory
  );

  return (
    <div data-testid="training-studio-editor" className="space-y-5">
      {/* 1. OBSIDIAN ATHLETIC COMMAND HEADER (Differentiated Identity for Sports & Gym) */}
      <section className="rounded-[26px] bg-[#0F0F0F] p-5 sm:p-6 text-white space-y-5 shadow-[0_6px_24px_rgba(15,15,15,0.14)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Sub-mode switcher: Deporte / Academia vs Gimnasio / Fuerza */}
          <div className="inline-flex rounded-2xl bg-[#1B1B1B] p-1 border border-[#2E2E2E]">
            <button
              type="button"
              data-testid="env-mode-deporte"
              onClick={() => handleSwitchEnvironment('deporte')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                !isGym
                  ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Deporte / Academia</span>
            </button>
            <button
              type="button"
              data-testid="env-mode-gimnasio"
              onClick={() => handleSwitchEnvironment('gimnasio')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                isGym
                  ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gimnasio / Fuerza</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="toggle-training-presets"
              onClick={() => setShowPresetsDrawer((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                showPresetsDrawer
                  ? 'bg-white text-[#0F0F0F]'
                  : 'bg-[#C7FF2E] text-[#0F0F0F] hover:bg-[#B8F01D]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showPresetsDrawer ? 'Cerrar plantillas' : 'Cargar rutina base'}</span>
            </button>
          </div>
        </div>

        {/* Editable Session Title */}
        <div>
          <label htmlFor="training-session-title" className="sr-only">
            Nombre de la sesión de entrenamiento
          </label>
          <input
            id="training-session-title"
            type="text"
            value={draft.title}
            onChange={(e) =>
              onCommitPlan((prev) => ({ ...prev, title: e.target.value }), 'Título', ['title'])
            }
            placeholder={
              isGym
                ? 'Ej: Fuerza Tren Inferior · Semana 2 (Hipertrofia)...'
                : 'Ej: Fútbol Sub-15 · Transiciones y Rondo 4v2 (MD-3)...'
            }
            className="w-full border-0 bg-transparent font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white placeholder:text-white/35 focus:outline-none"
          />
        </div>

        {/* Live Sports-Science Telemetry Bento HUD */}
        <div
          data-testid="training-telemetry-hud"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
        >
          <div className="rounded-2xl bg-[#1B1B1B] border border-[#2E2E2E] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase text-[#808080]">
              <Clock className="h-3 w-3 text-[#C7FF2E]" aria-hidden="true" />
              <span>Duración</span>
            </div>
            <p className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">
              {metrics.estimatedDurationMinutes} <span className="text-xs font-medium text-white/60">min</span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#1B1B1B] border border-[#2E2E2E] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase text-[#808080]">
              <Layers className="h-3 w-3 text-[#C7FF2E]" aria-hidden="true" />
              <span>Volumen efectivo</span>
            </div>
            <p className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">
              {metrics.totalSets}{' '}
              <span className="text-xs font-medium text-white/60">
                series · {metrics.totalExercises} ej.
              </span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#1B1B1B] border border-[#2E2E2E] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase text-[#808080]">
              <Flame className="h-3 w-3 text-[#C7FF2E]" aria-hidden="true" />
              <span>Carga Foster</span>
            </div>
            <p className="mt-1 font-mono text-lg font-extrabold text-[#C7FF2E] tabular-nums">
              {metrics.fosterSessionLoadUA}{' '}
              <span className="text-xs font-medium text-white/60">UA</span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#1B1B1B] border border-[#2E2E2E] p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase text-[#808080]">
              <Activity className="h-3 w-3 text-[#C7FF2E]" aria-hidden="true" />
              <span>Zona sRPE</span>
            </div>
            <p
              className={`mt-1 text-xs font-bold leading-snug ${
                metrics.loadZone === 'alta' ? 'text-[#F26666]' : 'text-white'
              }`}
            >
              {metrics.loadZoneLabel}
            </p>
          </div>
        </div>

        {/* Collapsible 1-Click Starter Templates Drawer */}
        {showPresetsDrawer && (
          <div className="rounded-2xl bg-[#1B1B1B] border border-[#2E2E2E] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-xs font-bold text-white">
                Elige una estructura base (0 tokens · editable 100%)
              </p>
              <div className="flex items-center gap-1.5">
                {(['all', 'gimnasio', 'deporte'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPresetFilter(f)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                      presetFilter === f
                        ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                        : 'bg-[#2E2E2E] text-white/75 hover:text-white'
                    }`}
                  >
                    {f === 'all' ? 'Todas' : f === 'gimnasio' ? 'Gimnasio' : 'Deportes'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`apply-preset-${preset.id}`}
                  onClick={() => handleApplyPreset(preset)}
                  className="rounded-2xl border border-[#2E2E2E] bg-[#0F0F0F] p-3 text-left hover:border-[#C7FF2E] transition-colors"
                >
                  <p className="text-xs font-bold text-white">{preset.label}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#C7FF2E]">{preset.subtitle}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. PERIODIZATION, DISCIPLINE & TARGET RPE BAR */}
      <section className="rounded-[24px] border border-[#E5E5E5] bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
              {isGym ? 'Modalidad de Gimnasio' : 'Disciplina Deportiva'}
            </label>
            <select
              value={spec.discipline}
              onChange={(e) =>
                updateSpec((curr) => ({ ...curr, discipline: e.target.value }), 'Disciplina')
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            >
              {TRAINING_DISCIPLINE_OPTIONS[spec.environment].map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
              Plantel / Grupo / Atleta
            </label>
            <select
              value={draft.courseId}
              onChange={(e) =>
                onCommitPlan(
                  (prev) => ({ ...prev, courseId: e.target.value }),
                  'Plantel / Grupo',
                  ['courseId']
                )
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            >
              <option value="">Sesión libre / sin plantel vinculado</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.students.length} dep.)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
              Categoría / Nivel del Atleta
            </label>
            <input
              type="text"
              value={spec.athleteCategory}
              onChange={(e) =>
                updateSpec((curr) => ({ ...curr, athleteCategory: e.target.value }), 'Categoría')
              }
              placeholder={isGym ? 'Ej: Adulto Intermedio / Hipertrofia' : 'Ej: Sub-15 / Juvenil / 10K'}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs font-medium text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
              Fase del Mesociclo
            </label>
            <select
              value={spec.phase}
              onChange={(e) =>
                updateSpec(
                  (curr) => ({ ...curr, phase: e.target.value as TrainingPhase }),
                  'Fase del mesociclo'
                )
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            >
              {(Object.keys(TRAINING_PHASE_LABELS) as TrainingPhase[]).map((ph) => (
                <option key={ph} value={ph}>
                  {TRAINING_PHASE_LABELS[ph]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
              Tipo de Microciclo
            </label>
            <select
              value={spec.microcycle}
              onChange={(e) =>
                updateSpec(
                  (curr) => ({ ...curr, microcycle: e.target.value as TrainingMicrocycleType }),
                  'Microciclo'
                )
              }
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            >
              {(Object.keys(TRAINING_MICROCYCLE_LABELS) as TrainingMicrocycleType[]).map((mc) => (
                <option key={mc} value={mc}>
                  {TRAINING_MICROCYCLE_LABELS[mc]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
                N° Deportistas
              </label>
              <div className="relative mt-1">
                <Users className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#808080]" aria-hidden="true" />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={draft.studentCount ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    const parsed = val ? Math.max(1, Math.min(100, Math.round(Number(val)))) : null;
                    onCommitPlan(
                      (prev) => ({ ...prev, studentCount: parsed }),
                      'N° deportistas',
                      ['studentCount']
                    );
                  }}
                  placeholder="1"
                  className="min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] pl-8 pr-2.5 py-2 font-mono text-xs font-bold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
                Fecha
              </label>
              <input
                type="date"
                value={draft.date}
                onChange={(e) =>
                  onCommitPlan((prev) => ({ ...prev, date: e.target.value }), 'Fecha', ['date'])
                }
                className="mt-1 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-2 font-mono text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Interactive Foster sRPE 1..10 Scale */}
        <div className="rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase text-[#0F0F0F]">
              Intensidad Objetivo (Escala Foster sRPE 1–10)
            </span>
            <span className="rounded-full bg-[#0F0F0F] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#C7FF2E] tabular-nums">
              RPE {spec.targetRpe}/10 · {metrics.fosterSessionLoadUA} UA
            </span>
          </div>
          <div className="grid grid-cols-10 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
              const active = spec.targetRpe === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => updateSpec((curr) => ({ ...curr, targetRpe: val }), 'RPE Objetivo')}
                  className={`min-h-[38px] rounded-xl font-mono text-xs font-extrabold transition-all ${
                    active
                      ? val >= 9
                        ? 'bg-[#E5484D] text-white shadow-xs'
                        : 'bg-[#C7FF2E] text-[#0F0F0F] ring-2 ring-[#0F0F0F]'
                      : 'bg-white border border-[#E5E5E5] text-[#525252] hover:border-[#0F0F0F] hover:text-[#0F0F0F]'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>

        {/* Session Objective & Focus */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
              Objetivo Técnico / Físico de la Sesión
            </label>
            <textarea
              rows={2}
              value={draft.objetivoClase}
              onChange={(e) =>
                onCommitPlan(
                  (prev) => ({ ...prev, objetivoClase: e.target.value }),
                  'Objetivo de la sesión',
                  ['objetivoClase']
                )
              }
              placeholder={
                isGym
                  ? 'Ej: Mejorar fuerza máxima en sentadilla y estabilidad unilateral manteniendo RIR 2...'
                  : 'Ej: Mejorar transición ataque-defensa y perfil corporal en rondo 4v2...'
              }
              className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs leading-relaxed text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
              Mesociclo / Semana · Foco Principal
            </label>
            <div className="mt-1 space-y-2">
              <input
                type="text"
                value={draft.unidad}
                onChange={(e) =>
                  onCommitPlan((prev) => ({ ...prev, unidad: e.target.value }), 'Mesociclo', [
                    'unidad',
                  ])
                }
                placeholder="Ej: Mesociclo Fuerza Base · Semana 3"
                className="min-h-[38px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
              />
              <input
                type="text"
                value={spec.primaryFocus}
                onChange={(e) =>
                  updateSpec((curr) => ({ ...curr, primaryFocus: e.target.value }), 'Foco principal')
                }
                placeholder="Foco: Fuerza / Potencia / VO2max / Técnico-Táctico"
                className="min-h-[38px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-2 text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Instant Sports-Science Alerts Strip (0 Tokens) */}
        <div className="space-y-1.5">
          {metrics.alerts.map((alert) => (
            <div
              key={alert.id}
              className={`flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-medium ${
                alert.severity === 'warning'
                  ? 'bg-[#FCEEEC] text-[#B84A47]'
                  : alert.severity === 'ok'
                  ? 'bg-[#F2FFCC]/80 text-[#3B5200]'
                  : 'bg-[#F4F4F4] text-[#525252]'
              }`}
            >
              {alert.severity === 'warning' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : alert.severity === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. MODULAR WORKOUT & DRILL BLOCK BUILDER */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div>
            <h3 className="font-display text-sm font-extrabold text-[#0F0F0F]">
              Bloques de Entrenamiento ({spec.blocks.length})
            </h3>
            <p className="text-[11px] text-[#808080]">
              Define series, repeticiones/tiempo, carga (kg / %1RM / RPE) y pausas exactas. Todo se sincroniza automáticamente con Modo Cancha y PDF.
            </p>
          </div>
          {onOpenExerciseBank && (
            <button
              type="button"
              onClick={onOpenExerciseBank}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4]"
            >
              <ListPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Banco de Juegos EF</span>
            </button>
          )}
        </div>

        {spec.blocks.map((block, bIdx) => {
          const fmtMeta = TRAINING_BLOCK_FORMAT_META[block.format];
          const catalogOpen = catalogBlockId === block.id;
          return (
            <div
              key={block.id}
              data-testid={`training-block-${bIdx}`}
              className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 sm:p-5 space-y-4 shadow-[0_2px_12px_rgba(15,15,15,0.03)]"
            >
              {/* Block Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0F0F0] pb-3.5">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                  <span
                    className={`inline-flex items-center rounded-xl px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                      block.format === 'ramp'
                        ? 'bg-[#F2FFCC] text-[#3B5200]'
                        : block.format === 'regenerativo'
                        ? 'bg-[#F4F4F4] text-[#525252]'
                        : 'bg-[#0F0F0F] text-[#C7FF2E]'
                    }`}
                  >
                    {fmtMeta.shortLabel}
                  </span>

                  <input
                    type="text"
                    value={block.title}
                    onChange={(e) => handleUpdateBlockField(block.id, 'title', e.target.value)}
                    placeholder="Nombre del bloque..."
                    className="min-w-[160px] flex-1 border-0 bg-transparent font-display text-sm font-bold text-[#0F0F0F] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label="Tipo de bloque"
                    value={block.format}
                    onChange={(e) =>
                      handleUpdateBlockField(
                        block.id,
                        'format',
                        e.target.value as TrainingBlockFormat
                      )
                    }
                    className="min-h-[34px] rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0F0F0F]"
                  >
                    {BLOCK_FORMATS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {TRAINING_BLOCK_FORMAT_META[fmt].label}
                      </option>
                    ))}
                  </select>

                  <div className="inline-flex items-center gap-1 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-2.5 py-1">
                    <Clock className="h-3 w-3 text-[#808080]" aria-hidden="true" />
                    <input
                      type="number"
                      min={1}
                      max={180}
                      aria-label="Minutos del bloque"
                      value={block.durationMinutes}
                      onChange={(e) =>
                        handleUpdateBlockField(
                          block.id,
                          'durationMinutes',
                          Math.max(1, Math.min(180, Math.round(Number(e.target.value) || 0)))
                        )
                      }
                      className="w-10 bg-transparent text-right font-mono text-xs font-bold text-[#0F0F0F] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] text-[#808080]">min</span>
                  </div>

                  <button
                    type="button"
                    aria-label="Subir bloque"
                    disabled={bIdx === 0}
                    onClick={() => handleMoveBlock(bIdx, -1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5] disabled:opacity-35"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Bajar bloque"
                    disabled={bIdx === spec.blocks.length - 1}
                    onClick={() => handleMoveBlock(bIdx, 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5] disabled:opacity-35"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Duplicar bloque"
                    onClick={() => handleDuplicateBlock(block)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5]"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  {spec.blocks.length > 1 && (
                    <button
                      type="button"
                      aria-label="Eliminar bloque"
                      onClick={() => handleDeleteBlock(block.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#FCEEEC] text-[#B84A47] hover:bg-[#F8D7D4]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Optional Block Objective */}
              <input
                type="text"
                value={block.objective ?? ''}
                onChange={(e) => handleUpdateBlockField(block.id, 'objective', e.target.value)}
                placeholder="Intención del bloque (ej. Potencia con sistema fresco / Mantener técnica bajo fatiga)..."
                className="w-full rounded-xl bg-[#FAFAFA] px-3 py-2 text-xs text-[#525252] placeholder:text-[#999999] focus:outline-none focus:ring-1 focus:ring-[#0F0F0F]"
              />

              {/* Structured Exercise / Drill Rows */}
              <div className="space-y-2.5">
                {block.exercises.map((ex, eIdx) => (
                  <div
                    key={ex.id}
                    className="rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] p-3 space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0F0F0F] font-mono text-[10px] font-bold text-[#C7FF2E]">
                        {block.format === 'superserie' ? `A${eIdx + 1}` : eIdx + 1}
                      </span>
                      <input
                        type="text"
                        value={ex.name}
                        onChange={(e) =>
                          handleUpdateExercise(block.id, ex.id, 'name', e.target.value)
                        }
                        placeholder={
                          isGym
                            ? 'Ejercicio (ej. Sentadilla trasera, Press banca, Remo mancuerna)...'
                            : 'Tarea / Drill (ej. Rondo 4v2, Sprints 20m, Oleada 3v2)...'
                        }
                        className="min-h-[36px] flex-1 rounded-xl border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Duplicar ejercicio"
                        onClick={() => handleDuplicateExercise(block.id, ex)}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E5E5E5] text-[#525252] hover:text-[#0F0F0F]"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Eliminar ejercicio"
                        onClick={() => handleDeleteExercise(block.id, ex.id)}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-[#E5E5E5] text-[#B84A47] hover:bg-[#FCEEEC]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Quantitative Prescription Fields (Sets / Reps / Load / Rest / Tempo or Space) */}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <div>
                        <label className="block font-mono text-[9px] font-bold uppercase text-[#808080]">
                          Series
                        </label>
                        <input
                          type="text"
                          value={ex.sets}
                          onChange={(e) =>
                            handleUpdateExercise(block.id, ex.id, 'sets', e.target.value)
                          }
                          placeholder="4"
                          className="mt-0.5 min-h-[36px] w-full rounded-xl border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[9px] font-bold uppercase text-[#808080]">
                          Reps / Tiempo
                        </label>
                        <input
                          type="text"
                          value={ex.repsOrTime}
                          onChange={(e) =>
                            handleUpdateExercise(block.id, ex.id, 'repsOrTime', e.target.value)
                          }
                          placeholder={isGym ? '8-10' : '4 min'}
                          className="mt-0.5 min-h-[36px] w-full rounded-xl border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[9px] font-bold uppercase text-[#808080]">
                          Carga / RPE
                        </label>
                        <input
                          type="text"
                          value={ex.loadTarget}
                          onChange={(e) =>
                            handleUpdateExercise(block.id, ex.id, 'loadTarget', e.target.value)
                          }
                          placeholder={isGym ? '75% / RIR 2' : 'RPE 8 / Z4'}
                          className="mt-0.5 min-h-[36px] w-full rounded-xl border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[9px] font-bold uppercase text-[#808080]">
                          Pausa
                        </label>
                        <input
                          type="text"
                          value={ex.rest}
                          onChange={(e) =>
                            handleUpdateExercise(block.id, ex.id, 'rest', e.target.value)
                          }
                          placeholder="90s"
                          className="mt-0.5 min-h-[36px] w-full rounded-xl border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-1">
                        <label className="block font-mono text-[9px] font-bold uppercase text-[#808080]">
                          {isGym ? 'Tempo' : 'Espacio / Jug.'}
                        </label>
                        <input
                          type="text"
                          value={ex.tempoOrSpace ?? ''}
                          onChange={(e) =>
                            handleUpdateExercise(block.id, ex.id, 'tempoOrSpace', e.target.value)
                          }
                          placeholder={isGym ? '3-1-1-0' : '20x15m · 4v2'}
                          className="mt-0.5 min-h-[36px] w-full rounded-xl border border-[#E5E5E5] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Biomechanical / Tactical Cue */}
                    <input
                      type="text"
                      value={ex.coachingCue ?? ''}
                      onChange={(e) =>
                        handleUpdateExercise(block.id, ex.id, 'coachingCue', e.target.value)
                      }
                      placeholder="Consigna técnica / biomecánica (ej. rodilla alineada, bracing, presión tras pérdida)..."
                      className="w-full rounded-xl border border-transparent bg-white px-3 py-1.5 text-[11px] text-[#525252] placeholder:text-[#999999] focus:border-[#0F0F0F] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              {/* Block Footer Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddExercise(block.id)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0F0F0F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#2E2E2E] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-[#C7FF2E]" aria-hidden="true" />
                  <span>Agregar {isGym ? 'ejercicio' : 'tarea'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCatalogBlockId(catalogOpen ? null : block.id);
                    if (!catalogOpen) {
                      setCatalogCategory(
                        block.format === 'ramp'
                          ? 'Movilidad / RAMP'
                          : block.format === 'tactico'
                          ? 'Cancha / Táctico'
                          : 'Fuerza Tren Inferior'
                      );
                    }
                  }}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    catalogOpen
                      ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                      : 'border border-[#E5E5E5] bg-[#FAFAFA] text-[#0F0F0F] hover:bg-[#F4F4F4]'
                  }`}
                >
                  <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{catalogOpen ? 'Cerrar catálogo' : 'Catálogo rápido'}</span>
                </button>
              </div>

              {/* Inline Quick Exercise Catalog Picker */}
              {catalogOpen && (
                <div className="rounded-2xl border border-[#0F0F0F] bg-[#FAFAFA] p-3.5 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCatalogCategory(cat)}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${
                          catalogCategory === cat
                            ? 'bg-[#0F0F0F] text-[#C7FF2E]'
                            : 'bg-white border border-[#E5E5E5] text-[#525252] hover:text-[#0F0F0F]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {visibleCatalogItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleInsertCatalogExercise(block.id, item)}
                        className="rounded-xl border border-[#E5E5E5] bg-white p-2.5 text-left hover:border-[#0F0F0F] transition-colors"
                      >
                        <p className="text-xs font-bold text-[#0F0F0F]">{item.name}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-[#3B5200]">
                          {item.defaultSets}×{item.defaultRepsOrTime} · {item.defaultLoad} · Pausa {item.defaultRest}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Add New Block Quick Strip */}
        <div className="rounded-[24px] border border-dashed border-[#D4D4D4] bg-[#FAFAFA] p-4 space-y-2.5">
          <p className="font-mono text-[10px] font-bold uppercase text-[#808080]">
            + Agregar nuevo bloque a la sesión
          </p>
          <div className="flex flex-wrap gap-2">
            {BLOCK_FORMATS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                data-testid={`add-block-${fmt}`}
                onClick={() => handleAddBlock(fmt)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F0F0F] hover:border-[#0F0F0F] hover:bg-[#C7FF2E] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{TRAINING_BLOCK_FORMAT_META[fmt].shortLabel}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 4. EQUIPMENT, INJURY PREVENTION & COACHING NOTES */}
      <section className="rounded-[24px] border border-[#E5E5E5] bg-white p-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
            Implementos y Espacio
          </label>
          <textarea
            rows={3}
            value={draft.recursos}
            onChange={(e) =>
              onCommitPlan((prev) => ({ ...prev, recursos: e.target.value }), 'Implementos', [
                'recursos',
              ])
            }
            placeholder="Ej: Barra olímpica, mancuernas, minibandas, 12 balones, petos, cronómetro..."
            className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs leading-relaxed text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
            Prevención / Regresiones (Lesiones)
          </label>
          <textarea
            rows={3}
            value={spec.injuryPreventionNote ?? ''}
            onChange={(e) =>
              updateSpec(
                (curr) => ({ ...curr, injuryPreventionNote: e.target.value }),
                'Prevención / Adaptaciones'
              )
            }
            placeholder="Ej: Alternativa sin impacto para molestia de rodilla, hidratación cada 15 min..."
            className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs leading-relaxed text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-mono text-[10px] font-bold uppercase text-[#808080]">
            Notas del Entrenador / Feedback
          </label>
          <textarea
            rows={3}
            value={spec.coachingNotes ?? ''}
            onChange={(e) =>
              updateSpec(
                (curr) => ({ ...curr, coachingNotes: e.target.value }),
                'Notas del entrenador'
              )
            }
            placeholder="Ej: Registrar kg reales de la última serie y sRPE individual post-sesión..."
            className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-xs leading-relaxed text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
          />
        </div>
      </section>
    </div>
  );
};
