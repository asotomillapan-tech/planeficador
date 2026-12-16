import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Lightbulb,
  Loader2,
  Lock,
  MessageSquarePlus,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
} from 'lucide-react';
import { CURRICULUM_OAS } from '../data/curriculum';
import {
  AiTokenUsageSummary,
  GeminiCorrectionResult,
  GeminiRealtimeResult,
  GeminiRealtimeTip,
  GeminiReviewResult,
  GeminiSuggestionsResult,
  LessonPlan,
  SubscriptionTier,
  UserRoleMode,
} from '../types';
import {
  fetchAiTokenUsage,
  runGeminiPlanAction,
  runGeminiRealtimeAssist,
} from '../services/geminiClient';
import {
  LocalPedagogicalCategory,
  LocalPedagogicalSuggestion,
  analyzePlanLocally,
  applyLocalSuggestionToPlan,
} from '../utils/localPedagogicalEngine';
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

  const [localCategoryFilter, setLocalCategoryFilter] = useState<'all' | LocalPedagogicalCategory>('all');
  const [appliedToast, setAppliedToast] = useState('');

  const [aiTokenUsage, setAiTokenUsage] = useState<AiTokenUsageSummary | null>(null);
  const [geminiAuthorized, setGeminiAuthorized] = useState(false);
  const [geminiLoading, setGeminiLoading] = useState<'review' | 'suggest' | 'correct' | null>(null);
  const [geminiError, setGeminiError] = useState('');
  const [lastGeminiCostNote, setLastGeminiCostNote] = useState('');
  const [activeAIPanel, setActiveAIPanel] = useState<'review' | 'suggest' | 'correct'>('review');
  const [reviewResult, setReviewResult] = useState<GeminiReviewResult | null>(null);
  const [suggestionsResult, setSuggestionsResult] = useState<GeminiSuggestionsResult | null>(null);
  const [correctionResult, setCorrectionResult] = useState<GeminiCorrectionResult | null>(null);

  const [realtimeLoading, setRealtimeLoading] = useState(false);
  const [realtimeResult, setRealtimeResult] = useState<GeminiRealtimeResult | null>(null);
  const [realtimeError, setRealtimeError] = useState('');

  useEffect(() => {
    let active = true;
    fetchAiTokenUsage()
      .then((usage) => {
        if (active) setAiTokenUsage(usage);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, [subscriptionTier]);

  // Reset Gemini results when switching to a different collaborative plan
  useEffect(() => {
    setReviewResult(null);
    setSuggestionsResult(null);
    setCorrectionResult(null);
    setRealtimeResult(null);
    setGeminiError('');
    setRealtimeError('');
    setLastGeminiCostNote('');
  }, [plan.id]);

  const matchingOAs = useMemo(() => {
    const levelOAs = CURRICULUM_OAS.filter((oa) => oa.level === plan.level);
    return levelOAs.length > 0 ? levelOAs : CURRICULUM_OAS.slice(0, 6);
  }, [plan.level]);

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

  const flashApplied = (label: string) => {
    setAppliedToast(label);
    window.setTimeout(() => setAppliedToast(''), 2200);
  };

  const handleApplyLocalSuggestion = (sug: LocalPedagogicalSuggestion) => {
    const updated = applyLocalSuggestionToPlan(plan, sug);
    onApplyPlanUpdate(updated, sug.fieldLabel);
    flashApplied(`Mejora aplicada en ${sug.fieldLabel}`);
  };

  const handleGeminiAction = async (action: 'review' | 'suggest' | 'correct') => {
    if (!caps.canUseBasicGemini) {
      setGeminiError('Activa Plus o Pro para utilizar el Asistente Pedagógico IA.');
      return;
    }
    if (!geminiAuthorized) {
      setGeminiError('Marca primero la casilla de autorización para analizar el borrador con el Asistente IA.');
      return;
    }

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
        });
        setReviewResult(res.data);
        setActiveAIPanel('review');
        if (res.usage) setAiTokenUsage(res.usage);
        setLastGeminiCostNote('Revisión curricular IA completada.');
      } else if (action === 'suggest') {
        const res = await runGeminiPlanAction({
          action: 'suggest',
          authorized: true,
          roleMode,
          plan,
          referenceOAs: matchingOAs,
        });
        setSuggestionsResult(res.data);
        setActiveAIPanel('suggest');
        if (res.usage) setAiTokenUsage(res.usage);
        setLastGeminiCostNote('Sugerencias pedagógicas IA generadas.');
      } else {
        const res = await runGeminiPlanAction({
          action: 'correct',
          authorized: true,
          roleMode,
          plan,
          referenceOAs: matchingOAs,
        });
        setCorrectionResult(res.data);
        setActiveAIPanel('correct');
        if (res.usage) setAiTokenUsage(res.usage);
        setLastGeminiCostNote('Corrección de redacción completada.');
      }
    } catch (err) {
      setGeminiError(
        err instanceof Error ? err.message : 'No fue posible consultar al Asistente IA.'
      );
    } finally {
      setGeminiLoading(null);
    }
  };

  const triggerRealtimePulse = useCallback(async () => {
    if (!caps.canUseRealtimeGemini || !geminiAuthorized) return;
    setRealtimeLoading(true);
    setRealtimeError('');
    try {
      const res = await runGeminiRealtimeAssist({
        authorized: true,
        roleMode,
        plan,
        referenceOAs: matchingOAs,
        activeField: 'desarrollo',
      });
      setRealtimeResult(res.data);
      if (res.usage) setAiTokenUsage(res.usage);
    } catch (err) {
      setRealtimeError(
        err instanceof Error ? err.message : 'No se pudo obtener el pulso IA.'
      );
    } finally {
      setRealtimeLoading(false);
    }
  }, [caps.canUseRealtimeGemini, geminiAuthorized, roleMode, plan, matchingOAs]);

  const applyRealtimeTip = (tip: GeminiRealtimeTip) => {
    onApplyPlanUpdate({ ...plan, [tip.field]: tip.suggestedText }, tip.fieldLabel);
    flashApplied(`Aplicado en ${tip.fieldLabel}`);
  };

  const applySingleCorrection = (
    key: keyof GeminiCorrectionResult['correctedFields'],
    proposed: string,
    label: string
  ) => {
    onApplyPlanUpdate({ ...plan, [key]: proposed }, label);
    flashApplied(`Corrección aplicada en ${label}`);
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
      'Corrección IA'
    );
    flashApplied('Corrección completa aplicada a la sala');
  };

  return (
    <div className="space-y-4 p-4 max-h-[680px] overflow-y-auto" data-testid="collab-ai-panel">
      {appliedToast && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-[#D7F5E3] px-3 py-2 text-xs font-semibold text-[#14532D]"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{appliedToast}</span>
        </div>
      )}

      {/* 1. DIAGNÓSTICO CURRICULAR INSTANTÁNEO */}
      <section
        aria-label="Diagnóstico curricular instantáneo"
        data-testid="collab-local-ai-engine"
        className="rounded-2xl border border-[#E6E8EE] bg-white p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#E8EE63] text-[#111214]">
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h4 className="font-display text-xs font-bold text-[#111214]">
                Diagnóstico Curricular
              </h4>
            </div>
            <p className="mt-1 text-[11px] text-[#525866]">
              Revisión instantánea de tiempos, DUA, seguridad en cancha, evaluación y Bases MINEDUC.
            </p>
          </div>
          <span
            data-testid="collab-local-score"
            className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
              localAnalysis.overallScore >= 80
                ? 'bg-[#D7F5E3] text-[#14532D]'
                : localAnalysis.overallScore >= 55
                ? 'bg-[#F4F1D6] text-[#5C4D0F]'
                : 'bg-[#FCEEEC] text-[#B84A47]'
            }`}
          >
            {localAnalysis.overallScore}%
          </span>
        </div>

        {/* Detected Minutes & Context Bar */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F7F9] px-3 py-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#111214]">
              <Clock className="h-3.5 w-3.5 text-[#525866]" aria-hidden="true" />
              {localAnalysis.detectedMinutes.fromExplicitBlocks
                ? 'Tiempos por bloque'
                : 'Tiempos detectados'}
            </span>
            <span className="font-mono text-[11px] font-semibold text-[#4B5563] tabular-nums">
              {localAnalysis.detectedMinutes.inicio ?? '—'} + {localAnalysis.detectedMinutes.desarrollo ?? '—'} + {localAnalysis.detectedMinutes.cierre ?? '—'} min / {localAnalysis.detectedMinutes.targetDuration} min
            </span>
          </div>

          <div className="rounded-xl bg-[#F8F9FB] border border-[#ECEEF2] px-3 py-2 text-[11px] space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-[#111214]">
                <Users className="h-3 w-3 text-[#503BB0]" aria-hidden="true" />
                {localAnalysis.groupContext.stageLabel}
              </span>
              <span className="font-mono text-[10px] font-bold text-[#503BB0] tabular-nums">
                {plan.studentCount ? `${plan.studentCount} est.` : 'Sin n° alumnos'}
              </span>
            </div>
            <p className="text-[10px] text-[#525866] leading-snug">
              {localAnalysis.groupContext.organizationHint}
            </p>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setLocalCategoryFilter('all')}
            className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${
              localCategoryFilter === 'all'
                ? 'bg-[#111214] text-white'
                : 'bg-[#F4F5F7] text-[#525866] hover:bg-[#E8EAEE]'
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
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#111214] text-[#E8EE63]'
                    : 'bg-[#F6F7F9] text-[#111214] hover:bg-[#ECEEF2]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    cat.status === 'ok'
                      ? 'bg-emerald-500'
                      : cat.status === 'atencion'
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`}
                />
                {cat.label}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        {/* Actionable Local Suggestions */}
        {visibleLocalSuggestions.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl bg-[#D7F5E3]/70 p-2.5 text-[11px] font-medium text-[#14532D]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Sin pendientes en esta dimensión. La clase colaborativa cumple los criterios clave.</span>
          </div>
        ) : (
          <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5" data-testid="collab-local-suggestions">
            {visibleLocalSuggestions.map((sug) => (
              <div
                key={sug.id}
                className="rounded-xl border border-[#ECEEF2] bg-[#FAFBFD] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                        sug.priority === 'alta'
                          ? 'bg-[#FCEEEC] text-[#B84A47]'
                          : sug.priority === 'media'
                          ? 'bg-[#F4F1D6] text-[#5C4D0F]'
                          : 'bg-[#EEF0F3] text-[#4B5563]'
                      }`}
                    >
                      {sug.priority}
                    </span>
                    <span className="truncate text-[11px] font-bold text-[#111214]">
                      {sug.categoryLabel} · {sug.fieldLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid={`collab-apply-local-${sug.id}`}
                    onClick={() => handleApplyLocalSuggestion(sug)}
                    className="shrink-0 rounded-full bg-[#111214] px-2.5 py-1 text-[10px] font-bold text-[#E8EE63] hover:bg-[#24262C] transition-colors"
                  >
                    Aplicar
                  </button>
                </div>
                <p className="text-[11px] font-medium text-[#4B5563]">{sug.issue}</p>
                <p className="text-[11px] text-[#111214] leading-snug">{sug.recommendation}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. ASISTENTE PEDAGÓGICO IA */}
      {!caps.canUseBasicGemini ? (
        <section
          aria-label="Asistente Pedagógico IA disponible en Plus y Pro"
          className="rounded-2xl border border-[#E6E8EE] bg-white p-4 space-y-3"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#111214] text-white">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <h4 className="font-display text-xs font-bold text-[#111214]">
                Asistente Pedagógico IA
              </h4>
              <p className="font-mono text-[10px] text-[#6B7280]">Disponible en Plus y Pro</p>
            </div>
          </div>
          <p className="text-[11px] text-[#525866] leading-relaxed">
            Activa Plus o Pro para sumar revisión curricular profunda, sugerencias didácticas avanzadas y corrección de redacción en tus salas colaborativas.
          </p>
          {onOpenPricing && (
            <button
              type="button"
              onClick={onOpenPricing}
              className="inline-flex min-h-[36px] w-full items-center justify-center rounded-full bg-[#111214] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#26282E]"
            >
              Ver planes →
            </button>
          )}
        </section>
      ) : (
        <section
          aria-label="Asistente pedagógico IA en sala colaborativa"
          data-testid="collab-gemini-section"
          className="rounded-2xl border border-[#E6E8EE] bg-white p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="flex items-center gap-1.5 font-display text-xs font-bold text-[#111214]">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#9884F4] text-white">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                Asistente Pedagógico IA
              </h4>
              <p className="mt-1 text-[11px] text-[#6B7280]">
                Analiza, enriquece y pule esta planificación compartida manteniendo el estilo del equipo.
              </p>
            </div>
          </div>

          {aiTokenUsage && (
            <div
              data-testid="collab-ai-token-ledger"
              className="rounded-xl bg-[#F6F7F9] p-3 space-y-1.5 text-[11px]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#111214]">
                  Cuota IA ({aiTokenUsage.monthKey})
                </span>
                <span className="font-mono text-[10px] font-bold text-[#503BB0] tabular-nums">
                  {aiTokenUsage.isUnlimited
                    ? 'Ilimitado'
                    : `${formatTokenCount(aiTokenUsage.tokensRemaining)} disp.`}
                </span>
              </div>
              {!aiTokenUsage.isUnlimited && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
                  <div
                    className={`h-full rounded-full ${
                      aiTokenUsage.usagePct >= 90
                        ? 'bg-[#B84A47]'
                        : aiTokenUsage.usagePct >= 70
                        ? 'bg-amber-500'
                        : 'bg-[#7C5DF9]'
                    }`}
                    style={{ width: `${Math.min(100, aiTokenUsage.usagePct)}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Explicit Authorization */}
          <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-[#F6F7F9] p-2.5 text-[11px] text-[#4B5563]">
            <input
              type="checkbox"
              data-testid="collab-gemini-authorize"
              checked={geminiAuthorized}
              onChange={(e) => {
                setGeminiAuthorized(e.target.checked);
                if (e.target.checked) setGeminiError('');
              }}
              className="mt-0.5 h-3.5 w-3.5 rounded accent-[#111214]"
            />
            <span>
              <strong className="text-[#111214]">Autorizo el análisis IA</strong> sobre esta planificación colaborativa cuando lo solicite.
            </span>
          </label>

          {/* PRO On-Demand Quick Pulse */}
          {caps.canUseRealtimeGemini && (
            <div className="rounded-xl bg-[#111214] p-3 text-white space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                  <Radio className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
                  Pulso IA Rápido (PRO)
                </span>
                <button
                  type="button"
                  disabled={!geminiAuthorized || realtimeLoading || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                  onClick={() => void triggerRealtimePulse()}
                  className="inline-flex items-center gap-1 rounded-full bg-[#E8EE63] px-2.5 py-1 text-[10px] font-bold text-[#111214] hover:bg-[#DFE64E] disabled:opacity-40"
                >
                  {realtimeLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                  )}
                  {realtimeLoading ? 'Analizando...' : 'Pedir pulso'}
                </button>
              </div>
              {realtimeError && (
                <p className="rounded-lg bg-[#FCEEEC] p-2 text-[10px] font-medium text-[#B84A47]">
                  {realtimeError}
                </p>
              )}
              {realtimeResult && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] text-white/90 leading-snug">{realtimeResult.pulseSummary}</p>
                  {realtimeResult.liveTips.map((tip) => (
                    <div key={tip.id} className="rounded-lg bg-white/10 p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-[#E8EE63]">{tip.fieldLabel}</span>
                        <button
                          type="button"
                          onClick={() => applyRealtimeTip(tip)}
                          className="rounded-full bg-[#E8EE63] px-2 py-0.5 text-[10px] font-bold text-[#111214]"
                        >
                          Aplicar
                        </button>
                      </div>
                      <p className="text-[10px] text-white/80">{tip.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3 Explicit Action Buttons */}
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              data-testid="collab-gemini-review-btn"
              disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
              onClick={() => void handleGeminiAction('review')}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#111214] px-3 py-2 text-xs font-semibold text-white hover:bg-[#26282E] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] transition-colors"
            >
              {geminiLoading === 'review' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {isCoachMode ? 'Revisar carga y estructura' : 'Revisar según Bases'}
            </button>
            <button
              type="button"
              data-testid="collab-gemini-suggest-btn"
              disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
              onClick={() => void handleGeminiAction('suggest')}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] px-3 py-2 text-xs font-semibold text-[#111214] hover:bg-[#ECEEF2] disabled:opacity-50 transition-colors"
            >
              {geminiLoading === 'suggest' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Sugerencias IA avanzadas
            </button>
            <button
              type="button"
              data-testid="collab-gemini-correct-btn"
              disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
              onClick={() => void handleGeminiAction('correct')}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#E8EE63] px-3 py-2 text-xs font-bold text-[#111214] hover:bg-[#DFE64E] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] transition-colors"
            >
              {geminiLoading === 'correct' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Corregir manteniendo tono del equipo
            </button>
          </div>

          {lastGeminiCostNote && (
            <p className="rounded-xl bg-[#F6F7F9] px-3 py-1.5 font-mono text-[10px] text-[#525866]">
              {lastGeminiCostNote}
            </p>
          )}

          {geminiError && (
            <div role="alert" className="rounded-xl bg-[#FCEEEC] p-2.5 text-[11px] font-medium text-[#B84A47]">
              {geminiError}
            </div>
          )}

          {/* Results Area */}
          {(reviewResult || suggestionsResult || correctionResult) && (
            <div className="border-t border-[#ECEEF2] pt-3 space-y-3">
              <div className="flex items-center gap-1 rounded-xl bg-[#F4F5F7] p-1">
                {reviewResult && (
                  <button
                    type="button"
                    onClick={() => setActiveAIPanel('review')}
                    className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                      activeAIPanel === 'review' ? 'bg-[#111214] text-white' : 'text-[#6B7280]'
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
                      activeAIPanel === 'suggest' ? 'bg-[#111214] text-white' : 'text-[#6B7280]'
                    }`}
                  >
                    Sugerencias
                  </button>
                )}
                {correctionResult && (
                  <button
                    type="button"
                    onClick={() => setActiveAIPanel('correct')}
                    className={`flex-1 rounded-lg py-1 text-[11px] font-semibold ${
                      activeAIPanel === 'correct' ? 'bg-[#111214] text-white' : 'text-[#6B7280]'
                    }`}
                  >
                    Corrección
                  </button>
                )}
              </div>

              {activeAIPanel === 'review' && reviewResult && (
                <div className="space-y-2.5 text-[11px]">
                  <div
                    className={`flex items-center gap-2 rounded-xl p-2.5 font-semibold ${
                      reviewResult.verdict === 'cumple'
                        ? 'bg-[#D7F5E3] text-[#14532D]'
                        : reviewResult.verdict === 'no_corresponde'
                        ? 'bg-[#FCEEEC] text-[#B84A47]'
                        : 'bg-[#F4F1D6] text-[#5C4D0F]'
                    }`}
                  >
                    {reviewResult.verdict === 'cumple' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : reviewResult.verdict === 'no_corresponde' ? (
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>Dictamen: {reviewResult.verdictLabel}</span>
                  </div>
                  <p className="text-[#111214] leading-relaxed">{reviewResult.summary}</p>
                  {reviewResult.gaps.length > 0 && (
                    <div className="rounded-xl bg-[#F8F9FB] p-2.5">
                      <p className="font-semibold text-[#111214]">Aspectos por mejorar</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#4B5563]">
                        {reviewResult.gaps.map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {onShareInsightToChat && (
                    <button
                      type="button"
                      onClick={() =>
                        onShareInsightToChat(
                          `Dictamen IA (${reviewResult.verdictLabel}): ${reviewResult.summary}`,
                          'General'
                        )
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#111214] hover:bg-[#F4F5F7]"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Compartir dictamen en el chat del equipo
                    </button>
                  )}
                </div>
              )}

              {activeAIPanel === 'suggest' && suggestionsResult && (
                <div className="space-y-2 text-[11px]">
                  <p className="text-[#111214] leading-relaxed">{suggestionsResult.overview}</p>
                  {suggestionsResult.suggestions.map((sug, i) => (
                    <div key={i} className="rounded-xl bg-[#F8F9FB] p-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#111214]">{sug.section}</span>
                        <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#525866]">
                          {sug.priority}
                        </span>
                      </div>
                      <p className="text-[#4B5563]">{sug.recommendation}</p>
                    </div>
                  ))}
                  {onShareInsightToChat && (
                    <button
                      type="button"
                      onClick={() =>
                        onShareInsightToChat(
                          `Sugerencias IA para la sala: ${suggestionsResult.overview}`,
                          'General'
                        )
                      }
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#111214] hover:bg-[#F4F5F7]"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Compartir sugerencias en el chat
                    </button>
                  )}
                </div>
              )}

              {activeAIPanel === 'correct' && correctionResult && (
                <div className="space-y-2.5 text-[11px]">
                  <p className="text-[#111214] leading-relaxed">{correctionResult.rationale}</p>
                  <button
                    type="button"
                    onClick={applyAllCorrections}
                    className="w-full rounded-full bg-[#111214] px-3 py-2 text-xs font-semibold text-[#E8EE63] hover:bg-[#24262C]"
                  >
                    Aplicar corrección completa a la sala
                  </button>
                  {(
                    [
                      ['objetivoClase', 'Objetivo de la clase'],
                      ['inicio', 'Inicio'],
                      ['desarrollo', 'Desarrollo'],
                      ['cierre', 'Cierre'],
                      ['evaluacion', 'Evaluación'],
                      ['adaptacionesDUA', 'Inclusión / DUA'],
                    ] as const
                  ).map(([key, label]) => {
                    const proposed = correctionResult.correctedFields[key];
                    if (!proposed) return null;
                    return (
                      <div key={key} className="rounded-xl bg-[#F8F9FB] p-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#111214]">{label}</span>
                          <button
                            type="button"
                            onClick={() => applySingleCorrection(key, proposed, label)}
                            className="rounded-full bg-[#111214] px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-[#26282E]"
                          >
                            Aplicar
                          </button>
                        </div>
                        <p className="whitespace-pre-line text-[#4B5563] line-clamp-3">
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
      )}
    </div>
  );
};
