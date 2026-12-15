import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  FilePlus2,
  Lock,
  Target,
} from 'lucide-react';
import { CURRICULUM_OAS, EDUCATION_LEVELS } from '../data/curriculum';
import type { AnnualUnit, CurriculumOA, EducationLevel, LessonPlan } from '../types';
import { computeLevelCurriculumCoverage } from '../utils/curriculumCoverageLogic';

interface CurriculumCoveragePanelProps {
  plans: LessonPlan[];
  units: AnnualUnit[];
  canUseCoverageMap: boolean;
  onCreatePlanForOA?: (oa: CurriculumOA) => void;
  onOpenPlan?: (planId: string) => void;
  onOpenPricing?: () => void;
}

export const CurriculumCoveragePanel: React.FC<CurriculumCoveragePanelProps> = ({
  plans,
  units,
  canUseCoverageMap,
  onCreatePlanForOA,
  onOpenPlan,
  onOpenPricing,
}) => {
  const defaultLevel = useMemo<EducationLevel>(() => {
    if (plans[0]?.level) return plans[0].level;
    if (units[0]?.level) return units[0].level;
    return '5° Básico';
  }, [plans, units]);

  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>(defaultLevel);
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'covered'>('all');

  const report = useMemo(
    () =>
      computeLevelCurriculumCoverage({
        level: selectedLevel,
        allOAs: CURRICULUM_OAS,
        plans,
        units,
      }),
    [selectedLevel, plans, units]
  );

  const visibleItems = useMemo(() => {
    if (filterMode === 'pending') return report.items.filter((i) => !i.covered);
    if (filterMode === 'covered') return report.items.filter((i) => i.covered);
    return report.items;
  }, [report.items, filterMode]);

  if (!canUseCoverageMap) {
    return (
      <section
        data-testid="coverage-map-locked"
        className="rounded-[26px] border border-[#E6E8EE] bg-white p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex items-start gap-3.5 max-w-2xl">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
            <Lock className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#503BB0]">
              Exclusivo Plan PRO
            </p>
            <h3 className="font-display text-base font-bold text-[#111214]">
              Mapa Automático de Cobertura Curricular (OA trabajados vs. pendientes)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#525866]">
              Cruza todas tus planificaciones y unidades con las Bases Curriculares MINEDUC de cada nivel, visualiza el porcentaje de cobertura por eje y crea la clase del siguiente OA pendiente en 1 clic.
            </p>
          </div>
        </div>

        {onOpenPricing && (
          <button
            type="button"
            onClick={onOpenPricing}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] transition-colors whitespace-nowrap"
          >
            <span>Desbloquear con PRO</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      data-testid="coverage-map-panel"
      className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 sm:p-6 space-y-5"
    >
      {/* Header + Level Selector */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Target className="h-4.5 w-4.5 text-[#111214]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#111214]">
              Mapa de Cobertura Curricular MINEDUC
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Cruce automático entre tus planificaciones guardadas, tu Carta Gantt y los OA oficiales del nivel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Seleccionar nivel para mapa de cobertura"
            value={selectedLevel}
            onChange={(e) => setSelectedLevel(e.target.value as EducationLevel)}
            className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] px-3.5 py-2 text-xs font-semibold text-[#111214]"
          >
            {EDUCATION_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center rounded-2xl bg-[#F4F5F7] p-1">
            {(
              [
                ['all', `Todos (${report.totalOAs})`],
                ['pending', `Pendientes (${report.pendingCount})`],
                ['covered', `Trabajados (${report.coveredCount})`],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilterMode(mode)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  filterMode === mode
                    ? 'bg-[#111214] text-white'
                    : 'text-[#6B7280] hover:text-[#111214]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary & Eje Bars */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-2xl bg-[#111214] p-5 text-white flex flex-col justify-between">
          <div>
            <p className="font-mono text-[11px] text-[#E8EE63]">{selectedLevel}</p>
            <p className="mt-2 font-display text-4xl font-bold tabular-nums">
              {report.coveragePct}%
            </p>
            <p className="mt-1 text-xs text-white/75 tabular-nums">
              {report.coveredCount} de {report.totalOAs} OA oficiales cubiertos
            </p>
          </div>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[#E8EE63] transition-all"
              style={{ width: `${report.coveragePct}%` }}
            />
          </div>
        </div>

        <div className="lg:col-span-8 rounded-2xl bg-[#F6F7F9] p-4 sm:p-5 space-y-3">
          <p className="text-xs font-semibold text-[#111214]">Avance por eje curricular</p>
          {report.byEje.length === 0 ? (
            <p className="text-xs text-[#6B7280]">
              No hay OA cargados para este nivel en el catálogo actual.
            </p>
          ) : (
            <div className="space-y-3">
              {report.byEje.map((eje) => (
                <div key={eje.eje} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#111214] truncate pr-2">{eje.eje}</span>
                    <span className="font-mono text-[11px] font-semibold text-[#525866] tabular-nums shrink-0">
                      {eje.covered}/{eje.total} ({eje.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-[#111214] transition-all"
                      style={{ width: `${eje.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* OA Matrix List */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        {visibleItems.map((item) => (
          <div
            key={item.oa.id}
            className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-colors ${
              item.covered
                ? 'border-[#D7F5E3] bg-[#F7FCF9]'
                : 'border-[#ECEEF2] bg-white hover:border-[#111214]/25'
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {item.covered ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
                  ) : (
                    <CircleDashed className="h-4 w-4 shrink-0 text-[#9CA3AF]" aria-hidden="true" />
                  )}
                  <span className="font-mono font-bold text-[#111214]">{item.oa.code}</span>
                  <span className="text-[11px] text-[#6B7280] truncate">· {item.oa.eje}</span>
                </div>
                <span
                  className={`font-mono text-[11px] font-semibold shrink-0 tabular-nums ${
                    item.covered ? 'text-[#166534]' : 'text-[#9A6700]'
                  }`}
                >
                  {item.covered
                    ? `${item.planCount} clase(s) · ${item.unitCount} u.`
                    : 'Pendiente'}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#374151] line-clamp-3">
                {item.oa.description}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/[0.05]">
              <span className="truncate text-[11px] text-[#6B7280]">
                {item.oa.unidadSugerida || 'Unidad sugerida'}
              </span>
              {item.covered && item.linkedPlanIds[0] && onOpenPlan ? (
                <button
                  type="button"
                  onClick={() => onOpenPlan(item.linkedPlanIds[0])}
                  className="text-xs font-semibold text-[#111214] hover:underline whitespace-nowrap"
                >
                  Abrir clase →
                </button>
              ) : (
                onCreatePlanForOA && (
                  <button
                    type="button"
                    data-testid={`coverage-create-oa-${item.oa.id}`}
                    onClick={() => onCreatePlanForOA(item.oa)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-3 py-1 text-[11px] font-semibold text-[#E8EE63] hover:bg-[#24262C] whitespace-nowrap"
                  >
                    <FilePlus2 className="h-3 w-3" aria-hidden="true" />
                    Crear clase
                  </button>
                )
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
