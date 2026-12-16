import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calculator,
  Check,
  ClipboardCopy,
  Download,
  Lock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CurriculumOA,
  InstitutionalBranding,
  LessonPlan,
  RubricCriterion,
  RubricDocument,
  SubscriptionTier,
} from '../types';
import {
  buildGradeScaleTable,
  buildRubricFromPlan,
  formatRubricAsPlanText,
} from '../utils/rubricLogic';
import {
  buildEmptyPortfolioDraft,
  evaluatePortfolioReadiness,
  formatPortfolioSummaryForCopy,
  type PortfolioReflectionDraft,
} from '../utils/rubricAndPortfolioLogic';
import { exportRubricToPDF } from '../utils/exporters';
import { getPlanCapabilities } from '../utils/subscriptionLogic';

interface RubricGeneratorModalProps {
  plan: LessonPlan;
  matchingOAs: CurriculumOA[];
  branding?: InstitutionalBranding;
  subscriptionTier: SubscriptionTier;
  initialTab?: 'rubrica' | 'portafolio';
  onInsertIntoPlan: (rubricText: string, instrumentName: string) => void;
  onOpenPricing: () => void;
  onTriggerPortfolioAi?: () => void;
  onClose: () => void;
}

export const RubricGeneratorModal: React.FC<RubricGeneratorModalProps> = ({
  plan,
  matchingOAs,
  branding,
  subscriptionTier,
  initialTab = 'rubrica',
  onInsertIntoPlan,
  onOpenPricing,
  onTriggerPortfolioAi,
  onClose,
}) => {
  const caps = useMemo(() => getPlanCapabilities(subscriptionTier), [subscriptionTier]);
  const isPro = subscriptionTier === 'pro';
  const [activeTab, setActiveTab] = useState<'rubrica' | 'portafolio'>(initialTab);
  const [rubric, setRubric] = useState<RubricDocument>(() =>
    buildRubricFromPlan(plan, matchingOAs)
  );
  const [showScale, setShowScale] = useState(false);

  const storageKey = `planeficador_portfolio_mbe_${plan.id}`;
  const [portfolioDraft, setPortfolioDraft] = useState<PortfolioReflectionDraft>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as PortfolioReflectionDraft;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return buildEmptyPortfolioDraft(plan.id);
  });
  const [copiedPortfolio, setCopiedPortfolio] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ ...portfolioDraft, updatedAt: new Date().toISOString() })
      );
    } catch {
      // Ignore quota errors
    }
  }, [portfolioDraft, storageKey]);

  const maxPoints = useMemo(() => rubric.criteria.length * 4, [rubric.criteria.length]);
  const scaleRows = useMemo(
    () => buildGradeScaleTable(maxPoints, rubric.exigenciaPct),
    [maxPoints, rubric.exigenciaPct]
  );

  const readiness = useMemo(
    () => evaluatePortfolioReadiness(plan, portfolioDraft.manualChecks),
    [plan, portfolioDraft.manualChecks]
  );

  const updateCriterion = (id: string, patch: Partial<RubricCriterion>) => {
    setRubric((prev) => ({
      ...prev,
      criteria: prev.criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const addCriterion = () => {
    const idx = rubric.criteria.length + 1;
    setRubric((prev) => ({
      ...prev,
      criteria: [
        ...prev.criteria,
        {
          id: `crit-${Date.now()}-${idx}`,
          indicator: `Criterio ${idx}`,
          destacado: 'Logra el criterio con autonomía, precisión técnica y transferencia motriz.',
          logrado: 'Cumple el criterio de forma consistente con mínimos ajustes.',
          medianamente: 'Cumple parcialmente el criterio requiriendo apoyo guiado.',
          porLograr: 'Requiere acompañamiento directo para iniciar el desempeño esperado.',
        },
      ],
    }));
  };

  const removeCriterion = (id: string) => {
    if (rubric.criteria.length <= 1) return;
    setRubric((prev) => ({
      ...prev,
      criteria: prev.criteria.filter((c) => c.id !== id),
    }));
  };

  const handleInsert = () => {
    const formatted = formatRubricAsPlanText(rubric);
    onInsertIntoPlan(formatted, `Rúbrica analítica (${maxPoints} pts · ${rubric.exigenciaPct}%)`);
    onClose();
  };

  const handleExportPdf = () => {
    exportRubricToPDF(rubric, branding);
  };

  const handleCopyPortfolio = async () => {
    const text = formatPortfolioSummaryForCopy(plan, portfolioDraft);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPortfolio(true);
      window.setTimeout(() => setCopiedPortfolio(false), 2400);
    } catch {
      // Fallback ignored
    }
  };

  if (!caps.canUseRubricGenerator) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-label="Rúbricas Analíticas y Portafolio Docente"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg overflow-hidden rounded-[28px] border border-[#E8EAF0] bg-white p-6 sm:p-7 shadow-2xl space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#9884F4] text-white">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-mono text-[11px] font-semibold text-[#503BB0]">
                  Disponible en Plan Plus y Pro
                </p>
                <h2 className="font-display text-lg font-bold text-[#111214]">
                  Rúbricas Analíticas PDF y Portafolio MBE
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#111214] hover:bg-[#E8EAEE]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs leading-relaxed text-[#525866]">
            Genera rúbricas analíticas MINEDUC de 4 niveles con escala chilena 1,0 a 7,0 lista para imprimir en PDF, y prepara tu Módulo 1 del Portafolio de Evaluación Docente con checklist MBE y guía de reflexión.
          </p>

          <ul className="space-y-2 text-xs text-[#111214]">
            {[
              'Rúbrica analítica editable (Destacado / Logrado / Med. Logrado / Por Lograr)',
              'Tabla automática de notas 1,0 a 7,0 al 50%–70% de exigencia + PDF descargable',
              'Checklist Evaluación Docente Chile (MBE A.1, A.3, A.5, B.1 y B.2)',
              'Estudio de reflexión de secuencia de 3 clases (con apoyo IA en Plan PRO)',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2 rounded-xl bg-[#F6F7F9] px-3 py-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#503BB0]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-semibold text-[#525866] hover:text-[#111214]"
            >
              Volver
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPricing();
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C]"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ver Plan Plus ($2.990/m) o Pack 3m</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Generador de rúbricas y Portafolio Evaluación Docente"
      data-testid="rubric-portfolio-modal"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-[28px] border border-[#E8EAF0] w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#F6F7F9] border-b border-[#E8EAF0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono font-semibold text-[#503BB0]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Evaluación MINEDUC · Escala 1,0–7,0 y Módulo 1 MBE</span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#111214] mt-0.5">
              {activeTab === 'rubrica'
                ? 'Generador de Rúbrica Analítica'
                : 'Asistente de Portafolio · Evaluación Docente'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-white border border-[#E8EAF0] p-1">
              <button
                type="button"
                data-testid="tab-rubric-studio"
                onClick={() => setActiveTab('rubrica')}
                className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'rubrica'
                    ? 'bg-[#111214] text-white'
                    : 'text-[#525866] hover:text-[#111214]'
                }`}
              >
                Rúbrica Analítica PDF
              </button>
              <button
                type="button"
                data-testid="tab-portfolio-studio"
                onClick={() => setActiveTab('portafolio')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'portafolio'
                    ? 'bg-[#9884F4] text-white'
                    : 'text-[#525866] hover:text-[#111214]'
                }`}
              >
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Portafolio MBE</span>
              </button>
            </div>

            {activeTab === 'rubrica' && (
              <button
                type="button"
                onClick={() => setShowScale((v) => !v)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                  showScale
                    ? 'bg-[#111214] text-white border-[#111214]'
                    : 'bg-white text-[#111214] border-[#E8EAF0] hover:bg-[#F6F7F9]'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{showScale ? 'Ver criterios' : `Notas (${maxPoints} pts)`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ventana"
              className="w-9 h-9 rounded-full bg-white border border-[#E8EAF0] flex items-center justify-center text-[#111214] hover:bg-[#111214] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {activeTab === 'rubrica' ? (
          <>
            {/* Controls Strip */}
            <div className="px-5 sm:px-6 py-4 border-b border-[#E8EAF0] grid grid-cols-1 md:grid-cols-12 gap-3 bg-white">
              <div className="md:col-span-7">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                  Título del instrumento
                </label>
                <input
                  type="text"
                  value={rubric.title}
                  onChange={(e) => setRubric((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E8EAF0] text-sm font-semibold text-[#111214] focus:outline-none focus:border-[#111214]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] mb-1">
                  Exigencia nota 4,0 (%)
                </label>
                <select
                  value={rubric.exigenciaPct}
                  onChange={(e) =>
                    setRubric((prev) => ({ ...prev, exigenciaPct: Number(e.target.value) }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E8EAF0] text-sm font-semibold text-[#111214] bg-white focus:outline-none focus:border-[#111214]"
                >
                  <option value={50}>50% exigencia</option>
                  <option value={55}>55% exigencia</option>
                  <option value={60}>60% exigencia (estándar)</option>
                  <option value={65}>65% exigencia</option>
                  <option value={70}>70% exigencia</option>
                </select>
              </div>
              <div className="md:col-span-2 flex flex-col justify-end">
                <div className="px-3.5 py-2 rounded-xl bg-[#E8EE63]/40 border border-[#D7DE44] text-center">
                  <div className="text-[10px] font-bold uppercase text-[#565A16]">Puntaje Máx.</div>
                  <div className="font-display font-extrabold text-base text-[#111214] tabular-nums">
                    {maxPoints} pts
                  </div>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
              {showScale ? (
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-base text-[#111214]">
                      Escala de calificaciones chilena ({rubric.exigenciaPct}% de exigencia · {maxPoints} pts)
                    </h3>
                    <span className="text-xs text-[#6B7280]">
                      Nota 4,0 desde {Math.ceil((maxPoints * rubric.exigenciaPct) / 100)} pts
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                    {scaleRows.map((row) => {
                      const passing = row.approved;
                      return (
                        <div
                          key={row.points}
                          className={`p-2.5 rounded-xl border text-center ${
                            passing
                              ? 'bg-[#F6FBF7] border-[#CDEED7]'
                              : 'bg-[#FFF6F6] border-[#F7D4D4]'
                          }`}
                        >
                          <div className="text-[11px] font-semibold text-[#6B7280] tabular-nums">
                            {row.points} pts
                          </div>
                          <div
                            className={`font-display text-lg font-extrabold tabular-nums ${
                              passing ? 'text-[#166534]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {row.grade.toFixed(1).replace('.', ',')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  {rubric.criteria.map((criterion, index) => (
                    <div
                      key={criterion.id}
                      className="p-4 rounded-2xl border border-[#E8EAF0] bg-[#FAFBFD] space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-3 justify-between">
                        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                          <span className="w-6 h-6 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold flex items-center justify-center shrink-0">
                            {index + 1}
                          </span>
                          <input
                            type="text"
                            value={criterion.indicator}
                            onChange={(e) => updateCriterion(criterion.id, { indicator: e.target.value })}
                            placeholder="Nombre del criterio o indicador de evaluación"
                            className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-[#E8EAF0] text-sm font-semibold text-[#111214]"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#6B7280]">4 pts máx.</span>
                          <button
                            type="button"
                            onClick={() => removeCriterion(criterion.id)}
                            disabled={rubric.criteria.length <= 1}
                            aria-label="Eliminar criterio"
                            className="p-1.5 rounded-xl text-[#6B7280] hover:text-[#DC2626] hover:bg-white disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {(
                          [
                            ['destacado', 'Destacado (4)', 'border-[#85E8A8] bg-[#F2FCF5]'],
                            ['logrado', 'Competente / Logrado (3)', 'border-[#7CD4FA] bg-[#F0FAFF]'],
                            ['medianamente', 'Básico / Med. Logrado (2)', 'border-[#E8EE63] bg-[#FCFDED]'],
                            ['porLograr', 'Por Mejorar (1)', 'border-[#F26666]/40 bg-[#FFF5F5]'],
                          ] as const
                        ).map(([key, label, tone]) => (
                          <div key={key} className={`p-2.5 rounded-xl border ${tone}`}>
                            <div className="text-[11px] font-bold text-[#111214] mb-1">{label}</div>
                            <textarea
                              rows={3}
                              value={criterion[key]}
                              onChange={(e) => updateCriterion(criterion.id, { [key]: e.target.value })}
                              className="w-full text-xs text-[#2B2D33] bg-white/80 rounded-lg p-2 border border-black/5 focus:outline-none focus:border-[#111214] resize-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addCriterion}
                    className="w-full py-3 rounded-2xl border border-dashed border-[#CBD0DC] text-sm font-semibold text-[#111214] hover:bg-[#F6F7F9] flex items-center justify-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar criterio de evaluación
                  </button>
                </>
              )}
            </div>

            {/* Footer Actions */}
            <div className="px-5 sm:px-6 py-4 bg-[#F6F7F9] border-t border-[#E8EAF0] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#6B7280] tabular-nums">
                {rubric.criteria.length} criterios · {maxPoints} puntos totales · Nota 4,0 al {rubric.exigenciaPct}%
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="min-h-[40px] px-4 py-2 rounded-full bg-white border border-[#E8EAF0] text-xs font-bold text-[#111214] hover:bg-[#111214] hover:text-white flex items-center gap-2 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Descargar PDF con escala
                </button>
                <button
                  type="button"
                  onClick={handleInsert}
                  className="min-h-[40px] px-5 py-2 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold hover:opacity-90 flex items-center gap-2 transition-opacity"
                >
                  <Check className="w-3.5 h-3.5" />
                  Insertar en la planificación
                </button>
              </div>
            </div>
          </>
        ) : (
          /* TAB 2: Portafolio / Evaluación Docente Chile (Módulo 1 MBE) */
          <>
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              {/* Readiness Score Bar */}
              <div className="rounded-2xl border border-[#ECEEF2] bg-[#FAFBFD] p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="font-mono text-[11px] font-semibold text-[#503BB0]">
                    MÓDULO 1 · SECUENCIA DE 3 CLASES (MARCO PARA LA BUENA ENSEÑANZA)
                  </p>
                  <h3 className="font-display text-base font-bold text-[#111214]">
                    Preparación de esta clase: {readiness.readinessPct}% ({readiness.completedCount}/{readiness.totalCount} criterios)
                  </h3>
                  <p className="text-xs text-[#525866]">
                    Evaluamos automáticamente tu planificación actual y puedes marcar verificaciones manuales.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#6B7280] whitespace-nowrap">
                    Clase de la secuencia:
                  </span>
                  <div className="inline-flex rounded-full bg-white border border-[#E5E7EB] p-0.5">
                    {([1, 2, 3] as const).map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() =>
                          setPortfolioDraft((prev) => ({ ...prev, secuenciaClaseNumero: num }))
                        }
                        className={`h-8 w-8 rounded-full text-xs font-bold transition-colors ${
                          portfolioDraft.secuenciaClaseNumero === num
                            ? 'bg-[#111214] text-[#E8EE63]'
                            : 'text-[#525866] hover:text-[#111214]'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Checklist MBE */}
              <div className="space-y-2.5">
                <h4 className="font-display text-sm font-bold text-[#111214]">
                  Lista de chequeo MBE para Evaluación Docente
                </h4>
                <div className="grid grid-cols-1 gap-2.5">
                  {readiness.items.map((item) => (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                        item.checked
                          ? 'border-[#85E8A8] bg-[#F2FCF5]'
                          : 'border-[#ECEEF2] bg-white hover:border-[#111214]/25'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) =>
                          setPortfolioDraft((prev) => ({
                            ...prev,
                            manualChecks: {
                              ...prev.manualChecks,
                              [item.id]: e.target.checked,
                            },
                          }))
                        }
                        className="mt-1 h-4 w-4 rounded border-[#CBD0DC] accent-[#111214]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold text-[#503BB0]">
                            {item.mbeCriterion}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              item.autoPassed ? 'text-[#1A6B40]' : 'text-[#9A6700]'
                            }`}
                          >
                            {item.autoPassed
                              ? 'Detectado en tu planificación'
                              : 'Falta fortalecer en tu planificación'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-bold text-[#111214]">{item.title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#525866]">
                          {item.guidance}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Reflection Workspace (Pro unlocks full reflection & AI trigger) */}
              <div className="space-y-3 rounded-2xl border border-[#ECEEF2] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-[#111214]">
                      Cuaderno de Reflexión Pedagógica (Clase {portfolioDraft.secuenciaClaseNumero} de 3)
                    </h4>
                    <p className="text-[11px] text-[#6B7280]">
                      Se guarda automáticamente en tu navegador para copiarlo al portal DocenteMás.
                    </p>
                  </div>
                  {isPro && onTriggerPortfolioAi ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onTriggerPortfolioAi();
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revisar coherencia con IA PRO</span>
                    </button>
                  ) : !isPro ? (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenPricing();
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F4F1FE] px-3.5 py-1.5 text-[11px] font-semibold text-[#503BB0] hover:bg-[#EAE3FD] whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Revisión profunda IA en PRO</span>
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#525866]">
                      1. Contexto y características del curso
                    </label>
                    <textarea
                      rows={3}
                      value={portfolioDraft.contextoGrupo}
                      onChange={(e) =>
                        setPortfolioDraft((prev) => ({ ...prev, contextoGrupo: e.target.value }))
                      }
                      placeholder="Ej. Curso de 32 estudiantes heterogéneo en experiencia motriz, 2 estudiantes con apoyo PIE..."
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFBFD] p-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#525866]">
                      2. Fundamento de decisiones pedagógicas y DUA
                    </label>
                    <textarea
                      rows={3}
                      value={portfolioDraft.decisionPedagogica}
                      onChange={(e) =>
                        setPortfolioDraft((prev) => ({
                          ...prev,
                          decisionPedagogica: e.target.value,
                        }))
                      }
                      placeholder="Ej. Se organizó el trabajo en estaciones con dos niveles de complejidad para favorecer la autonomía..."
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFBFD] p-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#525866]">
                      3. Uso formativo del error y retroalimentación en cancha
                    </label>
                    <textarea
                      rows={3}
                      value={portfolioDraft.usoErrorFormativo}
                      onChange={(e) =>
                        setPortfolioDraft((prev) => ({
                          ...prev,
                          usoErrorFormativo: e.target.value,
                        }))
                      }
                      placeholder="Ej. Frente a pases imprecisos, se detuvo brevemente la estación para preguntar por la orientación del pie de apoyo..."
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFBFD] p-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#525866]">
                      4. Reflexión y ajuste para la próxima clase
                    </label>
                    <textarea
                      rows={3}
                      value={portfolioDraft.reflexionPostClase}
                      onChange={(e) =>
                        setPortfolioDraft((prev) => ({
                          ...prev,
                          reflexionPostClase: e.target.value,
                        }))
                      }
                      placeholder="Ej. En la clase siguiente aumentaré 5 minutos la fase de transferencia táctica y mantendré los grupos mixtos..."
                      className="w-full rounded-xl border border-[#E5E7EB] bg-[#FAFBFD] p-2.5 text-xs text-[#111214] focus:border-[#111214] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 bg-[#F6F7F9] border-t border-[#E8EAF0] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#6B7280]">
                Alineado al Marco para la Buena Enseñanza (MINEDUC Chile)
              </span>
              <button
                type="button"
                onClick={() => void handleCopyPortfolio()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C]"
              >
                {copiedPortfolio ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedPortfolio ? 'Texto copiado al portapapeles' : 'Copiar síntesis para DocenteMás'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
