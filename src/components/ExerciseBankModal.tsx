import React, { useMemo, useState } from 'react';
import {
  CloudRain,
  Dumbbell,
  Flame,
  Lock,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EXERCISE_BANK,
  type ExerciseBankItem,
  type ExerciseBlockTarget,
  type ExerciseEquipmentTier,
  type ExerciseIntensity,
} from '../data/exerciseBank';

interface ExerciseBankModalProps {
  canUseFullBank: boolean;
  onInsertActivity: (block: ExerciseBlockTarget, item: ExerciseBankItem) => void;
  onOpenPricing: () => void;
  onClose: () => void;
}

const BLOCK_LABELS: Record<ExerciseBlockTarget, string> = {
  inicio: 'Inicio',
  desarrollo: 'Desarrollo',
  cierre: 'Cierre',
};

const EQUIPMENT_LABELS: Record<ExerciseEquipmentTier, string> = {
  sin_material: 'Sin material',
  basico: 'Material básico',
  deportivo: 'Implementación deportiva',
};

const INTENSITY_LABELS: Record<ExerciseIntensity, string> = {
  baja: 'Intensidad baja',
  media: 'Intensidad media',
  alta: 'Intensidad alta',
};

export const ExerciseBankModal: React.FC<ExerciseBankModalProps> = ({
  canUseFullBank,
  onInsertActivity,
  onOpenPricing,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [blockFilter, setBlockFilter] = useState<'todos' | ExerciseBlockTarget>('todos');
  const [onlyRainSafe, setOnlyRainSafe] = useState(false);
  const [onlyNoEquipment, setOnlyNoEquipment] = useState(false);
  const [intensityFilter, setIntensityFilter] = useState<'todas' | ExerciseIntensity>('todas');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISE_BANK.filter((item) => {
      if (blockFilter !== 'todos' && item.block !== blockFilter) return false;
      if (onlyRainSafe && !item.rainSafe) return false;
      if (onlyNoEquipment && item.equipment !== 'sin_material') return false;
      if (intensityFilter !== 'todas' && item.intensity !== intensityFilter) return false;
      if (q) {
        const hay =
          `${item.title} ${item.category} ${item.description} ${item.levelRange}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, blockFilter, onlyRainSafe, onlyNoEquipment, intensityFilter]);

  const freeCount = useMemo(
    () => EXERCISE_BANK.filter((e) => e.freeAccess).length,
    []
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Banco de Juegos y Ejercicios"
      data-testid="exercise-bank-modal"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-[#E5E5E5] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] bg-[#F4F4F4] px-5 sm:px-6 py-4">
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#3B5200]">
              {canUseFullBank
                ? `Banco completo desbloqueado · ${EXERCISE_BANK.length} actividades con tips DUA`
                : `Acceso Base Gratis (${freeCount} actividades) · Banco completo en Plus, Entrenador y Pro`}
            </p>
            <h2 className="mt-0.5 font-display text-lg sm:text-xl font-bold text-[#0F0F0F]">
              Banco de Juegos y Ejercicios EF
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar banco de ejercicios"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#0F0F0F] hover:bg-[#0F0F0F] hover:text-white transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="space-y-3 border-b border-[#E5E5E5] bg-white px-5 sm:px-6 py-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#808080]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar juego, deporte, circuito, rondo, respiración..."
                className="min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] pl-10 pr-4 text-xs text-[#0F0F0F] placeholder:text-[#808080] focus:border-[#0F0F0F] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
              {(
                [
                  ['todos', 'Todos'],
                  ['inicio', 'Inicio'],
                  ['desarrollo', 'Desarrollo'],
                  ['cierre', 'Cierre'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBlockFilter(key)}
                  className={`min-h-[38px] shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    blockFilter === key
                      ? 'bg-[#0F0F0F] text-white'
                      : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              data-testid="filter-rain-safe"
              onClick={() => setOnlyRainSafe((v) => !v)}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                onlyRainSafe
                  ? 'bg-[#E5E5E5] text-[#0F0F0F]'
                  : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
              }`}
            >
              <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lluvia / Espacio reducido</span>
            </button>

            <button
              type="button"
              data-testid="filter-no-equipment"
              onClick={() => setOnlyNoEquipment((v) => !v)}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                onlyNoEquipment
                  ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                  : 'bg-[#F4F4F4] text-[#525252] hover:text-[#0F0F0F]'
              }`}
            >
              <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sin material</span>
            </button>

            <select
              aria-label="Filtrar por intensidad"
              value={intensityFilter}
              onChange={(e) => setIntensityFilter(e.target.value as 'todas' | ExerciseIntensity)}
              className="min-h-[36px] shrink-0 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 py-1.5 text-xs font-semibold text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
            >
              <option value="todas">Todas las intensidades</option>
              <option value="baja">Intensidad baja</option>
              <option value="media">Intensidad media</option>
              <option value="alta">Intensidad alta</option>
            </select>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E5E5] bg-[#FAFAFA] p-8 text-center text-xs text-[#808080]">
              No hay actividades que coincidan con los filtros seleccionados. Prueba quitando algún filtro.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filtered.map((item) => {
                const locked = !canUseFullBank && !item.freeAccess;
                return (
                  <article
                    key={item.id}
                    className={`flex flex-col justify-between rounded-[22px] border p-4 transition-colors ${
                      locked
                        ? 'border-[#E5E5E5] bg-[#FAFAFA] opacity-85'
                        : 'border-[#E5E5E5] bg-white hover:border-[#0F0F0F]/30'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#808080]">
                        <span className="font-semibold text-[#0F0F0F]">
                          {BLOCK_LABELS[item.block]} · {item.durationMin} min
                        </span>
                        <span>{item.levelRange}</span>
                      </div>

                      <h3 className="font-display text-sm font-bold text-[#0F0F0F]">
                        {item.title}
                      </h3>

                      <p className="text-xs leading-relaxed text-[#525252]">
                        {item.description}
                      </p>

                      <p className="rounded-xl bg-[#F4F4F4] px-3 py-2 text-[11px] leading-relaxed text-[#525252]">
                        <strong className="text-[#0F0F0F]">Ajuste DUA:</strong> {item.duaTip}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-[#808080]">
                        <span>{EQUIPMENT_LABELS[item.equipment]}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3 w-3 text-[#F26666]" aria-hidden="true" />
                          {INTENSITY_LABELS[item.intensity]}
                        </span>
                        {item.rainSafe && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-[#3B5200]">Apto lluvia / sala</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4F4F4] pt-3">
                      {locked ? (
                        <button
                          type="button"
                          onClick={onOpenPricing}
                          className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-1.5 text-xs font-bold text-[#C7FF2E] hover:bg-[#2E2E2E]"
                        >
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Desbloquear en Plus, Entrenador o Pro</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            data-testid={`insert-exercise-${item.id}`}
                            onClick={() => onInsertActivity(item.block, item)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#2E2E2E] whitespace-nowrap"
                          >
                            <Plus className="h-3.5 w-3.5 text-[#C7FF2E]" aria-hidden="true" />
                            <span>Insertar en {BLOCK_LABELS[item.block]}</span>
                          </button>
                          <div className="flex items-center gap-1">
                            {(['inicio', 'desarrollo', 'cierre'] as const)
                              .filter((b) => b !== item.block)
                              .map((altBlock) => (
                                <button
                                  key={altBlock}
                                  type="button"
                                  onClick={() => onInsertActivity(altBlock, item)}
                                  className="min-h-[34px] rounded-full bg-[#F4F4F4] px-2.5 py-1 text-[11px] font-semibold text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F] whitespace-nowrap"
                                >
                                  + {BLOCK_LABELS[altBlock]}
                                </button>
                              ))}
                          </div>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5E5] bg-[#F4F4F4] px-5 sm:px-6 py-3.5 text-xs text-[#808080]">
          <span>
            Al insertar una actividad se añade su descripción al bloque elegido y su sugerencia al campo DUA.
          </span>
          {!canUseFullBank && (
            <button
              type="button"
              onClick={onOpenPricing}
              className="inline-flex items-center gap-1.5 font-semibold text-[#3B5200] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ver planes con banco completo</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
