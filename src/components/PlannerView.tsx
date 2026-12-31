import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  AlignLeft,
  Award,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  CloudRain,
  Cpu,
  Download,
  Dumbbell,
  Eye,
  FileSpreadsheet,
  FolderPlus,
  Layers,
  Lightbulb,
  Loader2,
  Lock,
  MessageSquare,
  MessageSquareText,
  Plus,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Timer,
  Trash2,
  UserPlus,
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
  CollabInvitation,
  CollabPlanVersion,
  CollabPresenceMember,
  CollabReactionEmoji,
  CollabRoom,
  CollabSectionComment,
  CollabSectionKey,
  Course,
  CurriculumSubject,
  EducationLevel,
  FriendConnection,
  GeminiCorrectionResult,
  GeminiReviewResult,
  GeminiSuggestionsResult,
  InstitutionalBranding,
  LessonPlan,
  PlanStatus,
  PlanTemplate,
  RealtimeConnectionState,
  SubscriptionTier,
  TeacherProfile,
  UserRoleMode,
} from '../types';
import {
  fetchAiTokenUsage,
  runGeminiPlanAction,
} from '../services/geminiClient';
import { trackProductEvent } from '../services/workspaceCloudClient';
import { SmartAutocompleteTextarea } from './SmartAutocompleteTextarea';
import { RubricGeneratorModal } from './RubricGeneratorModal';
import { ExerciseBankModal } from './ExerciseBankModal';
import { TrainingStudioEditor } from './TrainingStudioEditor';
import { CollabFloatingChatDrawer } from './CollabFloatingChatDrawer';
import { CollabSectionCommentsDrawer } from './CollabSectionCommentsDrawer';
import { UserAvatar } from './UserAvatar';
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
import {
  buildLocalRainyDayAdaptation,
  detectPeDiscipline,
  runLocalExpertCorrection,
  runLocalExpertReview,
  runLocalExpertSuggestions,
} from '../utils/peExpertKnowledgeEngine';
import {
  ensureTrainingSpecFromPlan,
  syncPlanWithTrainingSpec,
} from '../utils/trainingStudioLogic';
import { formatPlanFieldText } from '../utils/planTextFormatter';
import { countOpenCommentsBySection } from '../utils/collabEnhancementsLogic';
import { MentionCandidate } from '../utils/mentionsLogic';
import { getRemotePresencePeers } from '../utils/realtimeCollabLogic';
import { getDisplayFirstName } from '../utils/socialLogic';
import { formatTokenCount } from '../utils/aiTokenBudget';
import { exportPlansToExcel, exportPlanToPDF } from '../utils/exporters';
import { getPlanCapabilities } from '../utils/subscriptionLogic';
import { getTodayISO } from '../utils/storage';

export interface PlannerCollaborationProps {
  canUseCollaborate: boolean;
  profile: TeacherProfile;
  friends: FriendConnection[];
  rooms: CollabRoom[];
  activeRoom: CollabRoom | null;
  pendingCollabInvites?: CollabInvitation[];
  outgoingCollabInvites?: CollabInvitation[];
  roomPresence?: CollabPresenceMember[];
  realtimeStatus?: RealtimeConnectionState;
  roomVersions?: CollabPlanVersion[];
  roomVersionsLoading?: boolean;
  roomSectionComments?: CollabSectionComment[];
  focusSectionSignal?: string | null;
  onClearFocusSectionSignal?: () => void;
  onStartCollabFromPlan?: (plan: LessonPlan, collaboratorIds: string[]) => void;
  onSelectCollabRoom?: (roomId: string) => void;
  onExitCollabMode?: () => void;
  onUpdateRoomPlan: (
    roomId: string,
    updatedPlan: LessonPlan,
    sectionChanged: string,
    changedFields?: Partial<LessonPlan>,
    options?: { createSnapshot?: boolean; snapshotLabel?: string }
  ) => void;
  onSaveVersionCheckpoint?: (roomId: string, label: string) => Promise<void>;
  onRestoreVersion?: (roomId: string, versionId: string) => Promise<void>;
  onAddSectionComment?: (roomId: string, sectionKey: CollabSectionKey, text: string) => Promise<void>;
  onToggleResolveSectionComment?: (
    roomId: string,
    commentId: string,
    nextResolved: boolean
  ) => Promise<void>;
  onDeleteSectionComment?: (roomId: string, commentId: string) => Promise<void>;
  onToggleRoomMember: (roomId: string, friendId: string) => void;
  onInviteToRoom?: (roomId: string, friendId: string) => Promise<void>;
  onRespondCollabInvite?: (
    invitationId: string,
    action: 'accept' | 'decline',
    options?: { openRoom?: boolean }
  ) => Promise<void>;
  onSendMessage: (
    roomId: string,
    text: string,
    sectionTag?: string,
    replyTo?: { id: string; author: string; snippet: string } | null
  ) => void;
  onTogglePinMessage?: (roomId: string, messageId: string) => void;
  onToggleReactMessage?: (
    roomId: string,
    messageId: string,
    emoji: CollabReactionEmoji
  ) => void;
  onDeleteMessage?: (roomId: string, messageId: string) => void;
  onSyncRoom?: (roomId: string, options?: { skipPlanOverwrite?: boolean }) => Promise<void>;
  onJoinPresenceRoom?: (roomId: string | null) => void;
  onFocusField?: (roomId: string, field: string | null) => void;
  onTypingChange?: (roomId: string, isTyping: boolean) => void;
  onSaveCopyToLibrary?: (plan: LessonPlan) => void;
  hideExitToPersonal?: boolean;
}

interface PlannerViewProps {
  activePlan: LessonPlan;
  courses: Course[];
  annualUnits?: AnnualUnit[];
  templates: PlanTemplate[];
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  institutionalBranding?: InstitutionalBranding;
  collaboration?: PlannerCollaborationProps;
  onSavePlan: (plan: LessonPlan) => void;
  onCreateNewPlan: (templateId?: string) => void;
  onSaveTemplate: (template: PlanTemplate) => void;
  onOpenCurriculumSearch: () => void;
  onOpenPricing: () => void;
  onLaunchLiveCourtMode?: (plan: LessonPlan) => void;
  onNotify?: (tone: 'success' | 'info' | 'error', message: string) => void;
}

const PLAN_SECTION_TO_DOM_ID: Record<string, string> = {
  objetivoclase: 'plan-objetivo-clase',
  objetivo: 'plan-objetivo-clase',
  inicio: 'plan-inicio',
  desarrollo: 'plan-desarrollo',
  cierre: 'plan-cierre',
  evaluacion: 'plan-evaluacion',
  evaluación: 'plan-evaluacion',
  adaptacionesdua: 'plan-dua',
  dua: 'plan-dua',
};

const FIELD_LABEL_BY_KEY: Partial<Record<keyof LessonPlan, string>> = {
  title: 'Título',
  unidad: 'Unidad',
  level: 'Nivel',
  subject: 'Asignatura',
  oaCodes: 'OA',
  oaText: 'Descripción OA',
  studentCount: 'Estudiantes',
  durationMinutes: 'Duración',
  inicioMinutes: 'Minutos Inicio',
  desarrolloMinutes: 'Minutos Desarrollo',
  cierreMinutes: 'Minutos Cierre',
  objetivoClase: 'Objetivo de la clase',
  aptitudesHabilidades: 'Habilidades',
  actitudes: 'Actitudes',
  inicio: 'Inicio',
  desarrollo: 'Desarrollo',
  cierre: 'Cierre',
  evaluacion: 'Evaluación',
  instrumentoEvaluacion: 'Instrumento',
  recursos: 'Recursos',
  adaptacionesDUA: 'DUA',
  customFields: 'Secciones personalizadas',
};

export const PlannerView: React.FC<PlannerViewProps> = ({
  activePlan,
  courses,
  annualUnits = [],
  templates,
  roleMode,
  subscriptionTier,
  institutionalBranding,
  collaboration,
  onSavePlan,
  onCreateNewPlan,
  onSaveTemplate,
  onOpenCurriculumSearch,
  onOpenPricing,
  onLaunchLiveCourtMode,
  onNotify,
}) => {
  const activeCollabRoom = collaboration?.activeRoom ?? null;
  const isCollaborating = Boolean(activeCollabRoom);

  const [draft, setDraft] = useState<LessonPlan>(activeCollabRoom ? activeCollabRoom.plan : activePlan);
  const [saveMessage, setSaveMessage] = useState('');
  const [validationError, setValidationError] = useState('');

  // Unified Collaboration UI state inside conventional Planner
  const [showCollabPanel, setShowCollabPanel] = useState(false);
  const [selectedInviteFriends, setSelectedInviteFriends] = useState<string[]>([]);
  const [floatingChatOpen, setFloatingChatOpen] = useState(false);
  const [openCommentSection, setOpenCommentSection] = useState<CollabSectionKey | null>(null);
  const [highlightedFieldId, setHighlightedFieldId] = useState<string | null>(null);
  const [undoingVersion, setUndoingVersion] = useState(false);
  const [copiedToLibToast, setCopiedToLibToast] = useState(false);
  const [expandedLocalPreviewId, setExpandedLocalPreviewId] = useState<string | null>(null);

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

  // Unified Assistant outputs (Local PE Expert Engine by default · Gemini IA optional)
  const [showChecklist, setShowChecklist] = useState(false);
  const [showGeminiDrawer, setShowGeminiDrawer] = useState(false);
  const [geminiAuthorized, setGeminiAuthorized] = useState(false);
  const [geminiLoading, setGeminiLoading] = useState<'review' | 'suggest' | 'correct' | null>(null);
  const [geminiError, setGeminiError] = useState('');
  const [reviewResult, setReviewResult] = useState<GeminiReviewResult | null>(null);
  const [suggestionsResult, setSuggestionsResult] = useState<GeminiSuggestionsResult | null>(null);
  const [correctionResult, setCorrectionResult] = useState<GeminiCorrectionResult | null>(null);
  const [activeAIPanel, setActiveAIPanel] = useState<'review' | 'suggest' | 'correct' | null>(null);
  const [resultSourceLabel, setResultSourceLabel] = useState('');

  // 100% Local Pedagogical Engine & Local Inline Autocomplete (0 tokens)
  const [localAutocompleteEnabled, setLocalAutocompleteEnabled] = useState(true);
  const [localCategoryFilter, setLocalCategoryFilter] = useState<LocalPedagogicalCategory | 'all'>('all');
  const [customUnitMode, setCustomUnitMode] = useState(false);
  const [mobilePlannerPane, setMobilePlannerPane] = useState<'editor' | 'asistente'>('editor');

  // Per-user AI monthly token usage ledger (loaded only when opening optional Gemini drawer)
  const [aiTokenUsage, setAiTokenUsage] = useState<AiTokenUsageSummary | null>(null);

  const draftRef = useRef<LessonPlan>(draft);
  draftRef.current = draft;
  const focusedCollabFieldRef = useRef<keyof LessonPlan | null>(null);
  const prevCollabRoomIdRef = useRef<string | null>(activeCollabRoom?.id ?? null);

  // Sync draft when personal plan changes (only when NOT editing a collaborative room)
  useEffect(() => {
    if (activeCollabRoom) return;
    setDraft(activePlan);
    setReviewResult(null);
    setSuggestionsResult(null);
    setCorrectionResult(null);
    setGeminiError('');
    setResultSourceLabel('');
    setValidationError('');
    setCustomUnitMode(false);
  }, [activePlan.id, activePlan.updatedAt, activeCollabRoom]);

  // Sync draft when entering, switching, or receiving remote updates in a collaborative room
  useEffect(() => {
    if (!activeCollabRoom) {
      if (prevCollabRoomIdRef.current) {
        prevCollabRoomIdRef.current = null;
        setDraft(activePlan);
        setFloatingChatOpen(false);
        setOpenCommentSection(null);
      }
      return;
    }

    const roomChanged = prevCollabRoomIdRef.current !== activeCollabRoom.id;
    prevCollabRoomIdRef.current = activeCollabRoom.id;

    if (roomChanged) {
      setDraft(activeCollabRoom.plan);
      setReviewResult(null);
      setSuggestionsResult(null);
      setCorrectionResult(null);
      setGeminiError('');
      setResultSourceLabel('');
      setValidationError('');
      setCustomUnitMode(false);
      setOpenCommentSection(null);
      return;
    }

    // Remote update in the same room: preserve the field currently focused by the local user
    const activeField = focusedCollabFieldRef.current;
    setDraft((prev) => {
      const merged: LessonPlan = { ...activeCollabRoom.plan };
      if (activeField && activeField in prev) {
        (merged as unknown as Record<string, unknown>)[activeField] = prev[activeField];
      }
      return merged;
    });
  }, [activeCollabRoom, activePlan]);

  // Join / leave real-time presence room when activeCollabRoom changes
  useEffect(() => {
    if (!collaboration?.onJoinPresenceRoom) return;
    const roomId = activeCollabRoom?.id ?? null;
    collaboration.onJoinPresenceRoom(roomId);
    return () => {
      if (roomId) {
        collaboration.onFocusField?.(roomId, null);
        collaboration.onJoinPresenceRoom?.(null);
      }
    };
  }, [activeCollabRoom?.id]);

  // Derived collaborative presence & mentions
  const connectedFriends = useMemo(
    () => (collaboration?.friends ?? []).filter((f) => f.status === 'connected'),
    [collaboration?.friends]
  );

  const remotePeers = useMemo(
    () =>
      collaboration
        ? getRemotePresencePeers(collaboration.roomPresence ?? [], collaboration.profile.id)
        : [],
    [collaboration]
  );

  const peersByField = useMemo(() => {
    const map = new Map<string, CollabPresenceMember[]>();
    for (const peer of remotePeers) {
      if (!peer.activeField) continue;
      const list = map.get(peer.activeField) ?? [];
      list.push(peer);
      map.set(peer.activeField, list);
    }
    return map;
  }, [remotePeers]);

  const openCommentsBySection = useMemo(
    () => countOpenCommentsBySection(collaboration?.roomSectionComments ?? []),
    [collaboration?.roomSectionComments]
  );

  const collabMentionCandidates = useMemo<MentionCandidate[]>(() => {
    if (!activeCollabRoom || !collaboration) return [];
    const byId = new Map<string, MentionCandidate>();
    for (const f of connectedFriends) {
      if (activeCollabRoom.collaboratorIds.includes(f.id)) {
        byId.set(f.id, {
          id: f.id,
          name: f.name,
          handle: f.handle,
          avatarInitials: f.avatarInitials,
          avatarColor: f.avatarColor,
          avatarUrl: f.avatarUrl,
        });
      }
    }
    for (const peer of remotePeers) {
      if (!byId.has(peer.userId)) {
        const fallbackHandle = `@${peer.name
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '')}`;
        byId.set(peer.userId, {
          id: peer.userId,
          name: peer.name,
          handle: fallbackHandle,
          avatarInitials: peer.initials,
          avatarColor: peer.color,
          avatarUrl: peer.avatarUrl,
        });
      }
    }
    return Array.from(byId.values());
  }, [activeCollabRoom, collaboration, connectedFriends, remotePeers]);

  const handleJumpToSection = useCallback((sectionTag: string) => {
    const domId = PLAN_SECTION_TO_DOM_ID[sectionTag.toLowerCase()];
    if (!domId) return;
    setMobilePlannerPane('editor');
    setHighlightedFieldId(domId);
    window.setTimeout(() => {
      const el = document.getElementById(domId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 60);
    window.setTimeout(() => setHighlightedFieldId(null), 2400);
  }, []);

  // Honor focusSectionSignal (e.g. clicking an @mention notification)
  useEffect(() => {
    const sig = collaboration?.focusSectionSignal;
    if (!sig || !activeCollabRoom) return;
    const validSections: CollabSectionKey[] = [
      'objetivoClase',
      'inicio',
      'desarrollo',
      'cierre',
      'evaluacion',
      'adaptacionesDUA',
    ];
    if (validSections.includes(sig as CollabSectionKey)) {
      setOpenCommentSection(sig as CollabSectionKey);
    }
    handleJumpToSection(sig);
    collaboration?.onClearFocusSectionSignal?.();
  }, [collaboration?.focusSectionSignal, activeCollabRoom, handleJumpToSection, collaboration]);

  const handleCollabFieldFocus = (fieldKey: keyof LessonPlan) => {
    focusedCollabFieldRef.current = fieldKey;
    if (activeCollabRoom && collaboration?.onFocusField) {
      collaboration.onFocusField(activeCollabRoom.id, String(fieldKey));
    }
  };

  const handleCollabFieldBlur = () => {
    focusedCollabFieldRef.current = null;
    if (activeCollabRoom && collaboration?.onFocusField) {
      collaboration.onFocusField(activeCollabRoom.id, null);
    }
  };

  // Fetch user's monthly AI token ledger only when optional Gemini drawer is opened
  useEffect(() => {
    if (!caps.canUseBasicGemini || !showGeminiDrawer) return;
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
  }, [caps.canUseBasicGemini, showGeminiDrawer, subscriptionTier]);

  // Auto-adapt draft to sports context if entering Coach Mode on a blank personal plan
  useEffect(() => {
    if (activeCollabRoom) return;
    if (isCoachMode && !draft.title && draft.context !== 'academia') {
      const sportTpl = templates.find((t) => t.context === 'academia');
      setDraft((prev) => {
        const reconciled = reconcilePlanForLevelChange(
          {
            ...prev,
            templateId: sportTpl?.id ?? prev.templateId,
          },
          'Academia / Entrenamiento Deportivo',
          CURRICULUM_OAS,
          annualUnits,
          courses
        );
        return syncPlanWithTrainingSpec(reconciled, ensureTrainingSpecFromPlan(reconciled));
      });
    }
  }, [activeCollabRoom, isCoachMode, draft.title, draft.context, templates, annualUnits, courses]);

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

  const selectedOAs = useMemo(
    () => matchingOAs.filter((oa) => draft.oaCodes.includes(oa.code)),
    [matchingOAs, draft.oaCodes]
  );

  const detectedDiscipline = useMemo(
    () => detectPeDiscipline(draft, selectedOAs),
    [draft, selectedOAs]
  );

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

  const commitDraftChange = useCallback(
    (
      updater: (prev: LessonPlan) => LessonPlan,
      sectionChanged: string,
      changedKeys?: Array<keyof LessonPlan>,
      options?: { createSnapshot?: boolean; snapshotLabel?: string }
    ) => {
      const nextPlan = updater(draftRef.current);
      draftRef.current = nextPlan;
      setDraft(nextPlan);
      if (activeCollabRoom && collaboration?.onUpdateRoomPlan) {
        let patch: Partial<LessonPlan> | undefined;
        if (changedKeys && changedKeys.length > 0) {
          patch = {};
          for (const k of changedKeys) {
            (patch as Record<string, unknown>)[k] = nextPlan[k];
          }
        }
        collaboration.onUpdateRoomPlan(
          activeCollabRoom.id,
          nextPlan,
          sectionChanged,
          patch,
          options
        );
      }
    },
    [activeCollabRoom, collaboration]
  );

  const updateField = <K extends keyof LessonPlan>(key: K, value: LessonPlan[K]) => {
    commitDraftChange(
      (prev) => ({ ...prev, [key]: value }),
      FIELD_LABEL_BY_KEY[key] ?? String(key),
      [key]
    );
    if (validationError) setValidationError('');
  };

  const handleLevelChange = (nextLevel: EducationLevel) => {
    setCustomUnitMode(false);
    commitDraftChange(
      (prev) => reconcilePlanForLevelChange(prev, nextLevel, CURRICULUM_OAS, annualUnits, courses),
      'Nivel'
    );
    if (validationError) setValidationError('');
  };

  const handleApplyLocalSuggestion = (suggestion: LocalPedagogicalSuggestion) => {
    commitDraftChange(
      (prev) => applyLocalSuggestionToPlan(prev, suggestion),
      suggestion.fieldLabel,
      [suggestion.field],
      { createSnapshot: true, snapshotLabel: `Mejora · ${suggestion.fieldLabel}` }
    );
    setSaveMessage(`Mejora aplicada en "${suggestion.fieldLabel}".`);
    onNotify?.('success', `Sugerencia aplicada en ${suggestion.fieldLabel}.`);
    window.setTimeout(() => setSaveMessage(''), 2400);
  };

  const handleFormatAllParagraphs = () => {
    commitDraftChange(
      (prev) => ({
        ...prev,
        objetivoClase: formatPlanFieldText(prev.objetivoClase, 'objetivoClase'),
        inicio: formatPlanFieldText(prev.inicio, 'inicio'),
        desarrollo: formatPlanFieldText(prev.desarrollo, 'desarrollo'),
        cierre: formatPlanFieldText(prev.cierre, 'cierre'),
        evaluacion: formatPlanFieldText(prev.evaluacion, 'evaluacion'),
        adaptacionesDUA: formatPlanFieldText(prev.adaptacionesDUA, 'adaptacionesDUA'),
      }),
      'Formato editorial',
      ['objetivoClase', 'inicio', 'desarrollo', 'cierre', 'evaluacion', 'adaptacionesDUA']
    );
    setSaveMessage('Párrafos y espacios ordenados para una lectura más clara.');
    onNotify?.('success', 'Saltos de línea y párrafos ordenados en toda la planificación.');
    window.setTimeout(() => setSaveMessage(''), 2600);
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
    commitDraftChange(
      (prev) => ({
        ...prev,
        inicioMinutes: ideal.inicio,
        desarrolloMinutes: ideal.desarrollo,
        cierreMinutes: ideal.cierre,
      }),
      'Tiempos de bloques',
      ['inicioMinutes', 'desarrolloMinutes', 'cierreMinutes']
    );
    setSaveMessage(`Bloques ajustados automáticamente (${ideal.inicio} / ${ideal.desarrollo} / ${ideal.cierre} min).`);
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  const handleSyncTotalToBlocks = () => {
    const clampedTotal = Math.max(15, Math.min(240, blockMinutesSum));
    commitDraftChange(
      (prev) => ({
        ...prev,
        durationMinutes: clampedTotal,
        inicioMinutes: effectiveBlocks.inicio,
        desarrolloMinutes: effectiveBlocks.desarrollo,
        cierreMinutes: effectiveBlocks.cierre,
      }),
      'Duración total',
      ['durationMinutes', 'inicioMinutes', 'desarrolloMinutes', 'cierreMinutes']
    );
    setSaveMessage(`Duración total sincronizada a ${clampedTotal} min.`);
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  // Primary 100% local zero-token PE Expert Engine actions (instant, no Gemini tokens)
  const handleLocalExpertAction = (action: 'review' | 'suggest' | 'correct') => {
    setGeminiError('');
    setActiveAIPanel(action);
    const meta = {
      studentCount: effectiveStudentCount,
      courseName: selectedCourse?.name,
    };
    if (action === 'review') {
      const res = runLocalExpertReview(draft, matchingOAs, roleMode, meta);
      setReviewResult(res);
      setResultSourceLabel(`Motor Experto EF · ${detectedDiscipline.label} · 0 tokens`);
    } else if (action === 'suggest') {
      const res = runLocalExpertSuggestions(draft, matchingOAs, roleMode, meta);
      setSuggestionsResult(res);
      setResultSourceLabel(`Motor Experto EF · ${detectedDiscipline.label} · 0 tokens`);
    } else {
      const res = runLocalExpertCorrection(draft, matchingOAs, roleMode, meta);
      setCorrectionResult(res);
      setResultSourceLabel(`Pulido Experto EF · ${detectedDiscipline.label} · 0 tokens`);
    }
  };

  const handleApplyRainyDay = () => {
    const { disciplineLabel, updatedPlan } = buildLocalRainyDayAdaptation(draft, matchingOAs);
    commitDraftChange(
      () => updatedPlan,
      'Plan B Día de Lluvia',
      ['inicio', 'desarrollo', 'cierre', 'recursos'],
      { createSnapshot: true, snapshotLabel: `Plan B lluvia · ${disciplineLabel}` }
    );
    setSaveMessage(`Plan B de lluvia aplicado (${disciplineLabel}).`);
    onNotify?.('success', `Plan B para sala/gimnasio aplicado (${disciplineLabel}).`);
    window.setTimeout(() => setSaveMessage(''), 2800);
  };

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

  const handleSwitchContext = (ctx: AppContextMode) => {
    commitDraftChange(
      (prev) => {
        if (prev.context === ctx) return prev;
        if (ctx === 'academia') {
          const sportTpl = templates.find((t) => t.context === 'academia');
          const nextBase: LessonPlan = {
            ...prev,
            context: 'academia',
            templateId: sportTpl?.id ?? prev.templateId,
            level: 'Academia / Entrenamiento Deportivo',
            subject:
              prev.subject && prev.subject !== 'Educación Física y Salud'
                ? prev.subject
                : 'Entrenamiento Deportivo',
            durationMinutes: prev.durationMinutes || 60,
          };
          const spec = ensureTrainingSpecFromPlan(nextBase);
          return syncPlanWithTrainingSpec(nextBase, spec);
        }
        const schoolTpl = templates.find((t) => t.context === 'escolar');
        return {
          ...prev,
          context: 'escolar',
          templateId: schoolTpl?.id ?? prev.templateId,
          level:
            prev.level === 'Academia / Entrenamiento Deportivo'
              ? '5° Básico'
              : prev.level,
          subject:
            prev.subject === 'Entrenamiento Deportivo'
              ? 'Educación Física y Salud'
              : prev.subject,
        };
      },
      ctx === 'academia' ? 'Estudio Deporte / Gimnasio' : 'Planificación Escolar',
      ['context', 'templateId', 'level', 'subject', 'trainingSpec']
    );
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    if (!tpl) return;
    commitDraftChange(
      (prev) => {
        const next: LessonPlan = {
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
        };
        if (tpl.context === 'academia') {
          return syncPlanWithTrainingSpec(
            {
              ...next,
              level: 'Academia / Entrenamiento Deportivo',
            },
            ensureTrainingSpecFromPlan(next)
          );
        }
        return next;
      },
      'Plantilla'
    );
  };

  const handleSelectCourse = (courseId: string) => {
    const course = courses.find((c) => c.id === courseId);
    commitDraftChange((prev) => {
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
    }, 'Curso');
  };

  const handleToggleOA = (oaCode: string) => {
    const oaObj = CURRICULUM_OAS.find((o) => o.code === oaCode);
    commitDraftChange(
      (prev) => {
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
      },
      'OA',
      ['oaCodes', 'oaText', 'unidad', 'actitudes']
    );
  };

  const handleSave = useCallback(() => {
    const current = draftRef.current;
    if (!current.title.trim()) {
      setValidationError('Agrega un título breve a tu planificación antes de guardar.');
      onNotify?.('error', 'Agrega un título breve antes de guardar.');
      return;
    }
    if (activeCollabRoom && collaboration?.onSaveCopyToLibrary) {
      collaboration.onSaveCopyToLibrary({
        ...current,
        title: current.title.trim(),
        updatedAt: getTodayISO(),
      });
      setCopiedToLibToast(true);
      setSaveMessage('Copia guardada en tu biblioteca personal.');
      window.setTimeout(() => {
        setCopiedToLibToast(false);
        setSaveMessage('');
      }, 2800);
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
  }, [activeCollabRoom, collaboration, onNotify, onSavePlan]);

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
    commitDraftChange(
      (prev) => ({
        ...prev,
        customFields: [...prev.customFields, { id: `cf-${Date.now()}`, label, value: '' }],
      }),
      'Secciones personalizadas',
      ['customFields']
    );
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
        setResultSourceLabel(res.cached ? 'Gemini IA · Caché (0 tokens)' : 'Gemini IA · Segunda opinión');
        commitDraftChange(
          (prev) => ({
            ...prev,
            lastGeminiVerdict: res.data.verdict,
            status: res.data.verdict === 'cumple' ? 'revisada' : prev.status,
          }),
          'Revisión IA',
          ['lastGeminiVerdict', 'status']
        );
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
        setResultSourceLabel(res.cached ? 'Gemini IA · Caché (0 tokens)' : 'Gemini IA · Segunda opinión');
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
        setResultSourceLabel(res.cached ? 'Gemini IA · Caché (0 tokens)' : 'Gemini IA · Corrección avanzada');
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
    commitDraftChange(
      (prev) => ({
        ...prev,
        objetivoClase: cf.objetivoClase ? formatPlanFieldText(cf.objetivoClase, 'objetivoClase') : prev.objetivoClase,
        aptitudesHabilidades: cf.aptitudesHabilidades ? formatPlanFieldText(cf.aptitudesHabilidades, 'aptitudesHabilidades') : prev.aptitudesHabilidades,
        actitudes: cf.actitudes ? formatPlanFieldText(cf.actitudes, 'actitudes') : prev.actitudes,
        inicio: cf.inicio ? formatPlanFieldText(cf.inicio, 'inicio') : prev.inicio,
        desarrollo: cf.desarrollo ? formatPlanFieldText(cf.desarrollo, 'desarrollo') : prev.desarrollo,
        cierre: cf.cierre ? formatPlanFieldText(cf.cierre, 'cierre') : prev.cierre,
        evaluacion: cf.evaluacion ? formatPlanFieldText(cf.evaluacion, 'evaluacion') : prev.evaluacion,
        adaptacionesDUA: cf.adaptacionesDUA ? formatPlanFieldText(cf.adaptacionesDUA, 'adaptacionesDUA') : prev.adaptacionesDUA,
        status: 'revisada',
      }),
      'Corrección IA completa',
      [
        'objetivoClase',
        'aptitudesHabilidades',
        'actitudes',
        'inicio',
        'desarrollo',
        'cierre',
        'evaluacion',
        'adaptacionesDUA',
        'status',
      ],
      { createSnapshot: true, snapshotLabel: 'Corrección IA completa' }
    );
    setSaveMessage(
      isCollaborating
        ? 'Corrección aplicada y sincronizada con la sala.'
        : 'Corrección natural aplicada. Recuerda guardar los cambios.'
    );
    window.setTimeout(() => setSaveMessage(''), 3200);
  };

  const applySingleFieldCorrection = (
    field: keyof GeminiCorrectionResult['correctedFields'],
    value: string
  ) => {
    const formatted = formatPlanFieldText(value, field);
    commitDraftChange(
      (prev) => ({ ...prev, [field]: formatted }),
      FIELD_LABEL_BY_KEY[field] ?? String(field),
      [field],
      { createSnapshot: true, snapshotLabel: `Corrección IA · ${FIELD_LABEL_BY_KEY[field] ?? field}` }
    );
    setSaveMessage('Sección actualizada con la propuesta.');
    window.setTimeout(() => setSaveMessage(''), 2200);
  };

  const handleQuickUndoCollabVersion = async () => {
    if (!activeCollabRoom || !collaboration?.onRestoreVersion || undoingVersion) return;
    const latest = collaboration.roomVersions?.[0];
    if (!latest) return;
    setUndoingVersion(true);
    try {
      await collaboration.onRestoreVersion(activeCollabRoom.id, latest.id);
    } finally {
      setUndoingVersion(false);
    }
  };

  const handleShareAiInsightToChat = (summaryText: string, sectionTag = 'General') => {
    if (!activeCollabRoom || !collaboration?.onSendMessage) return;
    collaboration.onSendMessage(activeCollabRoom.id, summaryText, sectionTag, null);
    setFloatingChatOpen(true);
    onNotify?.('success', 'Resumen compartido en el chat del equipo.');
  };

  const renderFieldPeerHint = (fieldKey: string) => {
    const peers = peersByField.get(fieldKey);
    if (!peers || peers.length === 0) return null;
    const names = peers.map((p) => getDisplayFirstName(p.name)).join(', ');
    return (
      <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-[#F2FFCC] px-2 py-0.5 text-[10px] font-semibold text-[#3B5200]">
        {names} {peers.length > 1 ? 'editando' : 'editando'}
      </span>
    );
  };

  const renderSectionCommentToggle = (sectionKey: CollabSectionKey) => {
    if (!activeCollabRoom || !collaboration?.onAddSectionComment) return null;
    const openCount = openCommentsBySection[sectionKey] ?? 0;
    const isOpen = openCommentSection === sectionKey;
    return (
      <button
        type="button"
        data-testid={`collab-comments-toggle-${sectionKey}`}
        onClick={() => setOpenCommentSection(isOpen ? null : sectionKey)}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
          isOpen || openCount > 0
            ? 'bg-[#C7FF2E] text-[#0F0F0F]'
            : 'bg-[#F4F4F4] text-[#808080] hover:text-[#0F0F0F]'
        }`}
        title="Notas y comentarios del equipo en este bloque"
      >
        <MessageSquareText className="h-3 w-3" aria-hidden="true" />
        <span>Notas{openCount > 0 ? ` (${openCount})` : ''}</span>
      </button>
    );
  };

  const renderSectionCommentDrawer = (sectionKey: CollabSectionKey) => {
    if (!activeCollabRoom || !collaboration?.onAddSectionComment) return null;
    return (
      <CollabSectionCommentsDrawer
        sectionKey={sectionKey}
        comments={(collaboration.roomSectionComments ?? []).filter(
          (c) => c.sectionKey === sectionKey
        )}
        currentUserId={collaboration.profile.id}
        isRoomOwner={activeCollabRoom.ownerId === collaboration.profile.id}
        isOpen={openCommentSection === sectionKey}
        mentionCandidates={collabMentionCandidates}
        onToggleOpen={() => setOpenCommentSection(null)}
        onAddComment={(sk, txt) => collaboration.onAddSectionComment!(activeCollabRoom.id, sk, txt)}
        onToggleResolve={(cid, res) =>
          collaboration.onToggleResolveSectionComment
            ? collaboration.onToggleResolveSectionComment(activeCollabRoom.id, cid, res)
            : Promise.resolve()
        }
        onDeleteComment={(cid) =>
          collaboration.onDeleteSectionComment
            ? collaboration.onDeleteSectionComment(activeCollabRoom.id, cid)
            : Promise.resolve()
        }
      />
    );
  };

  const selectedCourseName = courses.find((c) => c.id === draft.courseId)?.name;

  return (
    <div className="space-y-5">
      {/* Minimal Top Action Strip (Single-line scrollable rows on mobile, wrapped on desktop) */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <div className="inline-flex shrink-0 rounded-2xl bg-[#F4F4F4] p-1">
            {(['escolar', 'academia'] as AppContextMode[]).map((ctx) => {
              const active = draft.context === ctx;
              return (
                <button
                  key={ctx}
                  type="button"
                  data-testid={`context-switch-${ctx}`}
                  onClick={() => handleSwitchContext(ctx)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#0F0F0F] text-white shadow-xs'
                      : 'text-[#808080] hover:text-[#0F0F0F]'
                  }`}
                >
                  {ctx === 'academia' && (
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? 'bg-[#C7FF2E]' : 'bg-[#808080]/50'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  {ctx === 'escolar' ? 'Establecimiento' : 'Deporte / Gimnasio'}
                </button>
              );
            })}
          </div>

          <label htmlFor="plan-template-select" className="sr-only">
            Plantilla de planificación
          </label>
          <select
            id="plan-template-select"
            value={draft.templateId}
            onChange={(e) => handleApplyTemplate(e.target.value)}
            className="min-h-[40px] max-w-[210px] sm:max-w-[240px] shrink-0 truncate rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-medium text-[#0F0F0F] focus:outline-2 focus:outline-[#0F0F0F]"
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
            className="min-h-[40px] shrink-0 rounded-2xl bg-[#F4F4F4] px-3 py-2 text-xs font-medium text-[#0F0F0F]"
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
            title={isCollaborating ? 'Guardar copia en tu biblioteca personal (Ctrl + S)' : 'Guardar planificación (Ctrl + S)'}
            className={`inline-flex sm:hidden min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              copiedToLibToast
                ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                : 'bg-[#0F0F0F] text-white hover:bg-[#2E2E2E]'
            }`}
          >
            {isCollaborating ? (
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isCollaborating ? (copiedToLibToast ? 'Copiada' : 'Guardar copia') : 'Guardar'}</span>
          </button>
          {collaboration && (
            <button
              type="button"
              data-testid="planner-collab-toggle-btn"
              onClick={() => {
                if (!collaboration.canUseCollaborate) {
                  onOpenPricing();
                  return;
                }
                setShowCollabPanel((prev) => !prev);
              }}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                isCollaborating
                  ? 'bg-[#0F0F0F] text-[#C7FF2E] hover:bg-[#2E2E2E]'
                  : showCollabPanel
                  ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                  : 'bg-[#F2FFCC] text-[#3B5200] hover:bg-[#F2FFCC]'
              }`}
              title={
                isCollaborating
                  ? 'Gestionar equipo y salas colaborativas'
                  : 'Invitar colegas a colaborar en esta planificación'
              }
            >
              {!collaboration.canUseCollaborate ? (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : isCollaborating ? (
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isCollaborating
                  ? `Equipo (${activeCollabRoom!.collaboratorIds.length + 1})`
                  : 'Colaborar'}
              </span>
              {!isCollaborating && (collaboration.pendingCollabInvites?.length ?? 0) > 0 && (
                <span className="rounded-full bg-[#0F0F0F] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C7FF2E] tabular-nums">
                  {collaboration.pendingCollabInvites!.length}
                </span>
              )}
            </button>
          )}
          {!isCollaborating && (
            <button
              type="button"
              onClick={() => onCreateNewPlan(draft.templateId)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-medium text-[#0F0F0F] hover:bg-[#E5E5E5] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Nueva
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTemplateModal(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-medium text-[#0F0F0F] hover:bg-[#E5E5E5] whitespace-nowrap"
          >
            <BookMarked className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
            Plantilla
          </button>
          <button
            type="button"
            data-testid="open-exercise-bank-btn"
            onClick={() => setShowExerciseBank(true)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#ECFDF3] px-3.5 py-2 text-xs font-semibold text-[#3B5200] hover:bg-[#F2FFCC] whitespace-nowrap"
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
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F2FFCC] px-3.5 py-2 text-xs font-semibold text-[#3B5200] hover:bg-[#F2FFCC] whitespace-nowrap"
          >
            {!caps.canUseRubricGenerator ? (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Rúbrica</span>
          </button>
          {!isCoachMode && (
            <button
              type="button"
              data-testid="open-portfolio-mbe-btn"
              onClick={() => {
                setRubricInitialTab('portafolio');
                setShowRubricModal(true);
              }}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-semibold text-[#0F0F0F] hover:bg-[#E5E5E5] whitespace-nowrap"
            >
              {!caps.canUsePortfolioStudio ? (
                <Lock className="h-3.5 w-3.5 text-[#808080]" aria-hidden="true" />
              ) : (
                <Award className="h-3.5 w-3.5 text-[#3B5200]" aria-hidden="true" />
              )}
              <span>Portafolio MBE</span>
            </button>
          )}
          {onLaunchLiveCourtMode && (
            <button
              type="button"
              data-testid="planner-launch-court-mode-btn"
              onClick={() => onLaunchLiveCourtMode(draft)}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#C7FF2E] px-3.5 py-2 text-xs font-bold text-[#0F0F0F] hover:brightness-95 whitespace-nowrap"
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
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-medium text-[#0F0F0F] hover:bg-[#E5E5E5] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => {
              void exportPlansToExcel([draft], courses, draft.title || 'planificacion');
              trackProductEvent('plan_export_excel', { level: draft.level });
              onNotify?.('info', 'Planilla Excel (.xlsx) descargada.');
            }}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-medium text-[#0F0F0F] hover:bg-[#E5E5E5] whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleSave}
            title={isCollaborating ? 'Guardar copia en tu biblioteca personal (Ctrl + S)' : 'Guardar planificación (Ctrl + S)'}
            className={`hidden sm:inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              copiedToLibToast
                ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                : 'bg-[#0F0F0F] text-white hover:bg-[#2E2E2E]'
            }`}
          >
            {isCollaborating ? (
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isCollaborating ? (copiedToLibToast ? 'Copiada' : 'Guardar copia') : 'Guardar'}</span>
            {!isCollaborating && (
              <span className="hidden xl:inline text-[10px] font-mono text-white/60">Ctrl+S</span>
            )}
          </button>
        </div>
      </div>

      {/* Active Collaborative Room Status Strip */}
      {isCollaborating && activeCollabRoom && collaboration && (
        <div
          data-testid="planner-active-collab-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-xs"
        >
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F0F0F] px-2.5 py-1 text-[10px] font-bold text-[#C7FF2E]">
              <Users className="h-3 w-3" aria-hidden="true" />
              En vivo
            </span>
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-[#0F0F0F] truncate">
                Sala: {activeCollabRoom.title}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#808080]">
                <span>{activeCollabRoom.lastActivity}</span>
                {remotePeers.length > 0 && (
                  <span
                    data-testid="collab-live-presence"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#0F0F0F]"
                  >
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex -space-x-1.5">
                      {remotePeers.slice(0, 3).map((peer) => (
                        <span
                          key={peer.userId}
                          title={`${peer.name} conectado en esta sala`}
                          className="inline-flex rounded-full ring-2 ring-white"
                        >
                          <UserAvatar
                            name={peer.name}
                            initials={peer.initials}
                            color={peer.color}
                            avatarUrl={peer.avatarUrl}
                            size="xs"
                          />
                        </span>
                      ))}
                    </span>
                    <span>
                      {remotePeers.length === 1
                        ? `${getDisplayFirstName(remotePeers[0].name)} en línea`
                        : `${remotePeers.length} colegas en línea`}
                    </span>
                  </span>
                )}
                {collaboration.realtimeStatus === 'reconnecting' && typeof navigator !== 'undefined' && !navigator.onLine && (
                  <span className="font-semibold text-[#525252]">· Sin conexión</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {collaboration.onRestoreVersion && (collaboration.roomVersions?.length ?? 0) > 0 && (
              <button
                type="button"
                data-testid="collab-quick-undo-btn"
                disabled={undoingVersion}
                onClick={() => void handleQuickUndoCollabVersion()}
                title={`Deshacer y volver a "${collaboration.roomVersions![0].label}"`}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-white border border-[#E5E5E5] px-3 py-1 text-[11px] font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4] disabled:opacity-50 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{undoingVersion ? 'Deshaciendo...' : 'Deshacer'}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="planner-open-floating-chat-btn"
              onClick={() => setFloatingChatOpen((prev) => !prev)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#0F0F0F] px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-[#2E2E2E] whitespace-nowrap"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#C7FF2E]" aria-hidden="true" />
              <span>{floatingChatOpen ? 'Ocultar chat' : 'Chat equipo'}</span>
              <span className="font-mono text-[10px] text-[#C7FF2E] tabular-nums">
                {activeCollabRoom.messages.length}
              </span>
            </button>
            {!collaboration.hideExitToPersonal && collaboration.onExitCollabMode && (
              <button
                type="button"
                data-testid="planner-exit-collab-btn"
                onClick={() => {
                  setShowCollabPanel(false);
                  setFloatingChatOpen(false);
                  collaboration.onExitCollabMode?.();
                }}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#F4F4F4] px-3 py-1 text-[11px] font-semibold text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F] whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Volver a mi borrador</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inline Collaboration & Invite Panel */}
      {showCollabPanel && collaboration && collaboration.canUseCollaborate && (
        <section
          aria-label="Opciones de colaboración en equipo"
          data-testid="planner-collab-panel"
          className="rounded-[24px] border border-[#E5E5E5] bg-[#FAFAFA] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#0F0F0F]">
                {isCollaborating
                  ? 'Gestionar equipo de esta sala'
                  : 'Invitar colegas a colaborar en esta planificación'}
              </h3>
              <p className="mt-0.5 text-xs text-[#808080]">
                {isCollaborating
                  ? 'Suma o invita colegas de tu red. Todos editan en tiempo real con el Asistente IA y el chat emergente.'
                  : 'Convierte este borrador en una sala compartida para redactar junto a colegas sin perder las herramientas de IA.'}
              </p>
            </div>
            <button
              type="button"
              aria-label="Cerrar panel de colaboración"
              onClick={() => setShowCollabPanel(false)}
              className="rounded-full p-1.5 text-[#808080] hover:bg-black/5 hover:text-[#0F0F0F]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Pending incoming invitations */}
          {(collaboration.pendingCollabInvites?.length ?? 0) > 0 && collaboration.onRespondCollabInvite && (
            <div className="rounded-2xl border border-[#C7FF2E] bg-[#F2FFCC]/55 p-3.5 space-y-2">
              <p className="text-xs font-bold text-[#3B5200]">
                Invitaciones pendientes ({collaboration.pendingCollabInvites!.length})
              </p>
              <div className="space-y-2">
                {collaboration.pendingCollabInvites!.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0F0F0F] truncate">{inv.roomTitle}</p>
                      <p className="text-[11px] text-[#808080]">
                        Invitado por {inv.inviterName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void collaboration.onRespondCollabInvite!(inv.id, 'accept', {
                            openRoom: true,
                          });
                          setShowCollabPanel(false);
                        }}
                        className="rounded-full bg-[#0F0F0F] px-3 py-1 text-[11px] font-semibold text-[#C7FF2E]"
                      >
                        Aceptar y abrir
                      </button>
                      <button
                        type="button"
                        onClick={() => void collaboration.onRespondCollabInvite!(inv.id, 'decline')}
                        className="rounded-full bg-[#F4F4F4] px-3 py-1 text-[11px] font-semibold text-[#525252]"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isCollaborating && activeCollabRoom ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#525252]">Integrantes:</span>
                <span className="rounded-full bg-[#0F0F0F] px-3 py-1 text-[11px] font-semibold text-white">
                  Tú ({collaboration.profile.avatarInitials})
                </span>
                {connectedFriends.length === 0 ? (
                  <span className="text-xs text-[#808080]">
                    Conecta con colegas desde tu perfil para invitarlos a esta sala.
                  </span>
                ) : (
                  connectedFriends.map((f) => {
                    const inRoom = activeCollabRoom.collaboratorIds.includes(f.id);
                    const isPending = (collaboration.outgoingCollabInvites ?? []).some(
                      (inv) =>
                        inv.roomId === activeCollabRoom.id &&
                        inv.inviteeId === f.id &&
                        inv.status === 'pending'
                    );
                    return (
                      <button
                        key={f.id}
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (inRoom) {
                            collaboration.onToggleRoomMember(activeCollabRoom.id, f.id);
                          } else if (collaboration.onInviteToRoom) {
                            void collaboration.onInviteToRoom(activeCollabRoom.id, f.id);
                          } else {
                            collaboration.onToggleRoomMember(activeCollabRoom.id, f.id);
                          }
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          inRoom
                            ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                            : isPending
                            ? 'bg-[#FEF3C7] text-[#92400E] cursor-default'
                            : 'bg-white text-[#2E2E2E] border border-[#E5E5E5] hover:bg-[#0F0F0F] hover:text-white'
                        }`}
                      >
                        {inRoom
                          ? `✓ ${getDisplayFirstName(f.name)}`
                          : isPending
                          ? `Pendiente · ${getDisplayFirstName(f.name)}`
                          : `+ Invitar a ${getDisplayFirstName(f.name)}`}
                      </button>
                    );
                  })
                )}
              </div>
              <p className="text-[11px] text-[#808080]">
                Al invitar a un colega, le llegará una notificación instantánea para sumarse a la sala.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-semibold text-[#525252]">
                  Selecciona colegas de tu red (opcional)
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {connectedFriends.length === 0 ? (
                    <p className="text-xs text-[#808080]">
                      Aún no tienes colegas conectados. Puedes iniciar la sala ahora e invitar después desde tu red.
                    </p>
                  ) : (
                    connectedFriends.map((f) => {
                      const picked = selectedInviteFriends.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            setSelectedInviteFriends((prev) =>
                              picked ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                            )
                          }
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                            picked
                              ? 'bg-[#0F0F0F] text-[#C7FF2E]'
                              : 'bg-white text-[#2E2E2E] border border-[#E5E5E5] hover:border-[#0F0F0F]'
                          }`}
                        >
                          {picked ? `✓ ${getDisplayFirstName(f.name)}` : `+ ${getDisplayFirstName(f.name)}`}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  data-testid="planner-start-collab-btn"
                  onClick={() => {
                    collaboration.onStartCollabFromPlan?.(draft, selectedInviteFriends);
                    setSelectedInviteFriends([]);
                    setShowCollabPanel(false);
                    setFloatingChatOpen(true);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-[#C7FF2E] hover:bg-[#2E2E2E]"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {selectedInviteFriends.length > 0
                      ? `Invitar (${selectedInviteFriends.length}) y colaborar en esta clase`
                      : 'Activar colaboración en esta clase'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Switch to another existing room */}
          {collaboration.rooms.length > 0 && collaboration.onSelectCollabRoom && (
            <div className="border-t border-[#E5E5E5] pt-3 space-y-2">
              <p className="text-[11px] font-semibold text-[#525252]">
                Tus salas colaborativas ({collaboration.rooms.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {collaboration.rooms.map((r) => {
                  const isCurrent = activeCollabRoom?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        collaboration.onSelectCollabRoom?.(r.id);
                        setShowCollabPanel(false);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isCurrent
                          ? 'bg-[#0F0F0F] text-white'
                          : 'bg-white border border-[#E5E5E5] text-[#0F0F0F] hover:border-[#0F0F0F]'
                      }`}
                    >
                      <span className="truncate max-w-[180px]">{r.title}</span>
                      <span className="font-mono text-[10px] opacity-75">
                        ({r.collaboratorIds.length + 1})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {showExportFeedbackPulse && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2.5 text-xs text-[#525252]"
        >
          <span>
            <strong className="text-[#0F0F0F]">Beta:</strong> ¿Cómo quedó tu PDF descargado?
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                trackProductEvent('beta_pdf_pulse', { helpful: true });
                setShowExportFeedbackPulse(false);
                onNotify?.('success', '¡Gracias por tu pulso Beta!');
              }}
              className="min-h-[32px] rounded-full bg-[#F2FFCC] px-3 py-1 text-[11px] font-semibold text-[#3B5200] hover:brightness-95"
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
              className="min-h-[32px] rounded-full bg-[#F4F4F4] px-3 py-1 text-[11px] font-semibold text-[#525252] hover:text-[#0F0F0F]"
            >
              Puede mejorar
            </button>
            <button
              type="button"
              aria-label="Cerrar pulso Beta"
              onClick={() => setShowExportFeedbackPulse(false)}
              className="p-1 text-[#808080] hover:text-[#0F0F0F]"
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
          className="flex items-center gap-2 rounded-2xl bg-[#F2FFCC] px-4 py-2.5 text-xs font-semibold text-[#3B5200]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* Coach Mode Active Strip (only when viewing a school plan while Coach Mode is toggled) */}
      {isCoachMode && draft.context === 'escolar' && (
        <div
          data-testid="coach-mode-planner-bar"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0F0F0F] px-4 py-3 text-xs text-white"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#C7FF2E] text-[#0F0F0F]">
              <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display font-semibold text-white">
                Modo Entrenador activo
              </p>
              <p className="text-[11px] text-white/70">
                Pasa al Estudio Deportivo / Gimnasio para programar bloques, series, cargas y sRPE.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleSwitchContext('academia')}
            className="rounded-full bg-[#C7FF2E] px-3.5 py-1.5 text-[11px] font-bold text-[#0F0F0F] hover:bg-[#B8F01D] whitespace-nowrap"
          >
            Abrir Estudio Deporte / Gimnasio
          </button>
        </div>
      )}

      {/* Mobile/Tablet Segmented Switcher (Planificación vs Diagnóstico e IA) */}
      <div
        role="tablist"
        aria-label="Cambiar entre planificación y asistente pedagógico"
        className="xl:hidden grid grid-cols-2 gap-1 rounded-full bg-[#F4F4F4] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePlannerPane === 'editor'}
          onClick={() => setMobilePlannerPane('editor')}
          className={`min-h-[42px] rounded-full px-3 text-xs font-semibold transition-colors ${
            mobilePlannerPane === 'editor'
              ? 'bg-[#0F0F0F] text-white shadow-sm'
              : 'text-[#808080] hover:text-[#0F0F0F]'
          }`}
        >
          {draft.context === 'academia' ? 'Entrenamiento' : 'Planificación'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePlannerPane === 'asistente'}
          onClick={() => setMobilePlannerPane('asistente')}
          className={`min-h-[42px] rounded-full px-3 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 ${
            mobilePlannerPane === 'asistente'
              ? 'bg-[#0F0F0F] text-white shadow-sm'
              : 'text-[#808080] hover:text-[#0F0F0F]'
          }`}
        >
          <span>Diagnóstico e IA</span>
          <span
            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
              mobilePlannerPane === 'asistente'
                ? 'bg-[#C7FF2E] text-[#0F0F0F]'
                : 'bg-white text-[#0F0F0F]'
            }`}
          >
            {localAnalysis.overallScore}%
          </span>
        </button>
      </div>

      {/* Main Split: Dedicated Training Studio OR Minimalist School Notebook Canvas (Left 8 cols) + Expert Assistant Rail (Right 4 cols) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {draft.context === 'academia' ? (
          <div
            className={`xl:col-span-8 ${
              mobilePlannerPane === 'editor' ? 'block' : 'hidden xl:block'
            }`}
          >
            <TrainingStudioEditor
              draft={draft}
              courses={courses}
              onCommitPlan={commitDraftChange}
              onOpenExerciseBank={() => setShowExerciseBank(true)}
              onNotify={onNotify}
            />
          </div>
        ) : (
        /* Clean White Notebook Paper Sheet (School MINEDUC Canvas) */
        <div
          className={`rounded-[24px] sm:rounded-[28px] border border-[#E5E5E5] bg-white p-4 sm:p-7 xl:col-span-8 shadow-[0_2px_16px_rgba(17,18,20,0.03)] ${
            mobilePlannerPane === 'editor' ? 'block' : 'hidden xl:block'
          }`}
        >
          <div className="divide-y divide-[#F4F4F4]">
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
                className="w-full border-0 bg-transparent font-display text-xl font-bold text-[#0F0F0F] placeholder:text-[#808080] focus:outline-none sm:text-2xl"
              />

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="plan-level" className="block text-[11px] font-medium text-[#808080]">
                    {isCoachMode ? 'Categoría deportiva' : 'Nivel / Categoría'}
                  </label>
                  <select
                    id="plan-level"
                    value={draft.level}
                    onChange={(e) => handleLevelChange(e.target.value as EducationLevel)}
                    className="mt-1 w-full rounded-2xl bg-[#F4F4F4] px-3 py-2.5 text-xs font-medium text-[#0F0F0F] focus:outline-2 focus:outline-[#0F0F0F]"
                  >
                    {EDUCATION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="plan-course" className="block text-[11px] font-medium text-[#808080]">
                    {isCoachMode ? 'Plantel / Equipo' : 'Curso / Grupo'}
                  </label>
                  <select
                    id="plan-course"
                    value={draft.courseId}
                    onChange={(e) => handleSelectCourse(e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-[#F4F4F4] px-3 py-2.5 text-xs font-medium text-[#0F0F0F] focus:outline-2 focus:outline-[#0F0F0F]"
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
                  <label htmlFor="plan-date" className="block text-[11px] font-medium text-[#808080]">
                    Fecha (opcional)
                  </label>
                  <div className="mt-1 flex items-center gap-1.5">
                    <input
                      id="plan-date"
                      type="date"
                      value={draft.date}
                      onChange={(e) => updateField('date', e.target.value)}
                      className="w-full rounded-2xl bg-[#F4F4F4] px-3 py-2.5 font-mono text-xs text-[#0F0F0F] focus:outline-2 focus:outline-[#0F0F0F]"
                    />
                    {draft.date && (
                      <button
                        type="button"
                        aria-label="Quitar fecha"
                        onClick={() => updateField('date', '')}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F4F4F4] text-[#808080] hover:text-[#0F0F0F]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="plan-duration" className="block text-[11px] font-medium text-[#808080]">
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
                    className="mt-1 w-full rounded-2xl bg-[#F4F4F4] px-3 py-2.5 font-mono text-xs text-[#0F0F0F] tabular-nums focus:outline-2 focus:outline-[#0F0F0F]"
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="plan-subject" className="block text-[11px] font-medium text-[#808080]">
                    Asignatura de {draft.level}
                  </label>
                  <select
                    id="plan-subject"
                    value={draft.subject}
                    onChange={(e) => updateField('subject', e.target.value as CurriculumSubject)}
                    className="mt-1 w-full rounded-2xl bg-[#F4F4F4] px-3 py-2.5 text-xs font-medium text-[#0F0F0F] focus:outline-2 focus:outline-[#0F0F0F]"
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
                    <label htmlFor="plan-unidad" className="block text-[11px] font-medium text-[#808080]">
                      {isCoachMode ? `Microciclos de ${draft.level}` : `Unidades de ${draft.level}`}
                    </label>
                    <span className="font-mono text-[10px] text-[#808080]">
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
                    className="mt-1 w-full rounded-2xl bg-[#F4F4F4] px-3 py-2.5 text-xs font-medium text-[#0F0F0F] focus:outline-2 focus:outline-[#0F0F0F]"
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
                      className="mt-2 w-full rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs text-[#0F0F0F] focus:outline-2 focus:outline-[#0F0F0F]"
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="plan-student-count" className="block text-[11px] font-medium text-[#808080]">
                    {isCoachMode ? 'N° de deportistas' : 'N° de estudiantes'}
                  </label>
                  {selectedCourse && selectedCourse.students.length > 0 ? (
                    <div
                      data-testid="plan-course-student-count"
                      className="mt-1 flex min-h-[38px] items-center justify-between gap-2 rounded-2xl bg-[#EEF8F1] px-3 py-2 text-xs font-semibold text-[#3B5200]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{selectedCourse.students.length} en nómina</span>
                      </span>
                      <span className="truncate text-[10px] font-medium text-[#3B5200]">
                        {selectedCourse.name}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-1 relative">
                      <Users
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#808080]"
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
                        className="w-full rounded-2xl bg-[#F4F4F4] pl-8 pr-3 py-2.5 font-mono text-xs text-[#0F0F0F] tabular-nums focus:outline-2 focus:outline-[#0F0F0F]"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Section 1: OA & Curriculum Alignment */}
            <div className="py-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#0F0F0F]">
                  {isCoachMode
                    ? 'Objetivos Técnicos, Tácticos y Físicos'
                    : 'Objetivos de Aprendizaje (OA) del Nivel'}
                </h2>
                {!isCoachMode && (
                  <button
                    type="button"
                    onClick={onOpenCurriculumSearch}
                    className="rounded-full bg-[#F4F4F4] px-3 py-1 text-[11px] font-semibold text-[#0F0F0F] hover:bg-[#E5E5E5]"
                  >
                    Buscador avanzado de OA →
                  </button>
                )}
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
                            ? 'bg-[#0F0F0F] text-white'
                            : 'bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F]'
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
                <label htmlFor="plan-oa-text" className="block text-[11px] font-medium text-[#808080]">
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

              <div
                onFocusCapture={() => handleCollabFieldFocus('objetivoClase')}
                onBlurCapture={handleCollabFieldBlur}
                className={`space-y-2 transition-all ${
                  highlightedFieldId === 'plan-objetivo-clase'
                    ? 'rounded-2xl ring-2 ring-[#C7FF2E] p-1.5 -m-1.5'
                    : peersByField.has('objetivoClase')
                    ? 'rounded-2xl ring-2 ring-[#F2FFCC] p-1.5 -m-1.5'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label htmlFor="plan-objetivo-clase" className="flex items-center text-xs font-semibold text-[#0F0F0F]">
                      <span>{isCoachMode ? 'Objetivo de la Sesión' : 'Objetivo de la Clase'}</span>
                      {renderFieldPeerHint('objetivoClase')}
                    </label>
                    {renderSectionCommentToggle('objetivoClase')}
                  </div>
                  <button
                    type="button"
                    data-testid="suggest-structured-objective-btn"
                    onClick={handleApplySuggestedObjective}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F2FFCC] px-3 py-1 text-[11px] font-semibold text-[#3B5200] hover:bg-[#F2FFCC] transition-colors"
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
                  rows={3}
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
                {renderSectionCommentDrawer('objetivoClase')}
                {/* Evaluación Docente 4-pillar live checklist */}
                <div
                  data-testid="objective-pillars-bar"
                  className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px]"
                >
                  <span className="font-semibold text-[#808080] mr-0.5">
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
                          ? 'bg-[#F2FFCC] text-[#3B5200]'
                          : 'bg-[#F4F4F4] text-[#808080]'
                      }`}
                    >
                      {pillar.ok ? (
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      ) : (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            pillar.warn ? 'bg-[#B84A47]' : 'bg-[#808080]'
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
                  <label htmlFor="plan-aptitudes" className="block text-xs font-medium text-[#525252]">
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
                  <label htmlFor="plan-actitudes" className="block text-xs font-medium text-[#525252]">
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
                <h2 className="font-display text-sm font-semibold text-[#0F0F0F]">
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
                        ? 'bg-[#0F0F0F] text-[#C7FF2E]'
                        : 'bg-[#F4F4F4] text-[#808080] hover:text-[#0F0F0F]'
                    }`}
                  >
                    <Zap className="h-3 w-3" aria-hidden="true" />
                    Asistente de escritura: {localAutocompleteEnabled ? 'Activo' : 'Inactivo'}
                  </button>
                  <button
                    type="button"
                    data-testid="format-paragraphs-btn"
                    onClick={handleFormatAllParagraphs}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F4] px-2.5 py-1 text-[11px] font-semibold text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F]"
                    title="Agrega saltos de línea y aire entre párrafos para una lectura más limpia"
                  >
                    <AlignLeft className="h-3 w-3" aria-hidden="true" />
                    Ordenar párrafos
                  </button>
                  <button
                    type="button"
                    data-testid="auto-distribute-blocks-btn"
                    onClick={handleAutoDistributeBlocks}
                    className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F4] px-2.5 py-1 text-[11px] font-semibold text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F]"
                    title="Repartir los minutos de Inicio, Desarrollo y Cierre según la duración total"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Auto-distribuir
                  </button>
                  <span
                    data-testid="block-duration-summary"
                    className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold tabular-nums ${
                      blocksMatchTotal
                        ? 'bg-[#F2FFCC] text-[#3B5200]'
                        : 'bg-[#F2FFCC] text-[#3B5200]'
                    }`}
                  >
                    {effectiveBlocks.inicio} + {effectiveBlocks.desarrollo} + {effectiveBlocks.cierre} = {blockMinutesSum} / {draft.durationMinutes} min
                  </span>
                  {!blocksMatchTotal && (
                    <button
                      type="button"
                      data-testid="sync-total-duration-btn"
                      onClick={handleSyncTotalToBlocks}
                      className="rounded-full bg-[#0F0F0F] px-2.5 py-1 text-[10px] font-bold text-[#C7FF2E] hover:bg-[#2E2E2E]"
                    >
                      Ajustar total a {blockMinutesSum} min
                    </button>
                  )}
                </div>
              </div>

              <div
                onFocusCapture={() => handleCollabFieldFocus('inicio')}
                onBlurCapture={handleCollabFieldBlur}
                className={`transition-all ${
                  highlightedFieldId === 'plan-inicio'
                    ? 'rounded-2xl ring-2 ring-[#C7FF2E] p-1.5 -m-1.5'
                    : peersByField.has('inicio')
                    ? 'rounded-2xl ring-2 ring-[#F2FFCC] p-1.5 -m-1.5'
                    : ''
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label htmlFor="plan-inicio" className="flex items-center text-xs font-semibold text-[#0F0F0F]">
                      <span>
                        {isCoachMode
                          ? 'Calentamiento / Activación Neuromuscular'
                          : 'Inicio / Activación'}
                      </span>
                      {renderFieldPeerHint('inicio')}
                    </label>
                    {renderSectionCommentToggle('inicio')}
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-[11px] text-[#525252]">
                    <Clock className="h-3 w-3 text-[#808080]" aria-hidden="true" />
                    <input
                      type="number"
                      aria-label="Duración en minutos de Inicio"
                      data-testid="block-minutes-inicio"
                      min={1}
                      max={180}
                      value={draft.inicioMinutes ?? effectiveBlocks.inicio}
                      onChange={(e) => handleBlockMinuteChange('inicioMinutes', e.target.value)}
                      className="w-12 rounded-md border border-[#E5E5E5] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-[#0F0F0F] tabular-nums focus:border-[#0F0F0F] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] font-semibold text-[#808080]">min</span>
                  </div>
                </div>
                <SmartAutocompleteTextarea
                  id="plan-inicio"
                  fieldName="inicio"
                  fieldLabel={isCoachMode ? 'Calentamiento / Activación Neuromuscular' : 'Inicio / Activación'}
                  rows={4}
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
                {renderSectionCommentDrawer('inicio')}
              </div>

              <div
                onFocusCapture={() => handleCollabFieldFocus('desarrollo')}
                onBlurCapture={handleCollabFieldBlur}
                className={`transition-all ${
                  highlightedFieldId === 'plan-desarrollo'
                    ? 'rounded-2xl ring-2 ring-[#C7FF2E] p-1.5 -m-1.5'
                    : peersByField.has('desarrollo')
                    ? 'rounded-2xl ring-2 ring-[#F2FFCC] p-1.5 -m-1.5'
                    : ''
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label htmlFor="plan-desarrollo" className="flex items-center text-xs font-semibold text-[#0F0F0F]">
                      <span>
                        {isCoachMode
                          ? 'Bloque Principal de Carga y Tareas'
                          : 'Desarrollo / Parte Principal'}
                      </span>
                      {renderFieldPeerHint('desarrollo')}
                    </label>
                    {renderSectionCommentToggle('desarrollo')}
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-[11px] text-[#525252]">
                    <Clock className="h-3 w-3 text-[#808080]" aria-hidden="true" />
                    <input
                      type="number"
                      aria-label="Duración en minutos de Desarrollo"
                      data-testid="block-minutes-desarrollo"
                      min={1}
                      max={180}
                      value={draft.desarrolloMinutes ?? effectiveBlocks.desarrollo}
                      onChange={(e) => handleBlockMinuteChange('desarrolloMinutes', e.target.value)}
                      className="w-12 rounded-md border border-[#E5E5E5] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-[#0F0F0F] tabular-nums focus:border-[#0F0F0F] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] font-semibold text-[#808080]">min</span>
                  </div>
                </div>
                <SmartAutocompleteTextarea
                  id="plan-desarrollo"
                  fieldName="desarrollo"
                  fieldLabel={isCoachMode ? 'Bloque Principal de Carga y Tareas' : 'Desarrollo / Parte Principal'}
                  rows={7}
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
                {renderSectionCommentDrawer('desarrollo')}
              </div>

              <div
                onFocusCapture={() => handleCollabFieldFocus('cierre')}
                onBlurCapture={handleCollabFieldBlur}
                className={`transition-all ${
                  highlightedFieldId === 'plan-cierre'
                    ? 'rounded-2xl ring-2 ring-[#C7FF2E] p-1.5 -m-1.5'
                    : peersByField.has('cierre')
                    ? 'rounded-2xl ring-2 ring-[#F2FFCC] p-1.5 -m-1.5'
                    : ''
                }`}
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label htmlFor="plan-cierre" className="flex items-center text-xs font-semibold text-[#0F0F0F]">
                      <span>
                        {isCoachMode
                          ? 'Regenerativo / Vuelta a la Calma'
                          : 'Cierre / Vuelta a la Calma'}
                      </span>
                      {renderFieldPeerHint('cierre')}
                    </label>
                    {renderSectionCommentToggle('cierre')}
                  </div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-[11px] text-[#525252]">
                    <Clock className="h-3 w-3 text-[#808080]" aria-hidden="true" />
                    <input
                      type="number"
                      aria-label="Duración en minutos de Cierre"
                      data-testid="block-minutes-cierre"
                      min={1}
                      max={180}
                      value={draft.cierreMinutes ?? effectiveBlocks.cierre}
                      onChange={(e) => handleBlockMinuteChange('cierreMinutes', e.target.value)}
                      className="w-12 rounded-md border border-[#E5E5E5] bg-white px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-[#0F0F0F] tabular-nums focus:border-[#0F0F0F] focus:outline-none"
                    />
                    <span className="font-mono text-[10px] font-semibold text-[#808080]">min</span>
                  </div>
                </div>
                <SmartAutocompleteTextarea
                  id="plan-cierre"
                  fieldName="cierre"
                  fieldLabel={isCoachMode ? 'Regenerativo / Vuelta a la Calma' : 'Cierre / Vuelta a la Calma'}
                  rows={4}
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
                {renderSectionCommentDrawer('cierre')}
              </div>
            </div>

            {/* Section 3: Evaluation, Resources & Inclusion (DUA) */}
            <div className="py-6 space-y-4">
              <h2 className="font-display text-sm font-semibold text-[#0F0F0F]">
                {isCoachMode
                  ? 'Control de Carga, Material y Prevención'
                  : 'Evaluación, Recursos e Inclusión (DUA)'}
              </h2>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div
                  onFocusCapture={() => handleCollabFieldFocus('evaluacion')}
                  onBlurCapture={handleCollabFieldBlur}
                  className={`sm:col-span-2 transition-all ${
                    highlightedFieldId === 'plan-evaluacion'
                      ? 'rounded-2xl ring-2 ring-[#C7FF2E] p-1.5 -m-1.5'
                      : peersByField.has('evaluacion')
                      ? 'rounded-2xl ring-2 ring-[#F2FFCC] p-1.5 -m-1.5'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label htmlFor="plan-evaluacion" className="flex items-center text-xs font-medium text-[#525252]">
                      <span>{isCoachMode ? 'Control de Carga (RPE) y Observación Técnica' : 'Indicadores de Evaluación'}</span>
                      {renderFieldPeerHint('evaluacion')}
                    </label>
                    {renderSectionCommentToggle('evaluacion')}
                  </div>
                  <SmartAutocompleteTextarea
                    id="plan-evaluacion"
                    fieldName="evaluacion"
                    fieldLabel={isCoachMode ? 'Control de Carga (RPE) y Observación Técnica' : 'Indicadores de Evaluación'}
                    rows={4}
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
                  {renderSectionCommentDrawer('evaluacion')}
                </div>
                <div>
                  <label htmlFor="plan-instrumento" className="block text-xs font-medium text-[#525252]">
                    Instrumento
                  </label>
                  <select
                    id="plan-instrumento"
                    value={draft.instrumentoEvaluacion}
                    onChange={(e) => updateField('instrumentoEvaluacion', e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-[#F4F4F4] px-3 py-2.5 text-xs text-[#0F0F0F]"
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
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-[#D9D0FC] bg-[#F2FFCC] px-3 py-2 text-[11px] font-semibold text-[#3B5200] hover:bg-[#F2FFCC] transition-colors"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Generar rúbrica + escala
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="plan-recursos" className="block text-xs font-medium text-[#525252]">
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
                <div
                  onFocusCapture={() => handleCollabFieldFocus('adaptacionesDUA')}
                  onBlurCapture={handleCollabFieldBlur}
                  className={`transition-all ${
                    highlightedFieldId === 'plan-dua'
                      ? 'rounded-2xl ring-2 ring-[#C7FF2E] p-1.5 -m-1.5'
                      : peersByField.has('adaptacionesDUA')
                      ? 'rounded-2xl ring-2 ring-[#F2FFCC] p-1.5 -m-1.5'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label htmlFor="plan-dua" className="flex items-center text-xs font-medium text-[#525252]">
                      <span>
                        {isCoachMode
                          ? 'Ajustes por Fatiga, Nivel o Prevención'
                          : 'Adaptaciones Curriculares / Inclusión (DUA)'}
                      </span>
                      {renderFieldPeerHint('adaptacionesDUA')}
                    </label>
                    {renderSectionCommentToggle('adaptacionesDUA')}
                  </div>
                  <SmartAutocompleteTextarea
                    id="plan-dua"
                    fieldName="adaptacionesDUA"
                    fieldLabel={
                      isCoachMode
                        ? 'Ajustes por Fatiga, Nivel o Prevención'
                        : 'Adaptaciones Curriculares / Inclusión (DUA)'
                    }
                    rows={3}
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
                  {renderSectionCommentDrawer('adaptacionesDUA')}
                </div>
              </div>
            </div>

            {/* Section 4: Customizable Fields */}
            <div className="pt-6 space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#0F0F0F]">
                Secciones Personalizadas de tu Plantilla
              </h2>
              {draft.customFields.map((field) => (
                <div key={field.id} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor={`custom-${field.id}`} className="text-xs font-medium text-[#525252]">
                      {field.label}
                    </label>
                    <button
                      type="button"
                      aria-label={`Eliminar sección ${field.label}`}
                      onClick={() =>
                        commitDraftChange(
                          (prev) => ({
                            ...prev,
                            customFields: prev.customFields.filter((f) => f.id !== field.id),
                          }),
                          'Secciones personalizadas',
                          ['customFields']
                        )
                      }
                      className="text-[#808080] hover:text-[#B84A47] p-1"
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
                      commitDraftChange(
                        (prev) => ({
                          ...prev,
                          customFields: prev.customFields.map((f) =>
                            f.id === field.id ? { ...f, value: val } : f
                          ),
                        }),
                        field.label,
                        ['customFields']
                      )
                    }
                    autocompleteEnabled={inlineAutocompleteActive}
                    geminiAuthorized={true}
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
                  className="flex-1 rounded-2xl bg-[#F4F4F4] px-3.5 py-2.5 text-xs text-[#0F0F0F]"
                />
                <button
                  type="button"
                  onClick={handleAddCustomField}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-2xl bg-[#F4F4F4] px-3.5 py-2 text-xs font-semibold text-[#0F0F0F] hover:bg-[#E5E5E5] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Agregar bloque
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Right Rail: Unified Zero-Token PE Expert Assistant + Optional Collapsed Gemini Drawer */}
        <aside
          className={`space-y-4 xl:col-span-4 xl:sticky xl:top-20 ${
            mobilePlannerPane === 'asistente' ? 'block' : 'hidden xl:block'
          }`}
        >
          {/* 1. ASISTENTE EXPERTO EF (MOTOR INTERNO · 0 TOKENS · INSTANTÁNEO) */}
          <section
            aria-label="Asistente Experto EF instantáneo"
            data-testid="local-pedagogical-engine"
            className="rounded-[28px] border border-[#E5E5E5] bg-white p-5 sm:p-6 shadow-[0_2px_14px_rgba(17,18,20,0.03)] space-y-4"
          >
            {/* Header + Detected Discipline + Coherence Score */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#0F0F0F] text-[#C7FF2E]">
                  <Cpu className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold text-[#0F0F0F] truncate">
                    Asistente Experto EF
                  </h2>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span
                      data-testid="detected-discipline-badge"
                      className="inline-flex items-center rounded-full bg-[#F2FFCC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#3B5200]"
                    >
                      {detectedDiscipline.label}
                    </span>
                    <span className="font-mono text-[10px] text-[#808080]">
                      Instantáneo
                    </span>
                  </div>
                </div>
              </div>

              <span
                data-testid="local-engine-score"
                className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-1 font-mono text-xs font-extrabold tabular-nums ${
                  localAnalysis.coherenceLevel === 'baja'
                    ? 'bg-[#FCEEEC] text-[#B84A47]'
                    : 'bg-[#F2FFCC] text-[#3B5200]'
                }`}
              >
                {localAnalysis.overallScore}%
              </span>
            </div>

            {/* Clean 1-line summary */}
            <p className="text-xs leading-relaxed text-[#525252]">
              {localAnalysis.pulseSummary}
            </p>

            {/* Compact context strip (Time + Group) */}
            <div
              data-testid="educational-context-summary"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5] px-3.5 py-2.5 text-[11px]"
            >
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0F0F0F] tabular-nums">
                <Clock className="h-3.5 w-3.5 text-[#808080]" aria-hidden="true" />
                {localAnalysis.detectedMinutes.inicio ?? '—'}+{localAnalysis.detectedMinutes.desarrollo ?? '—'}+{localAnalysis.detectedMinutes.cierre ?? '—'} / {localAnalysis.detectedMinutes.targetDuration}m
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#3B5200] tabular-nums">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {effectiveStudentCount
                  ? `${effectiveStudentCount} ${isCoachMode ? 'deport.' : 'est.'}`
                  : localAnalysis.groupContext.stageLabel}
              </span>
            </div>

            {/* 3 Simple 1-Click Primary Actions (100% Local · 0 Tokens · No Friction) */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                data-testid="local-expert-review-btn"
                onClick={() => handleLocalExpertAction('review')}
                className="inline-flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#0F0F0F] px-2.5 py-2 text-[11px] font-bold text-white hover:bg-[#2E2E2E] transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-[#C7FF2E]" aria-hidden="true" />
                <span>Revisar</span>
              </button>

              <button
                type="button"
                data-testid="local-expert-suggest-btn"
                onClick={() => handleLocalExpertAction('suggest')}
                className="inline-flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl border border-[#E5E5E5] bg-white px-2.5 py-2 text-[11px] font-bold text-[#0F0F0F] hover:bg-[#F4F4F4] transition-colors"
              >
                <Lightbulb className="h-4 w-4 text-[#0F0F0F]" aria-hidden="true" />
                <span>Ideas / DUA</span>
              </button>

              <button
                type="button"
                data-testid="local-expert-correct-btn"
                onClick={() => handleLocalExpertAction('correct')}
                className="inline-flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#C7FF2E] px-2.5 py-2 text-[11px] font-bold text-[#0F0F0F] hover:bg-[#B8F01D] transition-colors"
              >
                <Wand2 className="h-4 w-4 text-[#0F0F0F]" aria-hidden="true" />
                <span>Pulir</span>
              </button>
            </div>

            {/* Quick Utilities Row: Plan B Lluvia + Collapsible Checklist */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="local-rainy-day-btn"
                onClick={handleApplyRainyDay}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#F4F4F4] px-3 py-2 text-[11px] font-semibold text-[#0F0F0F] hover:bg-[#E5E5E5] transition-colors"
              >
                <CloudRain className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
                <span>Plan B lluvia</span>
              </button>

              <button
                type="button"
                data-testid="toggle-checklist-btn"
                onClick={() => setShowChecklist((v) => !v)}
                className={`inline-flex min-h-[40px] flex-1 items-center justify-between gap-1.5 rounded-2xl px-3 py-2 text-[11px] font-semibold transition-colors ${
                  showChecklist
                    ? 'bg-[#0F0F0F] text-white'
                    : 'bg-[#F4F4F4] text-[#0F0F0F] hover:bg-[#E5E5E5]'
                }`}
              >
                <span className="truncate">
                  Checklist ({localAnalysis.suggestions.length})
                </span>
                {showChecklist ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Collapsible Local Checklist & 1-Click Fixes */}
            {showChecklist && (
              <div className="space-y-3 border-t border-[#E5E5E5] pt-3">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLocalCategoryFilter('all')}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${
                      localCategoryFilter === 'all'
                        ? 'bg-[#0F0F0F] text-white'
                        : 'bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5]'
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
                            ? 'bg-[#0F0F0F] text-[#C7FF2E]'
                            : 'bg-[#F4F4F4] text-[#0F0F0F] hover:bg-[#E5E5E5]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            cat.status === 'ok'
                              ? 'bg-[#C7FF2E]'
                              : cat.status === 'atencion'
                              ? 'bg-[#808080]'
                              : 'bg-[#E5484D]'
                          }`}
                        />
                        {cat.label}
                        {count > 0 ? ` (${count})` : ''}
                      </button>
                    );
                  })}
                </div>

                {visibleLocalSuggestions.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-2xl bg-[#F2FFCC]/70 p-3 text-xs font-medium text-[#3B5200]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Sin pendientes en esta dimensión. Tu clase cumple los criterios clave.</span>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1" data-testid="local-suggestions-list">
                    {visibleLocalSuggestions.map((sug) => {
                      const previewOpen = expandedLocalPreviewId === sug.id;
                      return (
                        <div
                          key={sug.id}
                          className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                  sug.priority === 'alta'
                                    ? 'bg-[#FCEEEC] text-[#B84A47]'
                                    : sug.priority === 'media'
                                    ? 'bg-[#F2FFCC] text-[#3B5200]'
                                    : 'bg-[#F4F4F4] text-[#525252]'
                                }`}
                              >
                                {sug.priority}
                              </span>
                              <span className="truncate text-[11px] font-bold text-[#0F0F0F]">
                                {sug.fieldLabel}
                              </span>
                            </div>
                            <button
                              type="button"
                              data-testid={`apply-local-${sug.id}`}
                              onClick={() => handleApplyLocalSuggestion(sug)}
                              className="shrink-0 rounded-full bg-[#0F0F0F] px-2.5 py-1 text-[10px] font-bold text-[#C7FF2E] hover:bg-[#2E2E2E] transition-colors"
                            >
                              Aplicar
                            </button>
                          </div>
                          <p className="text-[11px] text-[#525252] leading-relaxed">{sug.recommendation}</p>
                          {sug.suggestedPatch && (
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedLocalPreviewId(previewOpen ? null : sug.id)
                                }
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3B5200] hover:underline"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                <span>{previewOpen ? 'Ocultar propuesta' : 'Ver texto sugerido'}</span>
                              </button>
                              {previewOpen && (
                                <div className="mt-2 rounded-xl border border-[#E5E5E5] bg-white p-2.5 text-[11px] leading-[1.65] text-[#2E2E2E] whitespace-pre-line">
                                  {sug.suggestedPatch}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Unified Result Tabs (Works for both Local Expert Engine & Optional Gemini) */}
            {(reviewResult || suggestionsResult || correctionResult) && (
              <div className="border-t border-[#E5E5E5] pt-4 space-y-3">
                {resultSourceLabel && (
                  <p className="font-mono text-[10px] font-semibold text-[#3B5200] bg-[#F2FFCC]/70 rounded-xl px-2.5 py-1.5">
                    {resultSourceLabel}
                  </p>
                )}

                <div className="flex items-center gap-1 rounded-2xl bg-[#F4F4F4] p-1">
                  {reviewResult && (
                    <button
                      type="button"
                      onClick={() => setActiveAIPanel('review')}
                      className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                        activeAIPanel === 'review' ? 'bg-[#0F0F0F] text-white' : 'text-[#525252]'
                      }`}
                    >
                      Revisión
                    </button>
                  )}
                  {suggestionsResult && (
                    <button
                      type="button"
                      onClick={() => setActiveAIPanel('suggest')}
                      className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                        activeAIPanel === 'suggest' ? 'bg-[#0F0F0F] text-white' : 'text-[#525252]'
                      }`}
                    >
                      Ideas / DUA
                    </button>
                  )}
                  {correctionResult && (
                    <button
                      type="button"
                      onClick={() => setActiveAIPanel('correct')}
                      className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                        activeAIPanel === 'correct' ? 'bg-[#0F0F0F] text-white' : 'text-[#525252]'
                      }`}
                    >
                      Pulido
                    </button>
                  )}
                </div>

                {/* Review Result */}
                {activeAIPanel === 'review' && reviewResult && (
                  <div className="space-y-3 text-xs">
                    <div
                      className={`flex items-center justify-between gap-2 rounded-2xl p-3 font-semibold ${
                        reviewResult.verdict === 'no_corresponde'
                          ? 'bg-[#FCEEEC] text-[#B84A47]'
                          : 'bg-[#F2FFCC] text-[#3B5200]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {reviewResult.verdict === 'cumple' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : reviewResult.verdict === 'no_corresponde' ? (
                          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>Dictamen: {reviewResult.verdictLabel}</span>
                      </span>
                      {isCollaborating && (
                        <button
                          type="button"
                          onClick={() =>
                            handleShareAiInsightToChat(
                              `Revisión (${reviewResult.verdictLabel}): ${reviewResult.summary}`,
                              'General'
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-bold text-[#0F0F0F] hover:bg-white"
                        >
                          <Share2 className="h-3 w-3" aria-hidden="true" />
                          Chat
                        </button>
                      )}
                    </div>

                    <p className="leading-[1.68] text-[#0F0F0F] whitespace-pre-line">
                      {reviewResult.summary}
                    </p>
                    <p className="leading-[1.68] text-[#525252] whitespace-pre-line">
                      <strong className="text-[#0F0F0F]">Alineación: </strong>
                      {reviewResult.curriculumAlignment}
                    </p>

                    {reviewResult.strengths.length > 0 && (
                      <div className="rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5] p-3.5 space-y-1.5">
                        <p className="font-semibold text-[#0F0F0F]">Fortalezas</p>
                        <ul className="list-disc space-y-1.5 pl-4 text-[#525252] leading-relaxed">
                          {reviewResult.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {reviewResult.gaps.length > 0 && (
                      <div className="rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5] p-3.5 space-y-1.5">
                        <p className="font-semibold text-[#0F0F0F]">Aspectos por mejorar</p>
                        <ul className="list-disc space-y-1.5 pl-4 text-[#525252] leading-relaxed">
                          {reviewResult.gaps.map((g, i) => (
                            <li key={i}>{g}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {reviewResult.missingElements.length > 0 && (
                      <div className="rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5] p-3.5 space-y-1.5">
                        <p className="font-semibold text-[#0F0F0F]">Elementos faltantes</p>
                        <ul className="list-disc space-y-1.5 pl-4 text-[#525252] leading-relaxed">
                          {reviewResult.missingElements.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <p className="text-[11px] text-[#808080]">
                      Referencia: {reviewResult.baseReference}
                    </p>
                  </div>
                )}

                {/* Suggestions Result */}
                {activeAIPanel === 'suggest' && suggestionsResult && (
                  <div className="space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <p className="leading-[1.68] text-[#0F0F0F] whitespace-pre-line">
                        {suggestionsResult.overview}
                      </p>
                      {isCollaborating && (
                        <button
                          type="button"
                          onClick={() =>
                            handleShareAiInsightToChat(
                              `Ideas pedagógicas:\n${suggestionsResult.overview}\n\n${suggestionsResult.suggestions
                                .slice(0, 3)
                                .map((s) => `• ${s.section}: ${s.recommendation}`)
                                .join('\n')}`,
                              'General'
                            )
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FAFAFA] px-2.5 py-1 text-[10px] font-bold text-[#0F0F0F] border border-[#E5E5E5] hover:bg-[#F4F4F4]"
                        >
                          <Share2 className="h-3 w-3" aria-hidden="true" />
                          Chat
                        </button>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      {suggestionsResult.suggestions.map((sug, i) => (
                        <div key={i} className="rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5] p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F0F0F]">{sug.section}</span>
                            <span
                              className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-semibold ${
                                sug.priority === 'alta'
                                  ? 'bg-[#FCEEEC] text-[#B84A47]'
                                  : sug.priority === 'media'
                                  ? 'bg-[#F2FFCC] text-[#3B5200]'
                                  : 'bg-[#F4F4F4] text-[#525252]'
                              }`}
                            >
                              {sug.priority}
                            </span>
                          </div>
                          <p className="text-[#808080] leading-relaxed whitespace-pre-line">
                            {sug.issue}
                          </p>
                          <p className="text-[#0F0F0F] leading-[1.68] whitespace-pre-line">
                            {sug.recommendation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Natural Correction Preview */}
                {activeAIPanel === 'correct' && correctionResult && (
                  <div className="space-y-3 text-xs">
                    <p className="leading-[1.68] text-[#0F0F0F] whitespace-pre-line">
                      {correctionResult.rationale}
                    </p>
                    <p className="rounded-2xl bg-[#FAFAFA] border border-[#E5E5E5] p-3 text-[#525252] leading-relaxed whitespace-pre-line">
                      <strong className="text-[#0F0F0F]">Tu estilo: </strong>
                      {correctionResult.tonePreservationNotes}
                    </p>

                    <button
                      type="button"
                      onClick={applyAllCorrections}
                      className="min-h-[44px] w-full rounded-full bg-[#0F0F0F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2E2E2E] transition-colors"
                    >
                      Aplicar corrección completa al borrador
                    </button>

                    <div className="space-y-2.5">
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
                          <div key={key} className="rounded-2xl bg-[#FAFAFA] p-3.5 space-y-2 border border-[#E5E5E5]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0F0F0F]">{label}</span>
                              <button
                                type="button"
                                onClick={() => applySingleFieldCorrection(key, proposed)}
                                className="rounded-full bg-[#0F0F0F] px-2.5 py-1 text-[11px] font-semibold text-[#C7FF2E] hover:bg-[#2E2E2E]"
                              >
                                Aplicar
                              </button>
                            </div>
                            <div className="max-h-52 overflow-y-auto rounded-xl bg-white p-3 text-[11px] leading-[1.7] text-[#2E2E2E] whitespace-pre-line border border-[#E5E5E5]">
                              {proposed}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. CAJÓN OPCIONAL Y COLAPSADO: GEMINI IA EN LA NUBE (SOLO SI EL PROFE LO PIDE) */}
          <section
            aria-label="Segunda opinión opcional con Gemini IA"
            data-testid="gemini-optional-drawer"
            className="rounded-[24px] border border-[#E5E5E5] bg-[#FAFAFA] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setShowGeminiDrawer((v) => !v)}
              className="flex min-h-[48px] w-full items-center justify-between gap-2 px-5 py-3.5 text-left hover:bg-[#F4F4F4] transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 shrink-0 text-[#2E2E2E]" aria-hidden="true" />
                <span className="truncate font-display text-xs font-semibold text-[#0F0F0F]">
                  Profundizar con Gemini IA (opcional)
                </span>
              </span>
              {showGeminiDrawer ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-[#808080]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-[#808080]" aria-hidden="true" />
              )}
            </button>

            {showGeminiDrawer && (
              <div className="border-t border-[#E5E5E5] px-5 pb-5 pt-4 space-y-3.5">
                {!caps.canUseBasicGemini ? (
                  <div data-testid="gemini-locked-card" className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0F0F0F]">
                      <Lock className="h-3.5 w-3.5 text-[#525252]" aria-hidden="true" />
                      <span>Segunda opinión en la nube (Plus / Pro)</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#525252]">
                      Tu <strong>Asistente Experto EF</strong> local es 100% ilimitado y gratuito. Si necesitas reescritura creativa avanzada en la nube, activa Plus o Pro.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenPricing}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-white hover:bg-[#2E2E2E] transition-colors"
                    >
                      Ver planes mensuales →
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="text-[11px] leading-relaxed text-[#525252]">
                      Úsalo solo cuando quieras una segunda opinión generativa externa. El motor de arriba ya cubre la mayoría de revisiones sin gastar cuota.
                    </p>

                    {aiTokenUsage && (
                      <div
                        data-testid="user-ai-token-ledger"
                        className="rounded-2xl bg-white p-3 space-y-1.5 border border-[#E5E5E5]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#0F0F0F]">
                            Cuota nube ({aiTokenUsage.monthKey})
                          </span>
                          <span className="font-mono font-bold text-[#3B5200] tabular-nums">
                            {aiTokenUsage.isUnlimited
                              ? 'Ilimitado'
                              : `${formatTokenCount(aiTokenUsage.tokensRemaining)} disp.`}
                          </span>
                        </div>
                        {!aiTokenUsage.isUnlimited && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E5E5]">
                            <div
                              className={`h-full rounded-full transition-all ${
                                aiTokenUsage.usagePct >= 90
                                  ? 'bg-[#B84A47]'
                                  : aiTokenUsage.usagePct >= 70
                                  ? 'bg-[#2E2E2E]'
                                  : 'bg-[#3B5200]'
                              }`}
                              style={{ width: `${Math.min(100, aiTokenUsage.usagePct)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl bg-white p-3 text-[11px] text-[#525252] border border-[#E5E5E5]">
                      <input
                        type="checkbox"
                        checked={geminiAuthorized}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setGeminiAuthorized(checked);
                          if (checked) setGeminiError('');
                        }}
                        className="mt-0.5 h-4 w-4 rounded accent-[#0F0F0F]"
                      />
                      <span>
                        <strong className="font-semibold text-[#0F0F0F]">Autorizo consulta en la nube</strong> para esta planificación.
                      </span>
                    </label>

                    <div className="grid grid-cols-1 gap-2">
                      <button
                        type="button"
                        disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                        onClick={() => void handleGeminiAction('review')}
                        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-2xl bg-[#0F0F0F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2E] disabled:cursor-not-allowed disabled:bg-[#E5E5E5] disabled:text-[#808080] transition-colors"
                      >
                        {geminiLoading === 'review' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {isCoachMode ? 'Revisión Gemini (carga)' : 'Revisión Gemini (MINEDUC)'}
                      </button>

                      <button
                        type="button"
                        disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                        onClick={() => void handleGeminiAction('suggest')}
                        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4] disabled:cursor-not-allowed disabled:opacity-50 transition-colors"
                      >
                        {geminiLoading === 'suggest' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Ideas creativas Gemini
                      </button>

                      <button
                        type="button"
                        disabled={!geminiAuthorized || geminiLoading !== null || (aiTokenUsage ? !aiTokenUsage.canRunAi : false)}
                        onClick={() => void handleGeminiAction('correct')}
                        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-2xl bg-[#C7FF2E] px-3.5 py-2 text-xs font-semibold text-[#0F0F0F] hover:bg-[#B8F01D] disabled:cursor-not-allowed disabled:bg-[#E5E5E5] disabled:text-[#808080] transition-colors"
                      >
                        {geminiLoading === 'correct' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        Reescritura natural Gemini
                      </button>
                    </div>

                    {geminiError && (
                      <div role="alert" className="rounded-2xl bg-[#FCEEEC] p-3 text-xs font-medium text-[#B84A47]">
                        {geminiError}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* Modo Estudiante Step-by-Step Pedagogical Guide */}
          {roleMode === 'estudiante' && (
            <section
              aria-label="Guía paso a paso Modo Estudiante"
              data-testid="student-mode-guide"
              className="rounded-[28px] bg-[#F2FFCC] p-5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#0F0F0F]">
                  Guía · Modo Estudiante
                </h2>
                <span className="rounded-lg bg-[#0F0F0F] px-2.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
                  {checklist.completedCount}/{checklist.totalCount}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#525252]">
                Sigue los pasos recomendados por los Planes de Estudio MINEDUC para estructurar una clase coherente.
              </p>

              {/* Deterministic Completeness Checklist */}
              <ul className="mt-4 space-y-2 rounded-2xl bg-white/85 p-3.5">
                {checklist.items.map((item) => (
                  <li key={item.id} className="flex items-start gap-2 text-xs">
                    <CheckCircle2
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        item.completed ? 'text-[#3B5200]' : 'text-[#CCCCCC]'
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <span className={item.completed ? 'font-semibold text-[#0F0F0F]' : 'text-[#525252]'}>
                        {item.label}
                      </span>
                      {!item.completed && (
                        <p className="text-[11px] text-[#808080]">{item.hint}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Step-by-step didactic tips */}
              <div className="mt-4 space-y-2.5">
                {STUDENT_MODE_GUIDE.map((step) => (
                  <div key={step.step} className="rounded-2xl bg-white/75 p-3">
                    <p className="text-xs font-semibold text-[#0F0F0F]">{step.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#525252]">{step.tip}</p>
                    <p className="mt-1 text-[11px] italic text-[#0F0F0F]/80">{step.example}</p>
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
            <h3 id="save-tpl-title" className="font-display text-base font-semibold text-[#0F0F0F]">
              Guardar estructura como plantilla reutilizable
            </h3>
            <p className="mt-1 text-xs text-[#808080]">
              Guardará el contexto, duración ({draft.durationMinutes} min) y tus {draft.customFields.length} bloques personalizados.
            </p>
            <div className="mt-4">
              <label htmlFor="tpl-name-input" className="block text-xs font-medium text-[#808080]">
                Nombre de la plantilla
              </label>
              <input
                id="tpl-name-input"
                type="text"
                required
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                placeholder="Ej. Mi plantilla Colegio Los Andes 90 min"
                className="mt-1 w-full rounded-2xl bg-[#F4F4F4] px-3.5 py-2.5 text-sm text-[#0F0F0F]"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="rounded-full px-4 py-2 text-xs font-medium text-[#808080] hover:bg-[#F4F4F4]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#0F0F0F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2E]"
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
            commitDraftChange(
              (prev) => {
                if (prev.context === 'academia') {
                  const spec = ensureTrainingSpecFromPlan(prev);
                  const targetBlockIdx =
                    block === 'inicio'
                      ? spec.blocks.findIndex((b) => b.format === 'ramp')
                      : block === 'cierre'
                      ? spec.blocks.findIndex((b) => b.format === 'regenerativo')
                      : spec.blocks.findIndex((b) => b.format !== 'ramp' && b.format !== 'regenerativo');
                  const resolvedIdx = targetBlockIdx >= 0 ? targetBlockIdx : 0;
                  const newEx = {
                    id: `ex-bank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    name: item.title,
                    sets: 1,
                    repsOrTime: `${item.durationMin} min`,
                    loadOrIntensity: block === 'inicio' ? 'RPE 4' : block === 'cierre' ? 'RPE 2' : 'RPE 7',
                    rest: '60s',
                    cues: item.description,
                  };
                  const nextBlocks = spec.blocks.map((b, idx) =>
                    idx === resolvedIdx ? { ...b, exercises: [...b.exercises, newEx] } : b
                  );
                  const nextSpec = {
                    ...spec,
                    blocks: nextBlocks,
                    injuryPreventionNotes: spec.injuryPreventionNotes.includes(item.duaTip)
                      ? spec.injuryPreventionNotes
                      : spec.injuryPreventionNotes.trim()
                      ? `${spec.injuryPreventionNotes.trim()}\n• ${item.title}: ${item.duaTip}`
                      : `• ${item.title}: ${item.duaTip}`,
                  };
                  return syncPlanWithTrainingSpec(prev, nextSpec);
                }

                return {
                  ...prev,
                  [block]: prev[block].trim() ? `${prev[block].trim()}\n\n${snippet}` : snippet,
                  adaptacionesDUA: prev.adaptacionesDUA.includes(item.duaTip)
                    ? prev.adaptacionesDUA
                    : prev.adaptacionesDUA.trim()
                    ? `${prev.adaptacionesDUA.trim()}\n\n• ${item.title}: ${item.duaTip}`
                    : `• ${item.title}: ${item.duaTip}`,
                };
              },
              `Banco de juegos · ${block}`,
              [block, 'adaptacionesDUA', 'trainingSpec']
            );
            setShowExerciseBank(false);
            setSaveMessage(`Actividad "${item.title}" añadida a ${block.toUpperCase()}`);
            onNotify?.('success', `"${item.title}" insertada en ${block}.`);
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
            commitDraftChange(
              (prev) => ({
                ...prev,
                instrumentoEvaluacion: 'Rúbrica analítica de proceso',
                evaluacion: prev.evaluacion.trim()
                  ? `${prev.evaluacion.trim()}\n\n${rubricText}`
                  : rubricText,
              }),
              'Rúbrica',
              ['instrumentoEvaluacion', 'evaluacion']
            );
            trackProductEvent('rubric_generated', { instrument: instrumentName });
            setSaveMessage(`Rúbrica insertada (${instrumentName})`);
            onNotify?.('success', `Rúbrica insertada en Evaluación (${instrumentName}).`);
            window.setTimeout(() => setSaveMessage(''), 2800);
          }}
          onClose={() => setShowRubricModal(false)}
        />
      )}

      {/* Collapsible Floating Team Chat & Version History Drawer (active whenever collaborating) */}
      {activeCollabRoom && collaboration && (
        <CollabFloatingChatDrawer
          room={activeCollabRoom}
          profile={collaboration.profile}
          friends={collaboration.friends}
          roomPresence={collaboration.roomPresence}
          realtimeStatus={collaboration.realtimeStatus}
          roomVersions={collaboration.roomVersions}
          roomVersionsLoading={collaboration.roomVersionsLoading}
          isOpen={floatingChatOpen}
          onOpenChange={setFloatingChatOpen}
          onJumpToSection={handleJumpToSection}
          onSendMessage={collaboration.onSendMessage}
          onTogglePinMessage={collaboration.onTogglePinMessage}
          onToggleReactMessage={collaboration.onToggleReactMessage}
          onDeleteMessage={collaboration.onDeleteMessage}
          onSyncRoom={collaboration.onSyncRoom}
          onTypingChange={collaboration.onTypingChange}
          onSaveVersionCheckpoint={collaboration.onSaveVersionCheckpoint}
          onRestoreVersion={collaboration.onRestoreVersion}
        />
      )}
    </div>
  );
};
