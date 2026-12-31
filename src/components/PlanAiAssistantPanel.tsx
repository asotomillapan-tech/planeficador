import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Cpu,
  Lightbulb,
  Loader2,
  Lock,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import { CURRICULUM_OAS } from '../data/curriculum';
import {
  AiTokenUsageSummary,
  GeminiCorrectionResult,
  GeminiReviewResult,
  GeminiSuggestionsResult,
  LessonPlan,
  SubscriptionTier,
  UserRoleMode,
} from '../types';
import {
  fetchAiTokenUsage,
  runGeminiPlanAction,
} from '../services/geminiClient';
import {
  LocalPedagogicalCategory,
  LocalPedagogicalSuggestion,
  analyzePlanLocally,
  applyLocalSuggestionToPlan,
} from '../utils/localPedagogicalEngine';
import {
  buildLocalRainyDayAdaptation,
  detectPeDiscipline,
  runLocalExpertCorrection,
  runLocalExpertReview,
  runLocalExpertSuggestions,
} from '../utils/peExpertKnowledgeEngine';
import { getPlanCapabilities } from '../utils/subscriptionLogic';

interface PlanAiAssistantPanelProps {
  plan: LessonPlan;
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  onApplyPlanUpdate: (updatedPlan: LessonPlan, sectionChanged: string) => void;
  onShareInsightToChat?: (summaryText: string, sectionTag?: string) => void;
  onOpenPricing?: () => void;
}

function formatTokenCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

export const PlanAiAssistantPanel: React.FC<PlanAiAssistantPanelProps> = ({
  plan,
  roleMode,
  subscriptionTier,
  onApplyPlanUpdate,
  onShareInsightToChat,
  onOpenPricing,
}) => {
  const caps = getPlanCapabilities(subscriptionTier);
  const isCoachMode = roleMode === 'entrenador' || plan.context === 'academia';

  const [showChecklist, setShowChecklist] = useState(false);
  const [showGeminiDrawer, setShowGeminiDrawer] = useState(false);
  const [localCategoryFilter, setLocalCategoryFilter] = useState<'all' | LocalPedagogicalCategory>('all');
  const [appliedToast, setAppliedToast] = useState('');

  const [aiTokenUsage, setAiTokenUsage] = useState<AiTokenUsageSummary | null>(null);
  const [geminiAuthorized, setGeminiAuthorized] = useState(false);
  const [geminiLoading, setGeminiLoading] = useState<'review' | 'suggest' | 'correct' | null>(null);
  const [geminiError, setGeminiError] = useState('');
  const [resultSourceLabel, setResultSourceLabel] = useState('');
  const [activeAIPanel, setActiveAIPanel] = useState<'review' | 'suggest' | 'correct'>('review');
  const [reviewResult, setReviewResult] = useState<GeminiReviewResult | null>(null);
  const [suggestionsResult, setSuggestionsResult] = useState<GeminiSuggestionsResult | null>(null);
  const [correctionResult, setCorrectionResult] = useState<GeminiCorrectionResult | null>(null);

  const planActionAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!caps.canUseBasicGemini || !showGeminiDrawer) return;
    let active = true;
    fetchAiTokenUsage()
      .then((usage) => {
        if (active) setAiTokenUsage(usage);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [caps.canUseBasicGemini, showGeminiDrawer, subscriptionTier]);

  useEffect(() => {
    planActionAbortRef.current?.abort();
    setReviewResult(null);
    setSuggestionsResult(null);
    setCorrectionResult(null);
    setGeminiError('');
    setResultSourceLabel('');
    return () => {
      planActionAbortRef.current?.abort();
    };
  }, [plan.id]);

  const matchingOAs = useMemo(() => {
    const levelOAs = CURRICULUM_OAS.filter((oa) => oa.level === plan.level);
    return levelOAs.length > 0 ? levelOAs : CURRICULUM_OAS.slice(0, 6);
  }, [plan.level]);

  const selectedOAs = useMemo(
    () => matchingOAs.filter((oa) => plan.oaCodes.includes(oa.code)),
    [matchingOAs, plan.oaCodes]
  );

  const detectedDiscipline = useMemo(
    () => detectPeDiscipline(plan, selectedOAs),
    [plan, selectedOAs]
  );

  const localAnalysis = useMemo(
    () =>
      analyzePlanLocally(plan, matchingOAs, roleMode, {
        studentCount: plan.studentCount ?? null,
      }),
    [plan, matchingOAs, roleMode]
  );

  const visibleLocalSuggestions = useMemo(
    () =>
      localCategoryFilter === 'all'
        ? localAnalysis.suggestions
        : localAnalysis.suggestions.filter((s) => s.category === localCategoryFilter),
    [localAnalysis.suggestions, localCategoryFilter]
  );

  const flashApplied = useCallback((label: string) => {
    setAppliedToast(label);
    window.setTimeout(() => setAppliedToast(''), 2400);
  }, []);

  const handleApplyLocalSuggestion = (sug: LocalPedagogicalSuggestion) => {
    const updated = applyLocalSuggestionToPlan(plan, sug);
    onApplyPlanUpdate(updated, sug.fieldLabel);
    flashApplied(`Mejora aplicada en ${sug.fieldLabel}`);
  };

  // Primary 0-token local expert actions (instant, no Gemini API consumption)
  const handleLocalExpertAction = (action: 'review' | 'suggest' | 'correct') => {
    setGeminiError('');
    setActiveAIPanel(action);
    const meta = { studentCount: plan.studentCount ?? null };
    if (action === 'review') {
      setReviewResult(runLocalExpertReview(plan, matchingOAs, roleMode, meta));
      setResultSourceLabel(`Motor Experto EF (${detectedDiscipline.label}) · Instantáneo`);
    } else if (action === 'suggest') {
      setSuggestionsResult(runLocalExpertSuggestions(plan, matchingOAs, roleMode, meta));
      setResultSourceLabel(`Motor Experto EF (${detectedDiscipline.label}) · Instantáneo`);
    } else {
      setCorrectionResult(runLocalExpertCorrection(plan, matchingOAs, roleMode, meta));
      setResultSourceLabel(`Pulido Experto EF (${detectedDiscipline.label}) · Instantáneo`);
    }
  };

  const handleApplyRainyDay = () => {
    const { disciplineLabel, updatedPlan } = buildLocalRainyDayAdaptation(plan, matchingOAs);
    onApplyPlanUpdate(updatedPlan, 'Plan B Día de Lluvia');
    flashApplied(`Plan B de lluvia aplicado (${disciplineLabel})`);
  };

  // Optional external Gemini API action (explicit opt-in only)
  const handleGeminiAction = async (action: 'review' | 'suggest' | 'correct') => {
    if (!caps.canUseBasicGemini) {
      setGeminiError('Activa Plus o Pro para usar el análisis avanzado con Gemini.');
      return;
    }
    if (!geminiAuthorized) {
      setGeminiError('Marca primero la autorización para consultar Gemini IA.');
      return;
    }

    planActionAbortRef.current?.abort();
    const controller = new AbortController();
    planActionAbortRef.current = controller;

    setGeminiError('');
    setGeminiLoading(action);
    try {
      if (action === 'review') {
        const res = await runGeminiPlanAction({
          action: 'review',
          authorized: true,
          roleMode,
          plan,
          referenceOAs: matchingOAs,
          signal: controller.signal,
        });
        setReviewResult(res.data);
        setActiveAIPanel('review');
        if (res.usage) setAiTokenUsage(res.usage);
        setResultSourceLabel(res.cached ? 'Gemini IA · Caché (0 tokens)' : 'Gemini IA · Segunda opinión');
      } else if (action === 'suggest') {
        const res = await runGeminiPlanAction({
          action: 'suggest',
          authorized: true,
          roleMode,
          plan,
          referenceOAs: matchingOAs,
          signal: controller.signal,
        });
        setSuggestionsResult(res.data);
        setActiveAIPanel('suggest');
        if (res.usage) setAiTokenUsage(res.usage);
        setResultSourceLabel(res.cached ? 'Gemini IA · Caché (0 tokens)' : 'Gemini IA · Segunda opinión');
      } else {
        const res = await runGeminiPlanAction({
          action: 'correct',
          authorized: true,
          roleMode,
          plan,
          referenceOAs: matchingOAs,
          signal: controller.signal,
        });
        setCorrectionResult(res.data);
        setActiveAIPanel('correct');
        if (res.usage) setAiTokenUsage(res.usage);
        setResultSourceLabel(res.cached ? 'Gemini IA · Caché (0 tokens)' : 'Gemini IA · Corrección avanzada');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setGeminiError(
        err instanceof Error ? err.message : 'No fue posible consultar Gemini IA.'
      );
    } finally {
      if (planActionAbortRef.current === controller) {
        setGeminiLoading(null);
      }
    }
  };

  const applySingleCorrection = (
    key: keyof GeminiCorrectionResult['correctedFields'],
    proposed: string,
    label: string
  ) => {
    onApplyPlanUpdate({ ...plan, [key]: proposed }, label);
    flashApplied(`Aplicado en ${label}`);
  };

  const applyAllCorrections = () => {
    if (!correctionResult) return;
    const cf = correctionResult.correctedFields;
    onApplyPlanUpdate(
      {
        ...plan,
        objetivoClase: cf.objetivoClase || plan.objetivoClase,
        aptitudesHabilidades: cf.aptitudesHabilidades || plan.aptitudesHabilidades,
        actitudes: cf.actitudes || plan.actitudes,
        inicio: cf.inicio || plan.inicio,
        desarrollo: cf.desarrollo || plan.desarrollo,
        cierre: cf.cierre || plan.cierre,
        evaluacion: cf.evaluacion || plan.evaluacion,
        adaptacionesDUA: cf.adaptacionesDUA || plan.adaptacionesDUA,
      },
      'Pulido Experto EF'
    );
    flashApplied('Mejora completa aplicada a la planificación');
  };

  return (
    <div className="space-y-3 p-4 max-h-[680px] overflow-y-auto" data-testid="collab-ai-panel">
      {appliedToast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-[#F2FFCC] px-3 py-2 text-xs font-semibold text-[#3B5200]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{appliedToast}</span>
        </div>
      )}

      {/* 1. UNIFIED SIMPLE LOCAL EXPERT ASSISTANT (0 GEMINI TOKENS) */}
      <section
        aria-label="Asistente Experto de Educación Física"
        data-testid="collab-local-ai-engine"
        className="rounded-2xl border border-[#E5E5E5] bg-white p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F0F0F] text-[#C7FF2E]">
              <Cpu className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h4 className="font-display text-xs font-bold text-[#0F0F0F] truncate">
                Asistente Experto EF
              </h4>
              <p className="font-mono text-[10px] font-semibold text-[#3B5200] truncate">
                {detectedDiscipline.label} · Motor interno
              </p>
            </div>
          </div>
          <span
            data-testid="collab-local-score"
            className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ${
              localAnalysis.overallScore >= 55
                ? 'bg-[#F2FFCC] text-[#3B5200]'
                : 'bg-[#FCEEEC] text-[#B84A47]'
            }`}
          >
            {localAnalysis.overallScore}%
          </span>
        </div>

        {/* 3 Clean Primary 1-Click Actions (Instant · 0 Tokens) */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => handleLocalExpertAction('review')}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#0F0F0F] px-2 py-2.5 text-[11px] font-bold text-white hover:bg-[#2E2E2E] transition-colors"
          >
            <ShieldCheck className="h-4 w-4 text-[#C7FF2E]" aria-hidden="true" />
            <span>Revisar</span>
          </button>
          <button
            type="button"
            onClick={() => handleLocalExpertAction('suggest')}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-2.5 text-[11px] font-bold text-[#0F0F0F] hover:bg-[#F4F4F4] transition-colors"
          >
            <Lightbulb className="h-4 w-4 text-[#3B5200]" aria-hidden="true" />
            <span>Ideas / DUA</span>
          </button>
          <button
            type="button"
            onClick={() => handleLocalExpertAction('correct')}
            className="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#C7FF2E] px-2 py-2.5 text-[11px] font-bold text-[#0F0F0F] hover:bg-[#B8F01D] transition-colors"
          >
            <Wand2 className="h-4 w-4 text-[#0F0F0F]" aria-hidden="true" />
            <span>Pulir</span>
          </button>
        </div>

        {/* Quick Utility Row: Rainy Day Plan B + Collapsible Checklist */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleApplyRainyDay}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-3 py-1.5 text-[11px] font-semibold text-[#0F0F0F] hover:bg-[#F2FFCC] hover:text-[#3B5200] transition-colors"
          >
            <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Plan B lluvia</span>
          </button>
          <button
            type="button"
            onClick={() => setShowChecklist((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F4] px-3 py-1.5 text-[11px] font-semibold text-[#525252] hover:bg-[#E5E5E5] transition-colors"
          >
            <span>Checklist ({localAnalysis.suggestions.length})</span>
            {showChecklist ? (
              <ChevronUp className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Collapsible 5-Axis Checklist */}
        {showChecklist && (
          <div className="space-y-2.5 border-t border-[#E5E5E5] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F4F4F4] px-3 py-2 text-[11px]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#0F0F0F]">
                <Clock className="h-3 w-3 text-[#525252]" aria-hidden="true" />
                {localAnalysis.detectedMinutes.inicio ?? '—'}+{localAnalysis.detectedMinutes.desarrollo ?? '—'}+{localAnalysis.detectedMinutes.cierre ?? '—'} min
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#3B5200]">
                <Users className="h-3 w-3" aria-hidden="true" />
                {plan.studentCount ? `${plan.studentCount} est.` : localAnalysis.groupContext.stageLabel}
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setLocalCategoryFilter('all')}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                  localCategoryFilter === 'all'
                    ? 'bg-[#0F0F0F] text-white'
                    : 'bg-[#F4F4F4] text-[#525252]'
                }`}
              >
                Todos ({localAnalysis.suggestions.length})
              </button>
              {localAnalysis.categories.map((cat) => {
                const count = localAnalysis.suggestions.filter((s) => s.category === cat.category).length;
                const active = localCategoryFilter === cat.category;
                return (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => setLocalCategoryFilter(active ? 'all' : cat.category)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      active ? 'bg-[#0F0F0F] text-[#C7FF2E]' : 'bg-[#F4F4F4] text-[#0F0F0F]'
                    }`}
                  >
                    {cat.label}
                    {count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>

            {visibleLocalSuggestions.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-[#F2FFCC]/70 p-2.5 text-[11px] font-medium text-[#3B5200]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Sin pendientes en esta dimensión.</span>
              </div>
            ) : (
              <div className="space-y-2 max-h-[210px] overflow-y-auto pr-0.5" data-testid="collab-local-suggestions">
                {visibleLocalSuggestions.map((sug) => (
                  <div
                    key={sug.id}
                    className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] font-bold text-[#0F0F0F]">
                        {sug.fieldLabel}
                      </span>
                      <button
                        type="button"
                        data-testid={`collab-apply-local-${sug.id}`}
                        onClick={() => handleApplyLocalSuggestion(sug)}
                        className="shrink-0 rounded-full bg-[#0F0F0F] px-2.5 py-0.5 text-[10px] font-bold text-[#C7FF2E] hover:bg-[#2E2E2E]"
                      >
                        Aplicar
                      </button>
                    </div>
                    <p className="text-[11px] text-[#525252] leading-snug">{sug.recommendation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Unified Results Area (for both Local Expert & optional Gemini) */}
        {(reviewResult || suggestionsResult || correctionResult) && (
          <div className="border-t border-[#E5E5E5] pt-3 space-y-2.5">
            {resultSourceLabel && (
              <p className="font-mono text-[10px] font-semibold text-[#3B5200]">
                {resultSourceLabel}
              </p>
            )}

            <div className="flex items-center gap-1 rounded-xl bg-[#F4F4F4] p-1">
              {reviewResult && (
                <button
                  type="button"
                  onClick={() => setActiveAIPanel('review')}
                  className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                    activeAIPanel === 'review' ? 'bg-[#0F0F0F] text-white' : 'text-[#808080]'
                  }`}
                >
                  Revisión
                </button>
              )}
              {suggestionsResult && (
                <button
                  type="button"
                  onClick={() => setActiveAIPanel('suggest')}
                  className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                    activeAIPanel === 'suggest' ? 'bg-[#0F0F0F] text-white' : 'text-[#808080]'
                  }`}
                >
                  Ideas
                </button>
              )}
              {correctionResult && (
                <button
                  type="button"
                  onClick={() => setActiveAIPanel('correct')}
                  className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                    activeAIPanel === 'correct' ? 'bg-[#0F0F0F] text-white' : 'text-[#808080]'
                  }`}
                >
                  Pulido
                </button>
              )}
            </div>

            {activeAIPanel === 'review' && reviewResult && (
              <div className="space-y-2 text-[11px]">
                <div
                  className={`flex items-center gap-2 rounded-xl p-2.5 font-semibold ${
                    reviewResult.verdict === 'no_corresponde'
                      ? 'bg-[#FCEEEC] text-[#B84A47]'
                      : 'bg-[#F2FFCC] text-[#3B5200]'
                  }`}
                >
                  {reviewResult.verdict === 'cumple' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : reviewResult.verdict === 'no_corresponde' ? (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{reviewResult.verdictLabel}</span>
                </div>
                <p className="text-[#0F0F0F] leading-relaxed">{reviewResult.summary}</p>
                {reviewResult.gaps.length > 0 && (
                  <ul className="list-disc space-y-1 rounded-xl bg-[#FAFAFA] p-2.5 pl-6 text-[#525252]">
                    {reviewResult.gaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                )}
                {onShareInsightToChat && (
                  <button
                    type="button"
                    onClick={() =>
                      onShareInsightToChat(
                        `Revisión EF (${reviewResult.verdictLabel}): ${reviewResult.summary}`,
                        'General'
                      )
                    }
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4]"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Compartir en el chat
                  </button>
                )}
              </div>
            )}

            {activeAIPanel === 'suggest' && suggestionsResult && (
              <div className="space-y-2 text-[11px]">
                <p className="text-[#0F0F0F] leading-relaxed">{suggestionsResult.overview}</p>
                {suggestionsResult.suggestions.map((sug, i) => (
                  <div key={i} className="rounded-xl bg-[#FAFAFA] p-2.5 space-y-1">
                    <span className="font-bold text-[#0F0F0F]">{sug.section}</span>
                    <p className="text-[#525252] leading-snug">{sug.recommendation}</p>
                  </div>
                ))}
              </div>
            )}

            {activeAIPanel === 'correct' && correctionResult && (
              <div className="space-y-2 text-[11px]">
                <p className="text-[#0F0F0F] leading-relaxed">{correctionResult.rationale}</p>
                <button
                  type="button"
                  onClick={applyAllCorrections}
                  className="w-full rounded-full bg-[#0F0F0F] px-3 py-2 text-xs font-semibold text-[#C7FF2E] hover:bg-[#2E2E2E]"
                >
                  Aplicar todo a la planificación
                </button>
                {(
                  [
                    ['objetivoClase', 'Objetivo'],
                    ['inicio', 'Inicio'],
                    ['desarrollo', 'Desarrollo'],
                    ['cierre', 'Cierre'],
                    ['evaluacion', 'Evaluación'],
                    ['adaptacionesDUA', 'DUA'],
                  ] as const
                ).map(([key, label]) => {
                  const proposed = correctionResult.correctedFields[key];
                  if (!proposed) return null;
                  return (
                    <div key={key} className="rounded-xl bg-[#FAFAFA] p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0F0F0F]">{label}</span>
                        <button
                          type="button"
                          onClick={() => applySingleCorrection(key, proposed, label)}
                          className="rounded-full bg-[#0F0F0F] px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-[#2E2E2E]"
                        >
                          Aplicar
                        </button>
                      </div>
                      <p className="whitespace-pre-line text-[#525252] line-clamp-3">
                        {proposed}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. OPTIONAL COLLAPSIBLE GEMINI DRAWER (Zero accidental token burn) */}
      <section
        aria-label="Gemini IA opcional"
        data-testid="collab-gemini-section"
        className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setShowGeminiDrawer((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4] transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
            <span>Profundizar con Gemini IA (opcional)</span>
          </span>
          {showGeminiDrawer ? (
            <ChevronUp className="h-4 w-4 text-[#808080]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#808080]" aria-hidden="true" />
          )}
        </button>

        {showGeminiDrawer && (
          <div className="border-t border-[#E5E5E5] bg-white p-3.5 space-y-2.5">
            {!caps.canUseBasicGemini ? (
              <div className="space-y-2 text-[11px] text-[#525252]">
                <p className="flex items-center gap-1.5 font-semibold text-[#0F0F0F]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  Disponible en Plus y Pro
                </p>
                <p>
                  El Motor Experto EF de arriba ya cubre el 90% de tus clases gratis. Si quieres una redacción generativa externa, activa Plus o Pro.
                </p>
                {onOpenPricing && (
                  <button
                    type="button"
                    onClick={onOpenPricing}
                    className="w-full rounded-full bg-[#0F0F0F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#2E2E2E]"
                  >
                    Ver planes →
                  </button>
                )}
              </div>
            ) : (
              <>
                {aiTokenUsage && (
                  <div
                    data-testid="collab-ai-token-ledger"
                    className="flex items-center justify-between rounded-xl bg-[#F4F4F4] px-3 py-2 text-[10px] font-mono text-[#525252]"
                  >
                    <span>Cuota Gemini ({aiTokenUsage.monthKey})</span>
                    <span className="font-bold text-[#3B5200]">
                      {aiTokenUsage.isUnlimited
                        ? 'Ilimitado'
                        : `${formatTokenCount(aiTokenUsage.tokensRemaining)} disp.`}
                    </span>
                  </div>
                )}

                <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-[#F4F4F4] p-2.5 text-[11px] text-[#525252]">
                  <input
                    type="checkbox"
                    data-testid="collab-gemini-authorize"
                    checked={geminiAuthorized}
                    onChange={(e) => {
                      setGeminiAuthorized(e.target.checked);
                      if (e.target.checked) setGeminiError('');
                    }}
                    className="mt-0.5 h-3.5 w-3.5 rounded accent-[#0F0F0F]"
                  />
                  <span>Usar mi cuota externa de Gemini para esta consulta puntual.</span>
                </label>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    data-testid="collab-gemini-review-btn"
                    disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                    onClick={() => void handleGeminiAction('review')}
                    className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl bg-[#0F0F0F] px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-[#2E2E2E] disabled:opacity-40"
                  >
                    {geminiLoading === 'review' ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Revisar'}
                  </button>
                  <button
                    type="button"
                    data-testid="collab-gemini-suggest-btn"
                    disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                    onClick={() => void handleGeminiAction('suggest')}
                    className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-2 py-1.5 text-[11px] font-semibold text-[#0F0F0F] hover:bg-[#E5E5E5] disabled:opacity-40"
                  >
                    {geminiLoading === 'suggest' ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Ideas'}
                  </button>
                  <button
                    type="button"
                    data-testid="collab-gemini-correct-btn"
                    disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                    onClick={() => void handleGeminiAction('correct')}
                    className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl bg-[#C7FF2E] px-2 py-1.5 text-[11px] font-bold text-[#0F0F0F] hover:bg-[#B8F01D] disabled:opacity-40"
                  >
                    {geminiLoading === 'correct' ? <Loader2 className="h-3 w-3 animate-spin" /> : isCoachMode ? 'Ajustar' : 'Pulir'}
                  </button>
                </div>

                {geminiError && (
                  <div role="alert" className="rounded-xl bg-[#FCEEEC] p-2 text-[11px] font-medium text-[#B84A47]">
                    {geminiError}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
