import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Award,
  BookMarked,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  Download,
  Dumbbell,
  FileSpreadsheet,
  Layers,
  Lightbulb,
  Loader2,
  Lock,
  Plus,
  Radio,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  Users,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  CURRICULUM_OAS,
  EDUCATION_LEVELS,
  STUDENT_MODE_GUIDE,
} from '../data/curriculum';
import {
  AiTokenUsageSummary,
  AnnualUnit,
  AppContextMode,
  Course,
  CurriculumSubject,
  EducationLevel,
  GeminiCorrectionResult,
  GeminiRealtimeResult,
  GeminiRealtimeTip,
  GeminiReviewResult,
  GeminiSuggestionsResult,
  InstitutionalBranding,
  LessonPlan,
  PlanStatus,
  PlanTemplate,
  SubscriptionTier,
  UserRoleMode,
} from '../types';
import {
  fetchAiTokenUsage,
  runGeminiPlanAction,
  runGeminiRealtimeAssist,
} from '../services/geminiClient';
import { trackProductEvent } from '../services/workspaceCloudClient';
import { SmartAutocompleteTextarea } from './SmartAutocompleteTextarea';
import { RubricGeneratorModal } from './RubricGeneratorModal';
import { ExerciseBankModal } from './ExerciseBankModal';
import type { ExerciseBankItem, ExerciseBlockTarget } from '../data/exerciseBank';
import {
  evaluatePlanChecklist,
  getSubjectsForLevel,
  getUnitsForLevel,
  normalizeSpanishText,
  reconcilePlanForLevelChange,
} from '../utils/curriculumLogic';
import {
  analyzePlanLocally,
  applyLocalSuggestionToPlan,
  generateLocalAutocomplete,
  getIdealMinuteSplits,
  LocalPedagogicalCategory,
  LocalPedagogicalSuggestion,
  resolveEffectiveBlockMinutes,
} from '../utils/localPedagogicalEngine';
import { formatTokenCount } from '../utils/aiTokenBudget';
import { exportPlansToExcel, exportPlanToPDF } from '../utils/exporters';
import { getPlanCapabilities } from '../utils/subscriptionLogic';
import { getTodayISO } from '../utils/storage';

interface PlannerViewProps {
  activePlan: LessonPlan;
  courses: Course[];
  annualUnits?: AnnualUnit[];
  templates: PlanTemplate[];
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  institutionalBranding?: InstitutionalBranding;
  onSavePlan: (plan: LessonPlan) => void;
  onCreateNewPlan: (templateId?: string) => void;
  onSaveTemplate: (template: PlanTemplate) => void;
  onOpenCurriculumSearch: () => void;
  onOpenPricing: () => void;
  onLaunchLiveCourtMode?: (plan: LessonPlan) => void;
  onNotify?: (tone: 'success' | 'info' | 'error', message: string) => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  activePlan,
  courses,
  annualUnits = [],
  templates,
  roleMode,
  subscriptionTier,
  institutionalBranding,
  onSavePlan,
  onCreateNewPlan,
  onSaveTemplate,
  onOpenCurriculumSearch,
  onOpenPricing,
  onLaunchLiveCourtMode,
  onNotify,
}) => {
  const [draft, setDraft] = useState<LessonPlan>(activePlan);
  const [saveMessage, setSaveMessage] = useState('');
  const [validationError, setValidationError] = useState('');

  // Custom template, exercise bank, rubric & portfolio modals
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showExerciseBank, setShowExerciseBank] = useState(false);
  const [showRubricModal, setShowRubricModal] = useState(false);
  const [rubricInitialTab, setRubricInitialTab] = useState<'rubrica' | 'portafolio'>('rubrica');
  const [showExportFeedbackPulse, setShowExportFeedbackPulse] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newCustomFieldLabel, setNewCustomFieldLabel] = useState('');

  // Tier capabilities & Coach Mode adaptation
  const caps = useMemo(() => getPlanCapabilities(subscriptionTier), [subscriptionTier]);
  const isCoachMode = roleMode === 'entrenador' && caps.canUseCoachMode;

  // Gemini explicit authorization & outputs
  const [geminiAuthorized, setGeminiAuthorized] = useState(false);
  const [geminiLoading, setGeminiLoading] = useState<'review' | 'suggest' | 'correct' | null>(null);
  const [geminiError, setGeminiError] = useState('');
  const [reviewResult, setReviewResult] = useState<GeminiReviewResult | null>(null);
  const [suggestionsResult, setSuggestionsResult] = useState<GeminiSuggestionsResult | null>(null);
  const [correctionResult, setCorrectionResult] = useState<GeminiCorrectionResult | null>(null);
  const [activeAIPanel, setActiveAIPanel] = useState<'review' | 'suggest' | 'correct' | null>(null);

  // 100% Local Pedagogical Engine & Local Inline Autocomplete (0 tokens)
  const [localAutocompleteEnabled, setLocalAutocompleteEnabled] = useState(true);
  const [localCategoryFilter, setLocalCategoryFilter] = useState<LocalPedagogicalCategory | 'all'>('all');
  const [customUnitMode, setCustomUnitMode] = useState(false);
  const [mobilePlannerPane, setMobilePlannerPane] = useState<'editor' | 'asistente'>('editor');

  // Per-user AI monthly token usage ledger
  const [aiTokenUsage, setAiTokenUsage] = useState<AiTokenUsageSummary | null>(null);
  const [lastGeminiCostNote, setLastGeminiCostNote] = useState('');

  // On-demand PRO Pulse Gemini Assistant state (never fires automatically on keystrokes)
  const [realtimeLoading, setRealtimeLoading] = useState(false);
  const [realtimeError, setRealtimeError] = useState('');
  const [realtimeResult, setRealtimeResult] = useState<GeminiRealtimeResult | null>(null);
  const [lastEditedField, setLastEditedField] = useState<string>('');
  const realtimeAbortRef = useRef<AbortController | null>(null);
  const draftRef = useRef<LessonPlan>(draft);
  draftRef.current = draft;

  useEffect(() => {
    setDraft(activePlan);
    setReviewResult(null);
    setSuggestionsResult(null);
    setCorrectionResult(null);
    setRealtimeResult(null);
    setRealtimeError('');
    setGeminiError('');
    setLastGeminiCostNote('');
    setValidationError('');
    setCustomUnitMode(false);
  }, [activePlan.id, activePlan.updatedAt]);

  // Fetch user's monthly AI token ledger on mount / tier change
  useEffect(() => {
    let active = true;
    fetchAiTokenUsage()
      .then((usage) => {
        if (active) setAiTokenUsage(usage);
      })
      .catch(() => {
        // Non-blocking if offline
      });
    return () => {
      active = false;
    };
  }, [subscriptionTier]);

  // Auto-adapt draft to sports context if entering Coach Mode on a blank plan
  useEffect(() => {
    if (isCoachMode && !draft.title && draft.context !== 'academia') {
      const sportTpl = templates.find((t) => t.context === 'academia');
      setDraft((prev) =>
        reconcilePlanForLevelChange(
          {
            ...prev,
            templateId: sportTpl?.id ?? prev.templateId,
          },
          'Academia / Entrenamiento Deportivo',
          CURRICULUM_OAS,
          annualUnits,
          courses
        )
      );
    }
  }, [isCoachMode, draft.title, draft.context, templates, annualUnits, courses]);

  const currentTemplate = useMemo(
    () => templates.find((t) => t.id === draft.templateId) ?? templates[0],
    [templates, draft.templateId]
  );

  const matchingOAs = useMemo(
    () => CURRICULUM_OAS.filter((oa) => oa.level === draft.level),
    [draft.level]
  );

  const availableSubjectsForLevel = useMemo(
    () => getSubjectsForLevel(draft.level, CURRICULUM_OAS),
    [draft.level]
  );

  const availableUnitsForLevel = useMemo(
    () => getUnitsForLevel(draft.level, CURRICULUM_OAS, annualUnits),
    [draft.level, annualUnits]
  );

  const isCurrentUnitInLevelList = useMemo(() => {
    if (!draft.unidad.trim()) return true;
    const norm = normalizeSpanishText(draft.unidad);
    return availableUnitsForLevel.some((u) => normalizeSpanishText(u) === norm);
  }, [draft.unidad, availableUnitsForLevel]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === draft.courseId) ?? null,
    [courses, draft.courseId]
  );

  const effectiveStudentCount = useMemo(() => {
    if (selectedCourse && selectedCourse.students.length > 0) {
      return selectedCourse.students.length;
    }
    return typeof draft.studentCount === 'number' && draft.studentCount > 0
      ? draft.studentCount
      : null;
  }, [selectedCourse, draft.studentCount]);

  const effectiveStudentCountRef = useRef<number | null>(effectiveStudentCount);
  effectiveStudentCountRef.current = effectiveStudentCount;

  const effectiveBlocks = useMemo(
    () => resolveEffectiveBlockMinutes(draft, isCoachMode || draft.context === 'academia'),
    [
      draft.inicioMinutes,
      draft.desarrolloMinutes,
      draft.cierreMinutes,
      draft.durationMinutes,
      draft.context,
      isCoachMode,
    ]
  );

  const blockMinutesSum =
    effectiveBlocks.inicio + effectiveBlocks.desarrollo + effectiveBlocks.cierre;
  const blocksMatchTotal = blockMinutesSum === draft.durationMinutes;

  const checklist = useMemo(() => evaluatePlanChecklist(draft), [draft]);

  // Live Pedagogical Engine Analysis (Evaluación Docente + MINEDUC + Contexto)
  const localAnalysis = useMemo(
    () =>
      analyzePlanLocally(draft, matchingOAs, roleMode, {
        studentCount: effectiveStudentCount,
        courseName: selectedCourse?.name,
      }),
    [draft, matchingOAs, roleMode, effectiveStudentCount, selectedCourse?.name]
  );

  const visibleLocalSuggestions = useMemo(
    () =>
      localCategoryFilter === 'all'
        ? localAnalysis.suggestions
        : localAnalysis.suggestions.filter((s) => s.category === localCategoryFilter),
    [localAnalysis.suggestions, localCategoryFilter]
  );

  const updateField = <K extends keyof LessonPlan>(key: K, value: LessonPlan[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (
      key === 'objetivoClase' ||
      key === 'aptitudesHabilidades' ||
      key === 'inicio' ||
      key === 'desarrollo' ||
      key === 'cierre' ||
      key === 'evaluacion' ||
      key === 'adaptacionesDUA'
    ) {
      setLastEditedField(key);
    }
    if (validationError) setValidationError('');
  };

  const handleLevelChange = (nextLevel: EducationLevel) => {
    setCustomUnitMode(false);
    setDraft((prev) =>
      reconcilePlanForLevelChange(prev, nextLevel, CURRICULUM_OAS, annualUnits, courses)
    );
    if (validationError) setValidationError('');
  };

  const handleApplyLocalSuggestion = (suggestion: LocalPedagogicalSuggestion) => {
    setDraft((prev) => applyLocalSuggestionToPlan(prev, suggestion));
    setSaveMessage(`Mejora aplicada en "${suggestion.fieldLabel}".`);
    onNotify?.('success', `Sugerencia aplicada en ${suggestion.fieldLabel}.`);
    window.setTimeout(() => setSaveMessage(''), 2400);
  };

  const handleApplySuggestedObjective = () => {
    const suggested = localAnalysis.objectiveStructure.suggestedObjective;
    if (!suggested) return;
    updateField('objetivoClase', suggested);
    setSaveMessage('Objetivo estructurado (Evaluación Docente) aplicado.');
    onNotify?.('success', 'Objetivo de la clase estructurado según OA y contexto.');
    window.setTimeout(() => setSaveMessage(''), 2400);
  };

  const handleBlockMinuteChange = (
    block: 'inicioMinutes' | 'desarrolloMinutes' | 'cierreMinutes',
    rawValue: string
  ) => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      updateField(block, null);
      return;
    }
    const parsed = Math.round(Number(trimmed));
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(1, Math.min(180, parsed));
    updateField(block, clamped);
  };

  const handleAutoDistributeBlocks = () => {
    const ideal = getIdealMinuteSplits(draft.durationMinutes, isCoachMode || draft.context === 'academia');
    setDraft((prev) => ({
      ...prev,
      inicioMinutes: ideal.inicio,
      desarrolloMinutes: ideal.desarrollo,
      cierreMinutes: ideal.cierre,
    }));
    setSaveMessage(`Bloques ajustados automáticamente (${ideal.inicio} / ${ideal.desarrollo} / ${ideal.cierre} min).`);
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  const handleSyncTotalToBlocks = () => {
    const clampedTotal = Math.max(15, Math.min(240, blockMinutesSum));
    setDraft((prev) => ({
      ...prev,
      durationMinutes: clampedTotal,
      inicioMinutes: effectiveBlocks.inicio,
      desarrolloMinutes: effectiveBlocks.desarrollo,
      cierreMinutes: effectiveBlocks.cierre,
    }));
    setSaveMessage(`Duración total sincronizada a ${clampedTotal} min.`);
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  const triggerRealtimeAssist = useCallback(
    async (planSnapshot: LessonPlan, fieldName?: string) => {
      if (!caps.canUseRealtimeGemini || !geminiAuthorized) return;
      const hasContent =
        planSnapshot.objetivoClase.trim().length > 8 ||
        planSnapshot.desarrollo.trim().length > 12 ||
        planSnapshot.inicio.trim().length > 8;
      if (!hasContent) {
        setRealtimeError('Escribe primero parte del objetivo, inicio o desarrollo antes de consultar el pulso IA.');
        return;
      }

      realtimeAbortRef.current?.abort();
      const controller = new AbortController();
      realtimeAbortRef.current = controller;

      setRealtimeLoading(true);
      setRealtimeError('');
      try {
        const res = await runGeminiRealtimeAssist({
          authorized: true,
          roleMode,
          plan: planSnapshot,
          referenceOAs: matchingOAs,
          activeField: fieldName,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setRealtimeResult(res.data);
          if (res.usage) setAiTokenUsage(res.usage);
          setLastGeminiCostNote(
            res.cached
              ? 'Análisis instantáneo listo.'
              : 'Pulso pedagógico IA completado.'
          );
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setRealtimeError(
          err instanceof Error ? err.message : 'No se pudo consultar el asistente IA.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setRealtimeLoading(false);
        }
      }
    },
    [caps.canUseRealtimeGemini, geminiAuthorized, roleMode, matchingOAs]
  );

  // 100% Local inline autocomplete (0 network calls, 0 Gemini tokens)
  const requestInlineAutocomplete = useCallback(
    async (params: {
      fieldName: string;
      fieldLabel: string;
      currentText: string;
      signal: AbortSignal;
    }) => {
      if (params.signal.aborted) return '';
      return generateLocalAutocomplete({
        fieldName: params.fieldName,
        currentText: params.currentText,
        plan: {
          ...draftRef.current,
          [params.fieldName]: params.currentText,
        },
        levelOAs: matchingOAs,
        roleMode,
        studentCount: effectiveStudentCountRef.current,
      });
    },
    [roleMode, matchingOAs]
  );

  const inlineAutocompleteActive = localAutocompleteEnabled;

  const applyRealtimeTip = (tip: GeminiRealtimeTip) => {
    setDraft((prev) => ({ ...prev, [tip.field]: tip.suggestedText }));
    setRealtimeResult((prev) =>
      prev ? { ...prev, liveTips: prev.liveTips.filter((t) => t.id !== tip.id) } : prev
    );
    setSaveMessage(`Cambio aplicado en "${tip.fieldLabel}".`);
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  const addCoachRpeBlock = () => {
    const exists = draft.customFields.some((f) => f.label.toLowerCase().includes('rpe'));
    if (exists) return;
    setDraft((prev) => ({
      ...prev,
      customFields: [
        ...prev.customFields,
        {
          id: `cf-rpe-${Date.now()}`,
          label: 'Carga objetivo (RPE 1-10) y pausas',
          value: 'RPE objetivo 7/10 · Hidratación cada 15 min',
        },
      ],
    }));
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    setDraft((prev) => ({
      ...prev,
      templateId: tpl.id,
      context: tpl.context,
      durationMinutes: tpl.defaultDuration,
      customFields:
        tpl.customFieldLabels.length > 0 && prev.customFields.length === 0
          ? tpl.customFieldLabels.map((label, idx) => ({
              id: `cf-${Date.now()}-${idx}`,
              label,
              value: '',
            }))
          : prev.customFields,
    }));
  };

  const handleSelectCourse = (courseId: string) => {
    const course = courses.find((c) => c.id === courseId);
    setDraft((prev) => {
      if (!course) return { ...prev, courseId: '' };
      const reconciled = reconcilePlanForLevelChange(
        prev,
        course.level,
        CURRICULUM_OAS,
        annualUnits,
        courses
      );
      return {
        ...reconciled,
        courseId,
        context: course.context,
        studentCount: course.students.length > 0 ? null : prev.studentCount ?? null,
      };
    });
  };

  const handleToggleOA = (oaCode: string) => {
    const oaObj = CURRICULUM_OAS.find((o) => o.code === oaCode);
    setDraft((prev) => {
      const exists = prev.oaCodes.includes(oaCode);
      const nextCodes = exists
        ? prev.oaCodes.filter((c) => c !== oaCode)
        : [...prev.oaCodes, oaCode];
      const nextTexts = nextCodes
        .map((c) => CURRICULUM_OAS.find((o) => o.code === c)?.description)
        .filter(Boolean)
        .join(' | ');
      return {
        ...prev,
        oaCodes: nextCodes,
        oaText: nextTexts || prev.oaText,
        unidad: !prev.unidad && oaObj ? oaObj.unidadSugerida : prev.unidad,
        actitudes: !prev.actitudes && oaObj ? oaObj.actitudes.join(' ') : prev.actitudes,
      };
    });
  };

  const handleSave = useCallback(() => {
    const current = draftRef.current;
    if (!current.title.trim()) {
      setValidationError('Agrega un título breve a tu planificación antes de guardar.');
      onNotify?.('error', 'Agrega un título breve antes de guardar.');
      return;
    }
    const saved: LessonPlan = {
      ...current,
      title: current.title.trim(),
      updatedAt: getTodayISO(),
    };
    onSavePlan(saved);
    setDraft(saved);
    setValidationError('');
    setSaveMessage('Guardado y sincronizado');
    window.setTimeout(() => setSaveMessage(''), 2800);
  }, [onNotify, onSavePlan]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'Escape') {
        if (showRubricModal) setShowRubricModal(false);
        if (showTemplateModal) setShowTemplateModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave, showRubricModal, showTemplateModal]);

  const handleAddCustomField = () => {
    const label = newCustomFieldLabel.trim();
    if (!label) return;
    setDraft((prev) => ({
      ...prev,
      customFields: [...prev.customFields, { id: `cf-${Date.now()}`, label, value: '' }],
    }));
    setNewCustomFieldLabel('');
  };

  const handleSaveAsTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) return;
    const tpl: PlanTemplate = {
      id: `tpl-custom-${Date.now()}`,
      name: newTemplateName.trim(),
      context: draft.context,
      description: `Plantilla personalizada (${draft.level}) con ${draft.customFields.length} secciones propias.`,
      defaultDuration: draft.durationMinutes,
      defaultSections: currentTemplate?.defaultSections ?? {
        showOA: true,
        showActitudes: true,
        showAptitudes: true,
        showInicio: true,
        showDesarrollo: true,
        showCierre: true,
        showEvaluacion: true,
        showRecursos: true,
        showAdaptaciones: true,
      },
      customFieldLabels: draft.customFields.map((f) => f.label),
    };
    onSaveTemplate(tpl);
    setDraft((prev) => ({ ...prev, templateId: tpl.id }));
    setNewTemplateName('');
    setShowTemplateModal(false);
    setSaveMessage(`Plantilla "${tpl.name}" guardada`);
    window.setTimeout(() => setSaveMessage(''), 2800);
  };

  const handleGeminiAction = async (action: 'review' | 'suggest' | 'correct') => {
    if (!geminiAuthorized) {
      setGeminiError('Marca primero la casilla de autorización para analizar tu planificación con el Asistente IA.');
      return;
    }
    setGeminiError('');
    setGeminiLoading(action);
    setActiveAIPanel(action);

    try {
      if (action === 'review') {
        const res = await runGeminiPlanAction({
          action: 'review',
          authorized: true,
          roleMode,
          plan: draft,
          referenceOAs: matchingOAs,
        });
        setReviewResult(res.data);
        if (res.usage) setAiTokenUsage(res.usage);
        setLastGeminiCostNote('Revisión curricular IA completada.');
        setDraft((prev) => ({
          ...prev,
          lastGeminiVerdict: res.data.verdict,
          status: res.data.verdict === 'cumple' ? 'revisada' : prev.status,
        }));
      } else if (action === 'suggest') {
        const res = await runGeminiPlanAction({
          action: 'suggest',
          authorized: true,
          roleMode,
          plan: draft,
          referenceOAs: matchingOAs,
        });
        setSuggestionsResult(res.data);
        if (res.usage) setAiTokenUsage(res.usage);
        setLastGeminiCostNote('Sugerencias pedagógicas IA generadas.');
      } else {
        const res = await runGeminiPlanAction({
          action: 'correct',
          authorized: true,
          roleMode,
          plan: draft,
          referenceOAs: matchingOAs,
        });
        setCorrectionResult(res.data);
        if (res.usage) setAiTokenUsage(res.usage);
        setLastGeminiCostNote('Corrección de redacción completada.');
      }
    } catch (err: unknown) {
      setGeminiError(err instanceof Error ? err.message : 'Error al conectar con el Asistente IA.');
    } finally {
      setGeminiLoading(null);
    }
  };

  const applyAllCorrections = () => {
    if (!correctionResult) return;
    const cf = correctionResult.correctedFields;
    setDraft((prev) => ({
      ...prev,
      objetivoClase: cf.objetivoClase || prev.objetivoClase,
      aptitudesHabilidades: cf.aptitudesHabilidades || prev.aptitudesHabilidades,
      actitudes: cf.actitudes || prev.actitudes,
      inicio: cf.inicio || prev.inicio,
      desarrollo: cf.desarrollo || prev.desarrollo,
      cierre: cf.cierre || prev.cierre,
      evaluacion: cf.evaluacion || prev.evaluacion,
      adaptacionesDUA: cf.adaptacionesDUA || prev.adaptacionesDUA,
      status: 'revisada',
    }));
    setSaveMessage('Corrección natural aplicada. Recuerda guardar los cambios.');
    window.setTimeout(() => setSaveMessage(''), 3200);
  };

  const applySingleFieldCorrection = (
    field: keyof GeminiCorrectionResult['correctedFields'],
    value: string
  ) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setSaveMessage('Sección actualizada con la propuesta.');
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  const selectedCourseName = courses.find((c) => c.id === draft.courseId)?.name;

  return (
    <div className="space-y-5">
      {/* Minimal Top Action Strip (Single-line scrollable rows on mobile, wrapped on desktop) */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <div className="inline-flex shrink-0 rounded-2xl bg-[#F4F5F7] p-1">
            {(['escolar', 'academia'] as AppContextMode[]).map((ctx) => (
              <button
                key={ctx}
                type="button"
                onClick={() => updateField('context', ctx)}
                className={`min-h-[34px] rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  draft.context === ctx
                    ? 'bg-[#111214] text-white shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111214]'
                }`}
              >
                {ctx === 'escolar' ? 'Establecimiento' : 'Academia / Deporte'}
              </button>
            ))}
          </div>

          <label htmlFor="plan-template-select" className="sr-only">
            Plantilla de planificación
          </label>
          <select
            id="plan-template-select"
            value={draft.templateId}
            onChange={(e) => handleApplyTemplate(e.target.value)}
            className="min-h-[40px] max-w-[210px] sm:max-w-[240px] shrink-0 truncate rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] focus:outline-2 focus:outline-[#111214]"
          >
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name}
              </option>
            ))}
          </select>

          <label htmlFor="plan-status-select" className="sr-only">
            Estado de la planificación
          </label>
          <select
            id="plan-status-select"
            value={draft.status}
            onChange={(e) => updateField('status', e.target.value as PlanStatus)}
            className="min-h-[40px] shrink-0 rounded-2xl bg-[#F4F5F7] px-3 py-2 text-xs font-medium text-[#111214]"
          >
            <option value="borrador">Borrador</option>
            <option value="revisada">Revisada</option>
            <option value="lista">Lista para aplicar</option>
          </select>
        </div>

        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={handleSave}
            title="Guardar planificación (Ctrl + S)"
            className="inline-flex sm:hidden min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Guardar</span>
          </button>
          <button
            type="button"
            onClick={() => onCreateNewPlan(draft.templateId)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Nueva
          </button>
          <button
            type="button"
            onClick={() => setShowTemplateModal(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
          >
            <BookMarked className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            Plantilla
          </button>
          <button
            type="button"
            data-testid="open-exercise-bank-btn"
            onClick={() => setShowExerciseBank(true)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#ECFDF3] px-3.5 py-2 text-xs font-semibold text-[#166534] hover:bg-[#DCF9E6] whitespace-nowrap"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Banco de Juegos</span>
          </button>
          <button
            type="button"
            data-testid="open-rubric-generator-btn"
            onClick={() => {
              setRubricInitialTab('rubrica');
              setShowRubricModal(true);
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F1FE] px-3.5 py-2 text-xs font-semibold text-[#503BB0] hover:bg-[#EAE3FD] whitespace-nowrap"
          >
            {!caps.canUseRubricGenerator ? (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Rúbrica</span>
          </button>
          <button
            type="button"
            data-testid="open-portfolio-mbe-btn"
            onClick={() => {
              setRubricInitialTab('portafolio');
              setShowRubricModal(true);
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
          >
            {!caps.canUsePortfolioStudio ? (
              <Lock className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
            ) : (
              <Award className="h-3.5 w-3.5 text-[#503BB0]" aria-hidden="true" />
            )}
            <span>Portafolio MBE</span>
          </button>
          {onLaunchLiveCourtMode && (
            <button
              type="button"
              data-testid="planner-launch-court-mode-btn"
              onClick={() => onLaunchLiveCourtMode(draft)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#E8EE63] px-3.5 py-2 text-xs font-bold text-[#111214] hover:brightness-95 whitespace-nowrap"
              title="Ejecutar esta clase en cancha con cronómetro, Tabata y asistencia"
            >
              {!caps.canUseLiveCourtMode ? (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Clase en Cancha</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              exportPlanToPDF(
                {
                  ...draft,
                  studentCount: effectiveStudentCount,
                },
                selectedCourseName,
                institutionalBranding
              );
              trackProductEvent('plan_export_pdf', { level: draft.level });
              onNotify?.('info', 'PDF generado con tu plantilla institucional.');
              setShowExportFeedbackPulse(true);
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => {
              void exportPlansToExcel([draft], courses, draft.title || 'planificacion');
              trackProductEvent('plan_export_excel', { level: draft.level });
              onNotify?.('info', 'Planilla Excel (.xlsx) descargada.');
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleSave}
            title="Guardar planificación (Ctrl + S)"
            className="hidden sm:inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Guardar</span>
            <span className="hidden xl:inline text-[10px] font-mono text-white/60">Ctrl+S</span>
          </button>
        </div>
      </div>

      {showExportFeedbackPulse && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#ECEEF2] bg-[#FAFBFD] px-4 py-2.5 text-xs text-[#525866]"
        >
          <span>
            <strong className="text-[#111214]">Beta:</strong> ¿Cómo quedó tu PDF descargado?
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                trackProductEvent('beta_pdf_pulse', { helpful: true });
                setShowExportFeedbackPulse(false);
                onNotify?.('success', '¡Gracias por tu pulso Beta!');
              }}
              className="min-h-[32px] rounded-full bg-[#DCF9E6] px-3 py-1 text-[11px] font-semibold text-[#166534] hover:brightness-95"
            >
              Excelente
            </button>
            <button
              type="button"
              onClick={() => {
                trackProductEvent('beta_pdf_pulse', { helpful: false });
                setShowExportFeedbackPulse(false);
                onNotify?.('info', 'Gracias por avisarnos. Puedes dejar el detalle en Sugerencias / Reportes.');
              }}
              className="min-h-[32px] rounded-full bg-[#F4F5F7] px-3 py-1 text-[11px] font-semibold text-[#525866] hover:text-[#111214]"
            >
              Puede mejorar
            </button>
            <button
              type="button"
              aria-label="Cerrar pulso Beta"
              onClick={() => setShowExportFeedbackPulse(false)}
              className="p-1 text-[#8E929B] hover:text-[#111214]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl bg-[#FCEEEC] px-4 py-2.5 text-xs font-semibold text-[#B84A47]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{validationError}</span>
        </div>
      )}

      {saveMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-[#D7F5E3] px-4 py-2.5 text-xs font-semibold text-[#14532D]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* Coach Mode Active Strip */}
      {isCoachMode && (
        <div
          data-testid="coach-mode-planner-bar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#111214] px-4 py-3 text-xs text-white"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#E8EE63] text-[#111214]">
              <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display font-semibold text-white">
                Modo Entrenador activo
              </p>
              <p className="text-[11px] text-white/70">
                Estructura adaptada a microciclos, carga RPE y sesiones deportivas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={addCoachRpeBlock}
            className="rounded-full bg-[#E8EE63] px-3.5 py-1.5 text-[11px] font-bold text-[#111214] hover:bg-[#E1E853] whitespace-nowrap"
          >
            + Bloque RPE / Carga
          </button>
        </div>
      )}

      {/* Mobile/Tablet Segmented Switcher (Planificación vs Diagnóstico e IA) */}
      <div
        role="tablist"
        aria-label="Cambiar entre planificación y asistente pedagógico"
        className="xl:hidden grid grid-cols-2 gap-1 rounded-full bg-[#F1F2F6] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePlannerPane === 'editor'}
          onClick={() => setMobilePlannerPane('editor')}
          className={`min-h-[42px] rounded-full px-3 text-xs font-semibold transition-colors ${
            mobilePlannerPane === 'editor'
              ? 'bg-[#111214] text-white shadow-sm'
              : 'text-[#6B7280] hover:text-[#111214]'
          }`}
        >
          Planificación
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePlannerPane === 'asistente'}
          onClick={() => setMobilePlannerPane('asistente')}
          className={`min-h-[42px] rounded-full px-3 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
            mobilePlannerPane === 'asistente'
              ? 'bg-[#111214] text-white shadow-sm'
              : 'text-[#6B7280] hover:text-[#111214]'
          }`}
        >
          <span>Diagnóstico e IA</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
              mobilePlannerPane === 'asistente'
                ? 'bg-[#E8EE63] text-[#111214]'
                : 'bg-white text-[#111214]'
            }`}
          >
            {localAnalysis.overallScore}%
          </span>
        </button>
      </div>

      {/* Main Split: Minimalist Notebook Canvas (Left 8 cols) + Gemini & Student Guide Rail (Right 4 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Clean White Notebook Paper Sheet (Inspired by Image 5 writing canvas) */}
        <div
          className={`rounded-[24px] sm:rounded-[28px] border border-[#ECEEF2] bg-white p-4 sm:p-7 xl:col-span-8 shadow-[0_2px_16px_rgba(17,18,20,0.03)] ${
            mobilePlannerPane === 'editor' ? 'block' : 'hidden xl:block'
          }`}
        >
          <div className="divide-y divide-[#F1F2F5]">
            {/* Title & Core Metadata */}
            <div className="pb-6">
              <label htmlFor="plan-title-input" className="sr-only">
                Título de la planificación
              </label>
              <input
                id="plan-title-input"
                type="text"
                value={draft.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder="Título de la clase o sesión..."
                className="w-full border-0 bg-transparent font-display text-xl font-bold text-[#111214] placeholder:text-[#9CA3AF] focus:outline-none sm:text-2xl"
              />

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="plan-level" className="block text-[11px] font-medium text-[#8E929B]">
                    {isCoachMode ? 'Categoría deportiva' : 'Nivel / Categoría'}
                  </label>
                  <select
                    id="plan-level"
                    value={draft.level}
                    onChange={(e) => handleLevelChange(e.target.value as EducationLevel)}
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs font-medium text-[#111214] focus:outline-2 focus:outline-[#111214]"
                  >
                    {EDUCATION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="plan-course" className="block text-[11px] font-medium text-[#8E929B]">
                    {isCoachMode ? 'Plantel / Equipo' : 'Curso / Grupo'}
                  </label>
                  <select
                    id="plan-course"
                    value={draft.courseId}
                    onChange={(e) => handleSelectCourse(e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs font-medium text-[#111214] focus:outline-2 focus:outline-[#111214]"
                  >
                    <option value="">Sin curso asignado</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.level})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="plan-date" className="block text-[11px] font-medium text-[#8E929B]">
                    Fecha (opcional)
                  </label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      id="plan-date"
                      type="date"
                      value={draft.date}
                      onChange={(e) => updateField('date', e.target.value)}
                      className="w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 font-mono text-xs text-[#111214] focus:outline-2 focus:outline-[#111214]"
                    />
                    {draft.date && (
                      <button
                        type="button"
                        aria-label="Quitar fecha"
                        onClick={() => updateField('date', '')}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F7F9] text-[#6B7280] hover:text-[#111214]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="plan-duration" className="block text-[11px] font-medium text-[#8E929B]">
                    Duración (minutos)
                  </label>
                  <input
                    id="plan-duration"
                    type="number"
                    min={15}
                    max={240}
                    step={5}
                    value={draft.durationMinutes}
                    onChange={(e) => updateField('durationMinutes', Number(e.target.value) || 45)}
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 font-mono text-xs text-[#111214] tabular-nums focus:outline-2 focus:outline-[#111214]"
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="plan-subject" className="block text-[11px] font-medium text-[#8E929B]">
                    Asignatura de {draft.level}
                  </label>
                  <select
                    id="plan-subject"
                    value={draft.subject}
                    onChange={(e) => updateField('subject', e.target.value as CurriculumSubject)}
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs font-medium text-[#111214] focus:outline-2 focus:outline-[#111214]"
                  >
                    {availableSubjectsForLevel.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="plan-unidad" className="block text-[11px] font-medium text-[#8E929B]">
                      {isCoachMode ? `Microciclos de ${draft.level}` : `Unidades de ${draft.level}`}
                    </label>
                    <span className="font-mono text-[10px] text-[#6B7280]">
                      {availableUnitsForLevel.length} del nivel
                    </span>
                  </div>
                  <select
                    id="plan-unidad"
                    data-testid="plan-unit-select"
                    value={customUnitMode || !isCurrentUnitInLevelList ? '__custom__' : draft.unidad}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__custom__') {
                        setCustomUnitMode(true);
                      } else {
                        setCustomUnitMode(false);
                        updateField('unidad', val);
                      }
                    }}
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs font-medium text-[#111214] focus:outline-2 focus:outline-[#111214]"
                  >
                    <option value="">Selecciona una unidad de {draft.level}...</option>
                    {availableUnitsForLevel.map((unitName) => (
                      <option key={unitName} value={unitName}>
                        {unitName}
                      </option>
                    ))}
                    <option value="__custom__">+ Escribir otra unidad personalizada...</option>
                  </select>
                  {(customUnitMode || !isCurrentUnitInLevelList) && (
                    <input
                      id="plan-unidad-custom"
                      type="text"
                      value={draft.unidad}
                      onChange={(e) => updateField('unidad', e.target.value)}
                      placeholder={
                        isCoachMode
                          ? 'Ej. Microciclo 4 · Transiciones y Velocidad'
                          : `Nombre personalizado para ${draft.level}...`
                      }
                      className="mt-2 w-full rounded-2xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs text-[#111214] focus:outline-2 focus:outline-[#111214]"
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="plan-student-count" className="block text-[11px] font-medium text-[#8E929B]">
                    {isCoachMode ? 'N° de deportistas' : 'N° de estudiantes'}
                  </label>
                  {selectedCourse && selectedCourse.students.length > 0 ? (
                    <div
                      data-testid="plan-course-student-count"
                      className="mt-1 flex min-h-[38px] items-center justify-between gap-2 rounded-2xl bg-[#EEF8F1] px-3 py-2 text-xs font-semibold text-[#14532D]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{selectedCourse.students.length} en nómina</span>
                      </span>
                      <span className="truncate text-[10px] font-medium text-[#1A6B40]">
                        {selectedCourse.name}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 relative">
                      <Users
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]"
                        aria-hidden="true"
                      />
                      <input
                        id="plan-student-count"
                        data-testid="plan-student-count"
                        type="number"
                        min={1}
                        max={100}
                        step={1}
                        value={draft.studentCount ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (!raw) {
                            updateField('studentCount', null);
                            return;
                          }
                          const parsed = Math.round(Number(raw));
                          if (!Number.isFinite(parsed)) return;
                          updateField('studentCount', Math.max(1, Math.min(100, parsed)));
                        }}
                        placeholder="Ej. 35 alumnos"
                        className="w-full rounded-2xl bg-[#F6F7F9] pl-8 pr-3 py-2.5 font-mono text-xs text-[#111214] tabular-nums focus:outline-2 focus:outline-[#111214]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Section 1: OA & Curriculum Alignment */}
            <div className="py-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#111214]">
                  {isCoachMode
                    ? 'Objetivos Técnicos, Tácticos y Físicos'
                    : 'Objetivos de Aprendizaje (OA) del Nivel'}
                </h2>
                <button
                  type="button"
                  onClick={onOpenCurriculumSearch}
                  className="rounded-full bg-[#F4F5F7] px-3 py-1 text-[11px] font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                >
                  Buscador avanzado de OA →
                </button>
              </div>

              {matchingOAs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {matchingOAs.map((oa) => {
                    const selected = draft.oaCodes.includes(oa.code);
                    return (
                      <button
                        key={oa.id}
                        type="button"
                        onClick={() => handleToggleOA(oa.code)}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs font-medium transition-all ${
                          selected
                            ? 'bg-[#111214] text-white'
                            : 'bg-[#F6F7F9] text-[#4B5563] hover:bg-[#ECEEF2] hover:text-[#111214]'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                        {oa.code}
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <label htmlFor="plan-oa-text" className="block text-[11px] font-medium text-[#8E929B]">
                  {isCoachMode ? 'Enfoque técnico-físico del microciclo' : 'Descripción de OA seleccionados'}
                </label>
                <SmartAutocompleteTextarea
                  id="plan-oa-text"
                  fieldName="oaText"
                  fieldLabel={isCoachMode ? 'Enfoque técnico-físico del microciclo' : 'Descripción de OA seleccionados'}
                  rows={3}
                  surfaceVariant="soft"
                  value={draft.oaText}
                  onChange={(val) => updateField('oaText', val)}
                  placeholder="Selecciona uno o más OA del nivel arriba o redacta el objetivo base..."
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={true}
                  debounceMs={360}
                  modeLabel="Asistente de escritura"
                  requestSuggestion={requestInlineAutocomplete}
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="plan-objetivo-clase" className="block text-xs font-semibold text-[#111214]">
                    {isCoachMode ? 'Objetivo de la Sesión' : 'Objetivo de la Clase'}
                  </label>
                  <button
                    type="button"
                    data-testid="suggest-structured-objective-btn"
                    onClick={handleApplySuggestedObjective}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F1FE] px-3 py-1 text-[11px] font-semibold text-[#503BB0] hover:bg-[#EAE3FD] transition-colors"
                    title="Genera un objetivo alineado al OA, contenido, contexto motriz y actitud (Evaluación Docente)"
                  >
                    <Wand2 className="h-3 w-3" aria-hidden="true" />
                    <span>Sugerir objetivo estructurado</span>
                  </button>
                </div>
                <SmartAutocompleteTextarea
                  id="plan-objetivo-clase"
                  fieldName="objetivoClase"
                  fieldLabel={isCoachMode ? 'Objetivo de la Sesión' : 'Objetivo de la Clase'}
                  rows={2}
                  value={draft.objetivoClase}
                  onChange={(val) => updateField('objetivoClase', val)}
                  placeholder={
                    isCoachMode
                      ? 'Verbo observable + gesto técnico/capacidad + situación de juego + foco actitudinal...'
                      : 'Habilidad observable + contenido del OA + contexto motriz + actitud formativa...'
                  }
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={true}
                  debounceMs={360}
                  modeLabel="Asistente de escritura"
                  requestSuggestion={requestInlineAutocomplete}
                />
                {/* Evaluación Docente 4-pillar live checklist */}
                <div
                  data-testid="objective-pillars-bar"
                  className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px]"
                >
                  <span className="font-semibold text-[#6B7280] mr-0.5">
                    Estructura Evaluación Docente:
                  </span>
                  {[
                    {
                      key: 'habilidad',
                      label: 'Habilidad observable',
                      ok: localAnalysis.objectiveStructure.hasObservableSkill && !localAnalysis.objectiveStructure.hasActivityOnlyVerb,
                      warn: localAnalysis.objectiveStructure.hasActivityOnlyVerb,
                    },
                    {
                      key: 'contenido',
                      label: 'Contenido OA',
                      ok: localAnalysis.objectiveStructure.hasSpecificContent && localAnalysis.objectiveStructure.isAlignedWithOA,
                      warn: false,
                    },
                    {
                      key: 'contexto',
                      label: 'Contexto motriz',
                      ok: localAnalysis.objectiveStructure.hasDidacticContext,
                      warn: false,
                    },
                    {
                      key: 'actitud',
                      label: 'Actitud (OAA)',
                      ok: localAnalysis.objectiveStructure.hasFormativeAttitude,
                      warn: false,
                    },
                  ].map((pillar) => (
                    <span
                      key={pillar.key}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                        pillar.warn
                          ? 'bg-[#FCEEEC] text-[#B84A47]'
                          : pillar.ok
                          ? 'bg-[#D7F5E3] text-[#14532D]'
                          : 'bg-[#F4F5F7] text-[#6B7280]'
                      }`}
                    >
                      {pillar.ok ? (
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      ) : (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            pillar.warn ? 'bg-[#B84A47]' : 'bg-[#9CA3AF]'
                          }`}
                        />
                      )}
                      {pillar.warn ? 'Evitar verbo de actividad' : pillar.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="plan-aptitudes" className="block text-xs font-medium text-[#4B5563]">
                    {isCoachMode ? 'Capacidades Físicas y Técnicas' : 'Aptitudes y Habilidades Motrices'}
                  </label>
                  <SmartAutocompleteTextarea
                    id="plan-aptitudes"
                    fieldName="aptitudesHabilidades"
                    fieldLabel={isCoachMode ? 'Capacidades Físicas y Técnicas' : 'Aptitudes y Habilidades Motrices'}
                    rows={3}
                    value={draft.aptitudesHabilidades}
                    onChange={(val) => updateField('aptitudesHabilidades', val)}
                    placeholder="Locomoción, manipulación, coordinación, táctica..."
                    autocompleteEnabled={inlineAutocompleteActive}
                    geminiAuthorized={true}
                    debounceMs={360}
                    modeLabel="Asistente de escritura"
                    requestSuggestion={requestInlineAutocomplete}
                  />
                </div>
                <div>
                  <label htmlFor="plan-actitudes" className="block text-xs font-medium text-[#4B5563]">
                    {isCoachMode ? 'Enfoque Mental y Comunicación' : 'Actitudes (OAA / OAT)'}
                  </label>
                  <SmartAutocompleteTextarea
                    id="plan-actitudes"
                    fieldName="actitudes"
                    fieldLabel={isCoachMode ? 'Enfoque Mental y Comunicación' : 'Actitudes (OAA / OAT)'}
                    rows={3}
                    value={draft.actitudes}
                    onChange={(val) => updateField('actitudes', val)}
                    placeholder="Juego limpio, equidad, autocuidado, trabajo en equipo..."
                    autocompleteEnabled={inlineAutocompleteActive}
                    geminiAuthorized={true}
                    debounceMs={360}
                    modeLabel="Asistente de escritura"
                    requestSuggestion={requestInlineAutocomplete}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Didactic Sequence */}
            <div className="py-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#111214]">
                  {isCoachMode ? 'Estructura de Carga y Entrenamiento' : 'Secuencia Didáctica de la Sesión'}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={localAutocompleteEnabled}
                    data-testid="toggle-local-autocomplete"
                    onClick={() => setLocalAutocompleteEnabled((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      localAutocompleteEnabled
                        ? 'bg-[#111214] text-[#E8EE63]'
                        : 'bg-[#F4F5F7] text-[#6B7280] hover:text-[#111214]'
                    }`}
                  >
                    <Zap className="h-3 w-3" aria-hidden="true" />
                    Asistente de escritura: {localAutocompleteEnabled ? 'Activo' : 'Inactivo'}
                  </button>
                  <button
                    type="button"
                    data-testid="auto-distribute-blocks-btn"
                    onClick={handleAutoDistributeBlocks}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F4F5F7] px-2.5 py-1 text-[11px] font-semibold text-[#4B5563] hover:bg-[#E8EAEE] hover:text-[#111214]"
                    title="Repartir los minutos de Inicio, Desarrollo y Cierre según la duración total"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Auto-distribuir
                  </button>
                  <span
                    data-testid="block-duration-summary"
                    className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                      blocksMatchTotal
                        ? 'bg-[#D7F5E3] text-[#14532D]'
                        : 'bg-[#F4F1D6] text-[#5C4D0F]'
                    }`}
                  >
                    {effectiveBlocks.inicio} + {effectiveBlocks.desarrollo} + {effectiveBlocks.cierre} = {blockMinutesSum} / {draft.durationMinutes} min
                  </span>
                  {!blocksMatchTotal && (
                    <button
                      type="button"
                      data-testid="sync-total-duration-btn"
                      onClick={handleSyncTotalToBlocks}
                      className="rounded-full bg-[#111214] px-2.5 py-1 text-[10px] font-bold text-[#E8EE63] hover:bg-[#24262C]"
                    >
                      Ajustar total a {blockMinutesSum} min
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="plan-inicio" className="block text-xs font-semibold text-[#111214]">
                    {isCoachMode
                      ? 'Calentamiento / Activación Neuromuscular'
                      : 'Inicio / Activación'}
                  </label>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F7F9] px-2.5 py-0.5 text-[11px] text-[#4B5563]">
                    <Clock className="h-3 w-3 text-[#6B7280]" aria-hidden="true" />
                    <input
                      type="number"
                      aria-label="Duración en minutos de Inicio"
                      data-testid="block-minutes-inicio"
                      min={1}
                      max={180}
                      value={draft.inicioMinutes ?? effectiveBlocks.inicio}
                      onChange={(e) => handleBlockMinuteChange('inicioMinutes', e.target.value)}
                      className="w-12 rounded-md border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-[#111214] tabular-nums focus:border-[#111214] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] font-semibold text-[#6B7280]">min</span>
                  </div>
                </div>
                <SmartAutocompleteTextarea
                  id="plan-inicio"
                  fieldName="inicio"
                  fieldLabel={isCoachMode ? 'Calentamiento / Activación Neuromuscular' : 'Inicio / Activación'}
                  rows={3}
                  value={draft.inicio}
                  onChange={(val) => updateField('inicio', val)}
                  placeholder={
                    isCoachMode
                      ? 'Movilidad dinámica, prevención (ej. FIFA 11+), activación neuromuscular...'
                      : 'Saludo, socialización del objetivo, activación de conocimientos previos y movilidad...'
                  }
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={true}
                  debounceMs={360}
                  modeLabel="Asistente de escritura"
                  requestSuggestion={requestInlineAutocomplete}
                />
              </div>

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="plan-desarrollo" className="block text-xs font-semibold text-[#111214]">
                    {isCoachMode
                      ? 'Bloque Principal de Carga y Tareas'
                      : 'Desarrollo / Parte Principal'}
                  </label>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F7F9] px-2.5 py-0.5 text-[11px] text-[#4B5563]">
                    <Clock className="h-3 w-3 text-[#6B7280]" aria-hidden="true" />
                    <input
                      type="number"
                      aria-label="Duración en minutos de Desarrollo"
                      data-testid="block-minutes-desarrollo"
                      min={1}
                      max={180}
                      value={draft.desarrolloMinutes ?? effectiveBlocks.desarrollo}
                      onChange={(e) => handleBlockMinuteChange('desarrolloMinutes', e.target.value)}
                      className="w-12 rounded-md border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-[#111214] tabular-nums focus:border-[#111214] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] font-semibold text-[#6B7280]">min</span>
                  </div>
                </div>
                <SmartAutocompleteTextarea
                  id="plan-desarrollo"
                  fieldName="desarrollo"
                  fieldLabel={isCoachMode ? 'Bloque Principal de Carga y Tareas' : 'Desarrollo / Parte Principal'}
                  rows={6}
                  value={draft.desarrollo}
                  onChange={(val) => updateField('desarrollo', val)}
                  placeholder={
                    isCoachMode
                      ? 'Series, repeticiones, tiempos de trabajo/pausa, juegos condicionados...'
                      : 'Progresión de actividades, estaciones simultáneas, consignas técnicas/tácticas, pausas de hidratación...'
                  }
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={true}
                  debounceMs={360}
                  modeLabel="Asistente de escritura"
                  requestSuggestion={requestInlineAutocomplete}
                />
              </div>

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="plan-cierre" className="block text-xs font-semibold text-[#111214]">
                    {isCoachMode
                      ? 'Regenerativo / Vuelta a la Calma'
                      : 'Cierre / Vuelta a la Calma'}
                  </label>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F7F9] px-2.5 py-0.5 text-[11px] text-[#4B5563]">
                    <Clock className="h-3 w-3 text-[#6B7280]" aria-hidden="true" />
                    <input
                      type="number"
                      aria-label="Duración en minutos de Cierre"
                      data-testid="block-minutes-cierre"
                      min={1}
                      max={180}
                      value={draft.cierreMinutes ?? effectiveBlocks.cierre}
                      onChange={(e) => handleBlockMinuteChange('cierreMinutes', e.target.value)}
                      className="w-12 rounded-md border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-[#111214] tabular-nums focus:border-[#111214] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] font-semibold text-[#6B7280]">min</span>
                  </div>
                </div>
                <SmartAutocompleteTextarea
                  id="plan-cierre"
                  fieldName="cierre"
                  fieldLabel={isCoachMode ? 'Regenerativo / Vuelta a la Calma' : 'Cierre / Vuelta a la Calma'}
                  rows={3}
                  value={draft.cierre}
                  onChange={(val) => updateField('cierre', val)}
                  placeholder={
                    isCoachMode
                      ? 'Trote regenerativo, elongación, feedback breve y toma de RPE...'
                      : 'Respiración, elongación, preguntas de metacognición y retroalimentación...'
                  }
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={true}
                  debounceMs={360}
                  modeLabel="Asistente de escritura"
                  requestSuggestion={requestInlineAutocomplete}
                />
              </div>
            </div>

            {/* Section 3: Evaluation, Resources & Inclusion (DUA) */}
            <div className="py-6 space-y-4">
              <h2 className="font-display text-sm font-semibold text-[#111214]">
                {isCoachMode
                  ? 'Control de Carga, Material y Prevención'
                  : 'Evaluación, Recursos e Inclusión (DUA)'}
              </h2>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="plan-evaluacion" className="block text-xs font-medium text-[#4B5563]">
                    {isCoachMode ? 'Control de Carga (RPE) y Observación Técnica' : 'Indicadores de Evaluación'}
                  </label>
                  <SmartAutocompleteTextarea
                    id="plan-evaluacion"
                    fieldName="evaluacion"
                    fieldLabel={isCoachMode ? 'Control de Carga (RPE) y Observación Técnica' : 'Indicadores de Evaluación'}
                    rows={3}
                    value={draft.evaluacion}
                    onChange={(val) => updateField('evaluacion', val)}
                    placeholder={
                      isCoachMode
                        ? 'Métricas técnicas, RPE esperado, tiempos de recuperación...'
                        : 'Qué evidencias concretas observarás durante la clase...'
                    }
                    autocompleteEnabled={inlineAutocompleteActive}
                    geminiAuthorized={true}
                    debounceMs={360}
                    modeLabel="Asistente de escritura"
                    requestSuggestion={requestInlineAutocomplete}
                  />
                </div>
                <div>
                  <label htmlFor="plan-instrumento" className="block text-xs font-medium text-[#4B5563]">
                    Instrumento
                  </label>
                  <select
                    id="plan-instrumento"
                    value={draft.instrumentoEvaluacion}
                    onChange={(e) => updateField('instrumentoEvaluacion', e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs text-[#111214]"
                  >
                    <option value="Lista de cotejo formativa">Lista de cotejo formativa</option>
                    <option value="Rúbrica analítica de proceso">Rúbrica analítica de proceso</option>
                    <option value="Escala de apreciación">Escala de apreciación</option>
                    <option value="Planilla de observación técnica">Planilla de observación técnica</option>
                    <option value="Control RPE y test físico">Control RPE y test físico</option>
                    <option value="Autoevaluación / Coevaluación">Autoevaluación / Coevaluación</option>
                    <option value="Registro anecdótico">Registro anecdótico</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setShowRubricModal(true)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#D9D0FC] bg-[#F4F1FE] px-3 py-2 text-[11px] font-semibold text-[#503BB0] hover:bg-[#EAE3FD] transition-colors"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Generar rúbrica + escala
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="plan-recursos" className="block text-xs font-medium text-[#4B5563]">
                    Recursos Materiales y Espacio
                  </label>
                  <SmartAutocompleteTextarea
                    id="plan-recursos"
                    fieldName="recursos"
                    fieldLabel="Recursos Materiales y Espacio"
                    rows={2}
                    value={draft.recursos}
                    onChange={(val) => updateField('recursos', val)}
                    placeholder="Balones, conos, petos, colchonetas, multicancha..."
                    autocompleteEnabled={inlineAutocompleteActive}
                    geminiAuthorized={true}
                    debounceMs={360}
                    modeLabel="Asistente de escritura"
                    requestSuggestion={requestInlineAutocomplete}
                  />
                </div>
                <div>
                  <label htmlFor="plan-dua" className="block text-xs font-medium text-[#4B5563]">
                    {isCoachMode
                      ? 'Ajustes por Fatiga, Nivel o Prevención'
                      : 'Adaptaciones Curriculares / Inclusión (DUA)'}
                  </label>
                  <SmartAutocompleteTextarea
                    id="plan-dua"
                    fieldName="adaptacionesDUA"
                    fieldLabel={
                      isCoachMode
                        ? 'Ajustes por Fatiga, Nivel o Prevención'
                        : 'Adaptaciones Curriculares / Inclusión (DUA)'
                    }
                    rows={2}
                    value={draft.adaptacionesDUA}
                    onChange={(val) => updateField('adaptacionesDUA', val)}
                    placeholder={
                      isCoachMode
                        ? 'Regresiones para atletas con sobrecarga o retorno de lesión...'
                        : 'Variantes de implementos, apoyos visuales, niveles de exigencia...'
                    }
                    autocompleteEnabled={inlineAutocompleteActive}
                    geminiAuthorized={true}
                    debounceMs={360}
                    modeLabel="Asistente de escritura"
                    requestSuggestion={requestInlineAutocomplete}
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Customizable Fields */}
            <div className="pt-6 space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#111214]">
                Secciones Personalizadas de tu Plantilla
              </h2>
              {draft.customFields.map((field) => (
                <div key={field.id} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor={`custom-${field.id}`} className="text-xs font-medium text-[#4B5563]">
                      {field.label}
                    </label>
                    <button
                      type="button"
                      aria-label={`Eliminar sección ${field.label}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          customFields: prev.customFields.filter((f) => f.id !== field.id),
                        }))
                      }
                      className="text-[#9CA3AF] hover:text-[#B84A47] p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <SmartAutocompleteTextarea
                    id={`custom-${field.id}`}
                    fieldName={`custom_${field.id}`}
                    fieldLabel={field.label}
                    rows={2}
                    value={field.value}
                    onChange={(val) =>
                      setDraft((prev) => ({
                        ...prev,
                        customFields: prev.customFields.map((f) =>
                          f.id === field.id ? { ...f, value: val } : f
                        ),
                      }))
                    }
                    autocompleteEnabled={inlineAutocompleteActive}
                    geminiAuthorized={geminiAuthorized}
                    requestSuggestion={requestInlineAutocomplete}
                  />
                </div>
              ))}

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newCustomFieldLabel}
                  onChange={(e) => setNewCustomFieldLabel(e.target.value)}
                  placeholder="Agregar bloque personalizado (ej. Seguridad climática, Carga RPE...)"
                  aria-label="Nombre de nueva sección personalizada"
                  className="flex-1 rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5 text-xs text-[#111214]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomField}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Agregar bloque
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Rail: 1) Local Pedagogical Engine (0 tokens) + 2) On-Demand Gemini with User Token Balance */}
        <aside
          className={`space-y-5 xl:col-span-4 xl:sticky xl:top-20 ${
            mobilePlannerPane === 'asistente' ? 'block' : 'hidden xl:block'
          }`}
        >
          {/* 1. MOTOR PEDAGÓGICO LOCAL PLANEFICADOR (0 TOKENS · TODOS LOS PLANES) */}
          <section
            aria-label="Diagnóstico curricular instantáneo"
            data-testid="local-pedagogical-engine"
            className="rounded-[28px] border border-[#E6E8EE] bg-white p-5 sm:p-6 shadow-[0_2px_14px_rgba(17,18,20,0.03)] space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#111214] text-[#E8EE63]">
                  <Cpu className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-sm font-bold text-[#111214]">
                    Diagnóstico Curricular
                  </h2>
                  <p className="font-mono text-[10px] font-semibold text-[#1A6B40]">
                    Revisión instantánea · Tiempos, DUA y OA
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span
                  data-testid="local-engine-score"
                  className={`inline-flex items-center rounded-full px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ${
                    localAnalysis.coherenceLevel === 'alta'
                      ? 'bg-[#D7F5E3] text-[#14532D]'
                      : localAnalysis.coherenceLevel === 'media'
                      ? 'bg-[#F4F1D6] text-[#5C4D0F]'
                      : 'bg-[#FCEEEC] text-[#B84A47]'
                  }`}
                >
                  {localAnalysis.overallScore}%
                </span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#525866]">
              {localAnalysis.pulseSummary}
            </p>

            {/* Detected Minutes Bar */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5 text-[11px]">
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

              {/* Educational Group Context Strip */}
              <div
                data-testid="educational-context-summary"
                className="rounded-2xl bg-[#F8F9FB] border border-[#ECEEF2] px-3.5 py-2.5 text-[11px] space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#111214]">
                    <Users className="h-3.5 w-3.5 text-[#503BB0]" aria-hidden="true" />
                    Contexto del grupo
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#503BB0] tabular-nums">
                    {effectiveStudentCount
                      ? `${effectiveStudentCount} ${isCoachMode ? 'deportistas' : 'estudiantes'}`
                      : 'Sin n° definido'}
                  </span>
                </div>
                <p className="text-[11px] text-[#525866] leading-snug">
                  <strong className="text-[#111214]">{localAnalysis.groupContext.stageLabel}:</strong>{' '}
                  {localAnalysis.groupContext.organizationHint}
                </p>
              </div>
            </div>

            {/* 5 Axis Scores & Interactive Filters */}
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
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
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors ${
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

              {/* Compact 5-axis diagnostic summary */}
              <div className="grid grid-cols-1 gap-2 rounded-2xl bg-[#F8F9FB] p-3 text-[11px]">
                {localAnalysis.categories.map((cat) => (
                  <div key={cat.category} className="grid grid-cols-[118px_1fr] items-start gap-2">
                    <span className="font-semibold text-[#111214]">{cat.label}:</span>
                    <span className="text-[#525866] leading-snug">{cat.summary}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Actionable 1-Click Local Suggestions */}
            {visibleLocalSuggestions.length === 0 ? (
              <div className="flex items-center gap-2 rounded-2xl bg-[#D7F5E3]/70 p-3 text-xs font-medium text-[#14532D]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Sin pendientes en esta dimensión. Tu clase cumple los criterios clave.</span>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1" data-testid="local-suggestions-list">
                {visibleLocalSuggestions.map((sug) => (
                  <div
                    key={sug.id}
                    className="rounded-2xl border border-[#ECEEF2] bg-[#FAFBFD] p-3.5 space-y-2"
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
                        data-testid={`apply-local-${sug.id}`}
                        onClick={() => handleApplyLocalSuggestion(sug)}
                        className="shrink-0 rounded-full bg-[#111214] px-2.5 py-1 text-[10px] font-bold text-[#E8EE63] hover:bg-[#24262C] transition-colors"
                      >
                        Aplicar mejora
                      </button>
                    </div>
                    <p className="text-[11px] font-medium text-[#4B5563]">{sug.issue}</p>
                    <p className="text-[11px] text-[#111214] leading-relaxed">{sug.recommendation}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. ASISTENTE PEDAGÓGICO IA */}
          {!caps.canUseBasicGemini ? (
            <section
              aria-label="Asistente Pedagógico IA disponible en planes Plus y Pro"
              data-testid="gemini-locked-card"
              className="rounded-[28px] border border-[#ECEEF2] bg-[#F6F7F9] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] text-white">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[10px] font-semibold text-[#6B7280]">
                    Plan Base Gratis · Diagnóstico incluido
                  </p>
                  <h2 className="font-display text-sm font-bold text-[#111214]">
                    Asistente Pedagógico IA
                  </h2>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#525866]">
                Ya cuentas gratis con el <strong>Diagnóstico Curricular Instantáneo</strong> y sugerencias al escribir. Activa <strong>Plus ($2.990/mes o $6.990 × 3m)</strong> o <strong>Pro ($5.490/mes o $12.990 × 3m)</strong> para sumar corrección de estilo natural y revisión profunda con inteligencia artificial.
              </p>

              <div
                data-testid="user-ai-token-ledger"
                className="rounded-2xl bg-white p-3.5 space-y-1.5 border border-[#ECEEF2] text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#111214]">Diagnóstico Curricular</span>
                  <span className="font-mono font-bold text-[#14532D]">Ilimitado</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[#525866]">
                  <span>Análisis IA mensuales ({aiTokenUsage?.monthKey ?? 'mes actual'})</span>
                  <span className="font-mono font-semibold text-[#111214]">Disponible en Plus/PRO</span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#111214] px-4 py-2 text-xs font-bold text-white hover:bg-[#24262C] transition-colors"
                >
                  Ver planes mensuales →
                </button>
              </div>
            </section>
          ) : (
            <section
              aria-label="Asistente pedagógico con inteligencia artificial"
              className="rounded-[28px] bg-[#F6F7F9] p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#111214]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#9884F4] text-white">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    Asistente Pedagógico IA
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
                    Solicita revisión alineada a las Bases MINEDUC, nuevas variantes didácticas o pulido de redacción manteniendo tu estilo docente.
                  </p>
                </div>
              </div>

              {/* Per-user Monthly AI Quota */}
              {aiTokenUsage && (
                <div
                  data-testid="user-ai-token-ledger"
                  className="mt-4 rounded-2xl bg-white p-3.5 space-y-2 border border-[#ECEEF2]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#111214]">
                      Cuota IA ({aiTokenUsage.monthKey})
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#503BB0] tabular-nums">
                      {aiTokenUsage.isUnlimited
                        ? 'Ilimitado'
                        : `${formatTokenCount(aiTokenUsage.tokensRemaining)} disp.`}
                    </span>
                  </div>
                  {!aiTokenUsage.isUnlimited && (
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#ECEEF2]">
                      <div
                        className={`h-full rounded-full transition-all ${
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6B7280] font-mono">
                    <span>
                      {aiTokenUsage.isUnlimited
                        ? `${aiTokenUsage.requestsUsed} consultas este mes`
                        : `${aiTokenUsage.requestsUsed}/${aiTokenUsage.monthlyRequestLimit} análisis usados`}
                    </span>
                    <span>Renovación mensual</span>
                  </div>
                </div>
              )}

              {/* Explicit User Consent Checkbox */}
              <label className="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-2xl bg-white p-3.5 text-xs text-[#4B5563]">
                <input
                  type="checkbox"
                  checked={geminiAuthorized}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setGeminiAuthorized(checked);
                    if (checked) setGeminiError('');
                  }}
                  className="mt-0.5 h-4 w-4 rounded accent-[#111214]"
                />
                <span>
                  <strong className="font-semibold text-[#111214]">Autorizo el análisis IA</strong> sobre esta planificación cuando yo lo solicite.
                </span>
              </label>

              {/* PRO On-Demand Quick Pulse Block */}
              {caps.canUseRealtimeGemini && (
                <div
                  data-testid="gemini-realtime-panel"
                  className="mt-4 rounded-2xl bg-[#111214] p-4 text-white space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Radio className="h-4 w-4 text-[#E8EE63]" aria-hidden="true" />
                      <span className="font-display text-xs font-bold">
                        Pulso Pedagógico Rápido (PRO)
                      </span>
                    </div>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-[#E8EE63]">
                      PRO
                    </span>
                  </div>

                  <p className="text-[11px] leading-relaxed text-white/75">
                    Obtén 2 o 3 mejoras puntuales listas para aplicar con un clic en las secciones activas de tu borrador.
                  </p>

                  <button
                    type="button"
                    disabled={!geminiAuthorized || realtimeLoading || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                    onClick={() => void triggerRealtimeAssist(draft, lastEditedField || 'desarrollo')}
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-40"
                  >
                    {realtimeLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
                    )}
                    {realtimeLoading ? 'Analizando borrador...' : 'Pedir pulso IA puntual'}
                  </button>

                  {realtimeError && (
                    <p role="alert" className="rounded-xl bg-[#FCEEEC] p-2.5 text-[11px] font-medium text-[#B84A47]">
                      {realtimeError}
                    </p>
                  )}

                  {realtimeResult && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-white/70">Coherencia actual:</span>
                        <span className="font-mono font-bold text-[#E8EE63] uppercase">
                          {realtimeResult.coherenceLevel}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-white/90">
                        {realtimeResult.pulseSummary}
                      </p>

                      {realtimeResult.liveTips.map((tip) => (
                        <div key={tip.id} className="rounded-xl bg-white/10 p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#E8EE63]">
                              {tip.fieldLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => applyRealtimeTip(tip)}
                              className="rounded-full bg-[#E8EE63] px-2.5 py-0.5 text-[10px] font-bold text-[#111214] hover:bg-[#E1E853]"
                            >
                              Aplicar
                            </button>
                          </div>
                          <p className="text-[11px] text-white/80">{tip.reason}</p>
                          <p className="rounded-lg bg-black/25 p-2 text-[11px] text-white/90 line-clamp-3">
                            {tip.suggestedText}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 3 Explicit Gemini Action Buttons */}
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 xl:grid-cols-1">
                <button
                  type="button"
                  disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                  onClick={() => void handleGeminiAction('review')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#111214] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#26282E] disabled:cursor-not-allowed disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] transition-colors"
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
                  disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                  onClick={() => void handleGeminiAction('suggest')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-semibold text-[#111214] hover:bg-[#ECEEF2] disabled:cursor-not-allowed disabled:bg-white/60 disabled:text-[#9CA3AF] transition-colors"
                >
                  {geminiLoading === 'suggest' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Lightbulb className="h-3.5 w-3.5 text-[#111214]" aria-hidden="true" />
                  )}
                  Sugerencias IA avanzadas
                </button>

                <button
                  type="button"
                  disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                  onClick={() => void handleGeminiAction('correct')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#E8EE63] px-4 py-2.5 text-xs font-semibold text-[#111214] hover:bg-[#DFE64E] disabled:cursor-not-allowed disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] transition-colors"
                >
                  {geminiLoading === 'correct' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Corregir manteniendo mi tono
                </button>
              </div>

              {lastGeminiCostNote && (
                <p className="mt-3 rounded-xl bg-white px-3 py-2 font-mono text-[10px] font-medium text-[#525866]">
                  {lastGeminiCostNote}
                </p>
              )}

              {geminiError && (
                <div role="alert" className="mt-4 rounded-2xl bg-[#FCEEEC] p-3 text-xs font-medium text-[#B84A47]">
                  {geminiError}
                </div>
              )}

            {/* Result Tabs */}
            {(reviewResult || suggestionsResult || correctionResult) && (
              <div className="mt-5 border-t border-[#E5E7EB] pt-4">
                <div className="flex items-center gap-1 rounded-2xl bg-white p-1">
                  {reviewResult && (
                    <button
                      type="button"
                      onClick={() => setActiveAIPanel('review')}
                      className={`flex-1 rounded-xl py-1.5 text-xs font-semibold ${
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
                      className={`flex-1 rounded-xl py-1.5 text-xs font-semibold ${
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
                      className={`flex-1 rounded-xl py-1.5 text-xs font-semibold ${
                        activeAIPanel === 'correct' ? 'bg-[#111214] text-white' : 'text-[#6B7280]'
                      }`}
                    >
                      Corrección
                    </button>
                  )}
                </div>

                {/* Review Result */}
                {activeAIPanel === 'review' && reviewResult && (
                  <div className="mt-4 space-y-3 text-xs">
                    <div
                      className={`flex items-center gap-2 rounded-2xl p-3 font-semibold ${
                        reviewResult.verdict === 'cumple'
                          ? 'bg-[#D7F5E3] text-[#14532D]'
                          : reviewResult.verdict === 'no_corresponde'
                          ? 'bg-[#FCEEEC] text-[#B84A47]'
                          : 'bg-[#F4F1D6] text-[#5C4D0F]'
                      }`}
                    >
                      {reviewResult.verdict === 'cumple' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : reviewResult.verdict === 'no_corresponde' ? (
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>Dictamen: {reviewResult.verdictLabel}</span>
                    </div>

                    <p className="leading-relaxed text-[#111214]">{reviewResult.summary}</p>
                    <p className="leading-relaxed text-[#4B5563]">
                      <strong className="text-[#111214]">Alineación curricular: </strong>
                      {reviewResult.curriculumAlignment}
                    </p>

                    {reviewResult.strengths.length > 0 && (
                      <div className="rounded-2xl bg-white p-3.5">
                        <p className="font-semibold text-[#111214]">Fortalezas</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[#4B5563]">
                          {reviewResult.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {reviewResult.gaps.length > 0 && (
                      <div className="rounded-2xl bg-white p-3.5">
                        <p className="font-semibold text-[#111214]">Aspectos por mejorar</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[#4B5563]">
                          {reviewResult.gaps.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {reviewResult.missingElements.length > 0 && (
                      <div className="rounded-2xl bg-white p-3.5">
                        <p className="font-semibold text-[#111214]">Elementos faltantes</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[#4B5563]">
                          {reviewResult.missingElements.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <p className="text-[11px] text-[#8E929B]">
                      Referencia: {reviewResult.baseReference}
                    </p>
                  </div>
                )}

                {/* Suggestions Result */}
                {activeAIPanel === 'suggest' && suggestionsResult && (
                  <div className="mt-4 space-y-3 text-xs">
                    <p className="leading-relaxed text-[#111214]">{suggestionsResult.overview}</p>
                    <div className="space-y-2">
                      {suggestionsResult.suggestions.map((sug, i) => (
                        <div key={i} className="rounded-2xl bg-white p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111214]">{sug.section}</span>
                            <span
                              className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                sug.priority === 'alta'
                                  ? 'bg-[#FCEEEC] text-[#B84A47]'
                                  : sug.priority === 'media'
                                  ? 'bg-[#F4F1D6] text-[#5C4D0F]'
                                  : 'bg-[#EEF0F3] text-[#4B5563]'
                              }`}
                            >
                              {sug.priority}
                            </span>
                          </div>
                          <p className="mt-1 text-[#6B7280]">{sug.issue}</p>
                          <p className="mt-1 text-[#111214]">{sug.recommendation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Natural Correction Preview */}
                {activeAIPanel === 'correct' && correctionResult && (
                  <div className="mt-4 space-y-3 text-xs">
                    <p className="leading-relaxed text-[#111214]">{correctionResult.rationale}</p>
                    <p className="rounded-2xl bg-white p-3 text-[#4B5563]">
                      <strong className="text-[#111214]">Preservación de tu estilo: </strong>
                      {correctionResult.tonePreservationNotes}
                    </p>

                    <button
                      type="button"
                      onClick={applyAllCorrections}
                      className="w-full rounded-full bg-[#111214] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors"
                    >
                      Aplicar corrección completa al borrador
                    </button>

                    <div className="space-y-2">
                      {(
                        [
                          ['objetivoClase', 'Objetivo de la clase'],
                          ['inicio', 'Inicio'],
                          ['desarrollo', 'Desarrollo'],
                          ['cierre', 'Cierre'],
                          ['evaluacion', 'Evaluación'],
                          ['adaptacionesDUA', 'Adaptaciones DUA'],
                        ] as const
                      ).map(([key, label]) => {
                        const proposed = correctionResult.correctedFields[key];
                        if (!proposed) return null;
                        return (
                          <div key={key} className="rounded-2xl bg-white p-3.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#111214]">{label}</span>
                              <button
                                type="button"
                                onClick={() => applySingleFieldCorrection(key, proposed)}
                                className="rounded-full bg-[#F4F5F7] px-2.5 py-1 text-[11px] font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                              >
                                Aplicar
                              </button>
                            </div>
                            <p className="mt-1.5 whitespace-pre-line text-[#4B5563] line-clamp-4">
                              {proposed}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
          )}

          {/* Modo Estudiante Step-by-Step Pedagogical Guide */}
          {roleMode === 'estudiante' && (
            <section
              aria-label="Guía paso a paso Modo Estudiante"
              data-testid="student-mode-guide"
              className="rounded-[28px] bg-[#F9FBD8] p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#111214]">
                  Guía · Modo Estudiante
                </h2>
                <span className="rounded-lg bg-[#111214] px-2.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
                  {checklist.completedCount}/{checklist.totalCount}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#4B5563]">
                Sigue los pasos recomendados por los Planes de Estudio MINEDUC para estructurar una clase coherente.
              </p>

              {/* Deterministic Completeness Checklist */}
              <ul className="mt-4 space-y-2 rounded-2xl bg-white/85 p-3.5">
                {checklist.items.map((item) => (
                  <li key={item.id} className="flex items-start gap-2 text-xs">
                    <CheckCircle2
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        item.completed ? 'text-emerald-600' : 'text-[#C5C8D0]'
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <span className={item.completed ? 'font-semibold text-[#111214]' : 'text-[#4B5563]'}>
                        {item.label}
                      </span>
                      {!item.completed && (
                        <p className="text-[11px] text-[#6B7280]">{item.hint}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Step-by-step didactic tips */}
              <div className="mt-4 space-y-2.5">
                {STUDENT_MODE_GUIDE.map((step) => (
                  <div key={step.step} className="rounded-2xl bg-white/75 p-3">
                    <p className="text-xs font-semibold text-[#111214]">{step.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#4B5563]">{step.tip}</p>
                    <p className="mt-1 text-[11px] italic text-[#111214]/80">{step.example}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>

      {/* Save Custom Template Modal */}
      {showTemplateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-tpl-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-[2px] p-4"
        >
          <form
            onSubmit={handleSaveAsTemplate}
            className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_24px_64px_rgba(17,18,20,0.2)]"
          >
            <h3 id="save-tpl-title" className="font-display text-base font-semibold text-[#111214]">
              Guardar estructura como plantilla reutilizable
            </h3>
            <p className="mt-1 text-xs text-[#6B7280]">
              Guardará el contexto, duración ({draft.durationMinutes} min) y tus {draft.customFields.length} bloques personalizados.
            </p>
            <div className="mt-4">
              <label htmlFor="tpl-name-input" className="block text-xs font-medium text-[#6B7280]">
                Nombre de la plantilla
              </label>
              <input
                id="tpl-name-input"
                type="text"
                required
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder="Ej. Mi plantilla Colegio Los Andes 90 min"
                className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#111214]"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="rounded-full px-4 py-2 text-xs font-medium text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
              >
                Guardar plantilla
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Exercise & Games Bank Modal */}
      {showExerciseBank && (
        <ExerciseBankModal
          canUseFullBank={caps.canUseFullExerciseBank}
          onInsertActivity={(block: ExerciseBlockTarget, item: ExerciseBankItem) => {
            const snippet = `• ${item.title} (${item.durationMin} min): ${item.description}`;
            setDraft((prev) => ({
              ...prev,
              [block]: prev[block].trim() ? `${prev[block].trim()}\n\n${snippet}` : snippet,
              adaptacionesDUA: prev.adaptacionesDUA.includes(item.duaTip)
                ? prev.adaptacionesDUA
                : prev.adaptacionesDUA.trim()
                ? `${prev.adaptacionesDUA.trim()}\n• ${item.title}: ${item.duaTip}`
                : `• ${item.title}: ${item.duaTip}`,
            }));
            setShowExerciseBank(false);
            setSaveMessage(`Actividad "${item.title}" añadida a ${block.toUpperCase()}`);
            onNotify?.('success', `"${item.title}" insertada en ${block} + ajuste DUA.`);
            window.setTimeout(() => setSaveMessage(''), 2800);
          }}
          onOpenPricing={() => {
            setShowExerciseBank(false);
            onOpenPricing();
          }}
          onClose={() => setShowExerciseBank(false)}
        />
      )}

      {/* Rubric & Portfolio MBE Studio Modal */}
      {showRubricModal && (
        <RubricGeneratorModal
          plan={draft}
          matchingOAs={matchingOAs}
          branding={institutionalBranding}
          subscriptionTier={subscriptionTier}
          initialTab={rubricInitialTab}
          onOpenPricing={onOpenPricing}
          onTriggerPortfolioAi={() => {
            setMobilePlannerPane('asistente');
            void handleGeminiAction('review');
          }}
          onInsertIntoPlan={(rubricText, instrumentName) => {
            setDraft((prev) => ({
              ...prev,
              instrumentoEvaluacion: 'Rúbrica analítica de proceso',
              evaluacion: prev.evaluacion.trim()
                ? `${prev.evaluacion.trim()}\n\n${rubricText}`
                : rubricText,
            }));
            trackProductEvent('rubric_generated', { instrument: instrumentName });
            setSaveMessage(`Rúbrica insertada (${instrumentName})`);
            onNotify?.('success', `Rúbrica insertada en Evaluación (${instrumentName}).`);
            window.setTimeout(() => setSaveMessage(''), 2800);
          }}
          onClose={() => setShowRubricModal(false)}
        />
      )}
    </div>
  );
};
