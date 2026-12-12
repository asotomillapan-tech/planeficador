import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookMarked,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Dumbbell,
  FileSpreadsheet,
  Lightbulb,
  Loader2,
  Lock,
  Plus,
  Radio,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  CURRICULUM_OAS,
  CURRICULUM_SUBJECTS,
  EDUCATION_LEVELS,
  STUDENT_MODE_GUIDE,
} from '../data/curriculum';
import {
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
  runGeminiAutocomplete,
  runGeminiPlanAction,
  runGeminiRealtimeAssist,
} from '../services/geminiClient';
import { trackProductEvent } from '../services/workspaceCloudClient';
import { SmartAutocompleteTextarea } from './SmartAutocompleteTextarea';
import { RubricGeneratorModal } from './RubricGeneratorModal';
import { evaluatePlanChecklist } from '../utils/curriculumLogic';
import { exportPlansToExcel, exportPlanToPDF } from '../utils/exporters';
import { getPlanCapabilities } from '../utils/subscriptionLogic';
import { getTodayISO } from '../utils/storage';

interface PlannerViewProps {
  activePlan: LessonPlan;
  courses: Course[];
  templates: PlanTemplate[];
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  institutionalBranding?: InstitutionalBranding;
  onSavePlan: (plan: LessonPlan) => void;
  onCreateNewPlan: (templateId?: string) => void;
  onSaveTemplate: (template: PlanTemplate) => void;
  onOpenCurriculumSearch: () => void;
  onOpenPricing: () => void;
  onNotify?: (tone: 'success' | 'info' | 'error', message: string) => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({
  activePlan,
  courses,
  templates,
  roleMode,
  subscriptionTier,
  institutionalBranding,
  onSavePlan,
  onCreateNewPlan,
  onSaveTemplate,
  onOpenCurriculumSearch,
  onOpenPricing,
  onNotify,
}) => {
  const [draft, setDraft] = useState<LessonPlan>(activePlan);
  const [saveMessage, setSaveMessage] = useState('');
  const [validationError, setValidationError] = useState('');

  // Custom template & rubric modals
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showRubricModal, setShowRubricModal] = useState(false);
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

  // Pro Realtime Gemini Assistant state (inline autocomplete + live sidebar tips)
  const [realtimeEnabled, setRealtimeEnabled] = useState(false);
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
    setValidationError('');
  }, [activePlan.id, activePlan.updatedAt]);

  // Auto-adapt draft to sports context if entering Coach Mode on a blank plan
  useEffect(() => {
    if (isCoachMode && !draft.title && draft.context !== 'academia') {
      const sportTpl = templates.find((t) => t.context === 'academia');
      setDraft((prev) => ({
        ...prev,
        context: 'academia',
        templateId: sportTpl?.id ?? prev.templateId,
        level: 'Academia / Entrenamiento Deportivo',
        subject: 'Entrenamiento Deportivo',
      }));
    }
  }, [isCoachMode, draft.title, draft.context, templates]);

  const currentTemplate = useMemo(
    () => templates.find((t) => t.id === draft.templateId) ?? templates[0],
    [templates, draft.templateId]
  );

  const matchingOAs = useMemo(
    () => CURRICULUM_OAS.filter((oa) => oa.level === draft.level),
    [draft.level]
  );

  const checklist = useMemo(() => evaluatePlanChecklist(draft), [draft]);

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

  const triggerRealtimeAssist = useCallback(
    async (planSnapshot: LessonPlan, fieldName?: string) => {
      if (!caps.canUseRealtimeGemini || !geminiAuthorized) return;
      const hasContent =
        planSnapshot.objetivoClase.trim().length > 8 ||
        planSnapshot.desarrollo.trim().length > 12 ||
        planSnapshot.inicio.trim().length > 8;
      if (!hasContent) return;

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
          setRealtimeResult(res);
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setRealtimeError(
          err instanceof Error ? err.message : 'No se pudo consultar el asistente en tiempo real.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setRealtimeLoading(false);
        }
      }
    },
    [caps.canUseRealtimeGemini, geminiAuthorized, roleMode, matchingOAs]
  );

  // Debounced live analysis when Pro Realtime Assistant is toggled ON
  useEffect(() => {
    if (!caps.canUseRealtimeGemini || !geminiAuthorized || !realtimeEnabled) return;
    if (!lastEditedField) return;
    const timer = window.setTimeout(() => {
      void triggerRealtimeAssist(draft, lastEditedField);
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [
    caps.canUseRealtimeGemini,
    geminiAuthorized,
    realtimeEnabled,
    lastEditedField,
    draft.objetivoClase,
    draft.aptitudesHabilidades,
    draft.inicio,
    draft.desarrollo,
    draft.cierre,
    draft.evaluacion,
    draft.adaptacionesDUA,
    triggerRealtimeAssist,
  ]);

  const requestInlineAutocomplete = useCallback(
    async (params: {
      fieldName: string;
      fieldLabel: string;
      currentText: string;
      signal: AbortSignal;
    }) => {
      return runGeminiAutocomplete({
        authorized: geminiAuthorized,
        roleMode,
        fieldName: params.fieldName,
        fieldLabel: params.fieldLabel,
        currentText: params.currentText,
        plan: {
          ...draftRef.current,
          [params.fieldName]: params.currentText,
        },
        referenceOAs: matchingOAs,
        signal: params.signal,
      });
    },
    [geminiAuthorized, roleMode, matchingOAs]
  );

  const inlineAutocompleteActive = caps.canUseRealtimeGemini && geminiAuthorized && realtimeEnabled;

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
    setDraft((prev) => ({
      ...prev,
      courseId,
      level: course ? course.level : prev.level,
      context: course ? course.context : prev.context,
    }));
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
      setGeminiError('Marca primero la casilla de autorización para enviar tu planificación a Google Gemini.');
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
        setReviewResult(res);
        setDraft((prev) => ({
          ...prev,
          lastGeminiVerdict: res.verdict,
          status: res.verdict === 'cumple' ? 'revisada' : prev.status,
        }));
      } else if (action === 'suggest') {
        const res = await runGeminiPlanAction({
          action: 'suggest',
          authorized: true,
          roleMode,
          plan: draft,
          referenceOAs: matchingOAs,
        });
        setSuggestionsResult(res);
      } else {
        const res = await runGeminiPlanAction({
          action: 'correct',
          authorized: true,
          roleMode,
          plan: draft,
          referenceOAs: matchingOAs,
        });
        setCorrectionResult(res);
      }
    } catch (err: unknown) {
      setGeminiError(err instanceof Error ? err.message : 'Error al conectar con Google Gemini.');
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
      {/* Minimal Top Action Strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-2xl bg-[#F4F5F7] p-1">
            {(['escolar', 'academia'] as AppContextMode[]).map((ctx) => (
              <button
                key={ctx}
                type="button"
                onClick={() => updateField('context', ctx)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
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
            className="max-w-[240px] truncate rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] focus:outline-2 focus:outline-[#111214]"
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
            className="rounded-2xl bg-[#F4F5F7] px-3 py-2 text-xs font-medium text-[#111214]"
          >
            <option value="borrador">Borrador</option>
            <option value="revisada">Revisada</option>
            <option value="lista">Lista para aplicar</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCreateNewPlan(draft.templateId)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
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
            data-testid="open-rubric-generator-btn"
            onClick={() => setShowRubricModal(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#F4F1FE] px-3.5 py-2 text-xs font-semibold text-[#503BB0] hover:bg-[#EAE3FD] whitespace-nowrap"
          >
            <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Rúbrica
          </button>
          <button
            type="button"
            onClick={() => {
              exportPlanToPDF(draft, selectedCourseName, institutionalBranding);
              trackProductEvent('plan_export_pdf', { level: draft.level });
              onNotify?.('info', 'PDF generado con tu plantilla institucional.');
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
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
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleSave}
            title="Guardar planificación (Ctrl + S)"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Guardar</span>
            <span className="hidden xl:inline text-[10px] font-mono text-white/60">Ctrl+S</span>
          </button>
        </div>
      </div>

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

      {/* Coach Mode Active Strip (PRO) */}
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
                Modo Entrenador activo (PRO)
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

      {/* Main Split: Minimalist Notebook Canvas (Left 8 cols) + Gemini & Student Guide Rail (Right 4 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Clean White Notebook Paper Sheet (Inspired by Image 5 writing canvas) */}
        <div className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 sm:p-7 xl:col-span-8 shadow-[0_2px_16px_rgba(17,18,20,0.03)]">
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
                    onChange={(e) => updateField('level', e.target.value as EducationLevel)}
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
                        {c.name}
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

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="plan-subject" className="block text-[11px] font-medium text-[#8E929B]">
                    Asignatura / Área
                  </label>
                  <select
                    id="plan-subject"
                    value={draft.subject}
                    onChange={(e) => updateField('subject', e.target.value as CurriculumSubject)}
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs font-medium text-[#111214] focus:outline-2 focus:outline-[#111214]"
                  >
                    {CURRICULUM_SUBJECTS.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="plan-unidad" className="block text-[11px] font-medium text-[#8E929B]">
                    {isCoachMode ? 'Microciclo / Fase de temporada' : 'Unidad Didáctica / Microciclo'}
                  </label>
                  <input
                    id="plan-unidad"
                    type="text"
                    value={draft.unidad}
                    onChange={(e) => updateField('unidad', e.target.value)}
                    placeholder={
                      isCoachMode
                        ? 'Ej. Microciclo 4 · Transiciones y Velocidad'
                        : 'Ej. Unidad 1: Habilidades Motrices Específicas'
                    }
                    className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5 text-xs text-[#111214] focus:outline-2 focus:outline-[#111214]"
                  />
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
                  geminiAuthorized={geminiAuthorized}
                  requestSuggestion={requestInlineAutocomplete}
                />
              </div>

              <div>
                <label htmlFor="plan-objetivo-clase" className="block text-xs font-semibold text-[#111214]">
                  {isCoachMode ? 'Objetivo de la Sesión' : 'Objetivo de la Clase'}
                </label>
                <SmartAutocompleteTextarea
                  id="plan-objetivo-clase"
                  fieldName="objetivoClase"
                  fieldLabel={isCoachMode ? 'Objetivo de la Sesión' : 'Objetivo de la Clase'}
                  rows={2}
                  value={draft.objetivoClase}
                  onChange={(val) => updateField('objetivoClase', val)}
                  placeholder={
                    isCoachMode
                      ? 'Qué gesto técnico, decisión táctica o capacidad física entrenarás hoy...'
                      : 'Verbo observable + contenido motriz + contexto + actitud...'
                  }
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={geminiAuthorized}
                  requestSuggestion={requestInlineAutocomplete}
                />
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
                    geminiAuthorized={geminiAuthorized}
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
                    geminiAuthorized={geminiAuthorized}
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
                <div className="flex items-center gap-2">
                  {inlineAutocompleteActive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#111214] px-2.5 py-0.5 text-[10px] font-semibold text-[#E8EE63]">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Autocompletado PRO activo
                    </span>
                  )}
                  <span className="rounded-full bg-[#F4F5F7] px-3 py-1 font-mono text-[11px] font-semibold text-[#111214] tabular-nums">
                    {draft.durationMinutes} min
                  </span>
                </div>
              </div>

              <div>
                <label htmlFor="plan-inicio" className="block text-xs font-semibold text-[#111214]">
                  {isCoachMode
                    ? `Calentamiento / Activación Neuromuscular (~${Math.round(draft.durationMinutes * 0.18)} min)`
                    : `Inicio / Activación (~${Math.round(draft.durationMinutes * 0.15)} min)`}
                </label>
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
                      : 'Saludo, socialización del objetivo, movilidad articular y juego de activación...'
                  }
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={geminiAuthorized}
                  requestSuggestion={requestInlineAutocomplete}
                />
              </div>

              <div>
                <label htmlFor="plan-desarrollo" className="block text-xs font-semibold text-[#111214]">
                  {isCoachMode
                    ? `Bloque Principal de Carga y Tareas (~${Math.round(draft.durationMinutes * 0.67)} min)`
                    : `Desarrollo / Parte Principal (~${Math.round(draft.durationMinutes * 0.7)} min)`}
                </label>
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
                      : 'Progresión de actividades, estaciones, consignas técnicas/tácticas, pausas de hidratación...'
                  }
                  autocompleteEnabled={inlineAutocompleteActive}
                  geminiAuthorized={geminiAuthorized}
                  requestSuggestion={requestInlineAutocomplete}
                />
              </div>

              <div>
                <label htmlFor="plan-cierre" className="block text-xs font-semibold text-[#111214]">
                  {isCoachMode
                    ? `Regenerativo / Vuelta a la Calma (~${Math.round(draft.durationMinutes * 0.15)} min)`
                    : `Cierre / Vuelta a la Calma (~${Math.round(draft.durationMinutes * 0.15)} min)`}
                </label>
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
                  geminiAuthorized={geminiAuthorized}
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
                    geminiAuthorized={geminiAuthorized}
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
                    geminiAuthorized={geminiAuthorized}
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
                    geminiAuthorized={geminiAuthorized}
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

        {/* Right Rail: Tier-Aware Google Gemini Assistant + Realtime Pro Assistant + Modo Estudiante Guide */}
        <aside className="space-y-5 xl:col-span-4 xl:sticky xl:top-20">
          {!caps.canUseBasicGemini ? (
            <section
              aria-label="Asistente Google Gemini bloqueado en cuenta gratuita"
              data-testid="gemini-locked-card"
              className="rounded-[28px] border border-[#ECEEF2] bg-[#F6F7F9] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111214] text-white">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-mono text-[10px] font-semibold text-[#6B7280]">
                    Plan Base Gratis · Sin IA
                  </p>
                  <h2 className="font-display text-sm font-bold text-[#111214]">
                    Asistente Google Gemini
                  </h2>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-[#525866]">
                En tu cuenta gratuita puedes redactar, guardar en la nube y exportar a PDF/Excel. Activa <strong>Plus ($1.990/mes)</strong> o <strong>Pro ($2.990/mes)</strong> para revisar, sugerir y corregir con Google Gemini.
              </p>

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
              aria-label="Asistente curricular Google Gemini"
              className="rounded-[28px] bg-[#F6F7F9] p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#111214]">
                    <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#9884F4] text-white">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    Asistente Google Gemini
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">
                    Solo analiza tu borrador cuando tú lo autorizas. {isCoachMode ? 'Enfoque deportivo y carga RPE.' : `Contrasta contra Bases de ${draft.level}.`}
                  </p>
                </div>
              </div>

              {/* Explicit User Consent Checkbox */}
              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-2xl bg-white p-3.5 text-xs text-[#4B5563]">
                <input
                  type="checkbox"
                  checked={geminiAuthorized}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setGeminiAuthorized(checked);
                    if (checked) {
                      setGeminiError('');
                      if (caps.canUseRealtimeGemini) {
                        setRealtimeEnabled(true);
                      }
                    } else {
                      setRealtimeEnabled(false);
                    }
                  }}
                  className="mt-0.5 h-4 w-4 rounded accent-[#111214]"
                />
                <span>
                  <strong className="font-semibold text-[#111214]">Autorizo a Google Gemini</strong> a leer y analizar esta planificación.
                </span>
              </label>

              {/* PRO Realtime Gemini Assistant Block */}
              {caps.canUseRealtimeGemini ? (
                <div
                  data-testid="gemini-realtime-panel"
                  className="mt-4 rounded-2xl bg-[#111214] p-4 text-white space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Radio className="h-4 w-4 text-[#E8EE63]" aria-hidden="true" />
                      <span className="font-display text-xs font-bold">
                        Asistente en tiempo real (PRO)
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={realtimeEnabled}
                      disabled={!geminiAuthorized}
                      onClick={() => {
                        const next = !realtimeEnabled;
                        setRealtimeEnabled(next);
                        if (next && geminiAuthorized) {
                          void triggerRealtimeAssist(draft, lastEditedField || 'desarrollo');
                        }
                      }}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                        realtimeEnabled
                          ? 'bg-[#E8EE63] text-[#111214]'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      {realtimeEnabled ? 'Activo' : 'Activar'}
                    </button>
                  </div>

                  <p className="text-[11px] leading-relaxed text-white/75">
                    {realtimeEnabled
                      ? 'Autocompletado inline activo: al pausar 1 segundo en cualquier cuadro de texto, Gemini sugiere cómo continuar (acepta con Tab o →).'
                      : 'Actívalo tras autorizar Gemini para recibir autocompletado en los cuadros de texto y sugerencias en vivo.'}
                  </p>

                  <button
                    type="button"
                    disabled={!geminiAuthorized || realtimeLoading}
                    onClick={() => void triggerRealtimeAssist(draft, lastEditedField || 'desarrollo')}
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 disabled:opacity-40"
                  >
                    {realtimeLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#E8EE63]" aria-hidden="true" />
                    )}
                    {realtimeLoading ? 'Analizando borrador...' : 'Sugerir cambios ahora'}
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
              ) : (
                <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl bg-white p-3 text-[11px]">
                  <span className="text-[#525866]">
                    <strong className="text-[#111214]">¿Sugerencias en tiempo real?</strong> Requiere Plan PRO (activación por administración).
                  </span>
                  <button
                    type="button"
                    onClick={onOpenPricing}
                    className="rounded-full bg-[#F4F5F7] px-3 py-1 text-[10px] font-bold text-[#111214] hover:bg-[#E8EAEE] shrink-0"
                  >
                    Ver planes
                  </button>
                </div>
              )}

              {/* 3 Explicit Gemini Action Buttons */}
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 xl:grid-cols-1">
                <button
                  type="button"
                  disabled={!geminiAuthorized || geminiLoading !== null}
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
                  disabled={!geminiAuthorized || geminiLoading !== null}
                  onClick={() => void handleGeminiAction('suggest')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-semibold text-[#111214] hover:bg-[#ECEEF2] disabled:cursor-not-allowed disabled:bg-white/60 disabled:text-[#9CA3AF] transition-colors"
                >
                  {geminiLoading === 'suggest' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Lightbulb className="h-3.5 w-3.5 text-[#111214]" aria-hidden="true" />
                  )}
                  Sugerencias de Mejora
                </button>

                <button
                  type="button"
                  disabled={!geminiAuthorized || geminiLoading !== null}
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

      {/* Rubric & Grade Scale Generator Modal */}
      {showRubricModal && (
        <RubricGeneratorModal
          plan={draft}
          matchingOAs={matchingOAs}
          branding={institutionalBranding}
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
