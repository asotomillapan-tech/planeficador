import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrandLogo } from './components/BrandLogo';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  CalendarRange,
  CloudOff,
  Compass,
  Crown,
  Dumbbell,
  FilePenLine,
  FilePlus2,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  User,
  Users,
} from 'lucide-react';
import {
  AnnualUnit,
  AppState,
  AppTab,
  AuthUser,
  CalendarEvent,
  CollabPlanVersion,
  CollabPresenceMember,
  CollabReactionEmoji,
  CollabRoom,
  CollabSectionComment,
  CollabSectionKey,
  Course,
  CurriculumOA,
  FeedComment,
  InstitutionalBranding,
  LessonPlan,
  NotificationsSnapshot,
  PlanCollection,
  PlanTemplate,
  RealtimeConnectionState,
  RealtimePushEvent,
  TeacherProfile,
  ToastItem,
  UserRoleMode,
} from './types';
import {
  clearLocalWorkspaceState,
  getTodayISO,
  loadAppState,
  saveAppState,
} from './utils/storage';
import {
  WorkspaceThemeMode,
  applyThemeModeToDocument,
  loadThemeMode,
  saveThemeMode,
} from './utils/themeMode';
import { createInitialSeedState } from './data/seedData';
import { getUpcomingExamReminders } from './utils/curriculumLogic';
import {
  canAccessTab,
  getPlanCapabilities,
  getTierBadgeLabel,
  resolveEffectiveRoleMode,
} from './utils/subscriptionLogic';
import { computeClientBillingAlerts } from './utils/billingAlertsLogic';
import { deriveProfileWorkspaceAdaptation } from './utils/profileAdaptation';
import {
  APP_ROUTES,
  CATALOG_ROUTE,
  CHANGE_PASSWORD_ROUTE,
  DOCK_SECTION_STYLES,
  LOGIN_ROUTE,
  PRIVACY_ROUTE,
  REGISTER_ROUTE,
  TERMS_ROUTE,
  hasSeenOnboarding,
  isAppRoute,
  isAutostartSearch,
  markOnboardingSeen,
  pathToTab,
  shouldAutoOpenOnboarding,
  tabToPath,
} from './utils/routingAndOnboarding';
import {
  appendCollabMessage,
  applyFollowToggleToIds,
  clonePlanFromFeed,
  getDisplayFirstName,
  mergeCollabMessagesIdempotent,
  toggleMessageReaction,
} from './utils/socialLogic';
import {
  applyRemoteCollabPlanPatch,
  mergeRealtimeCollabMessage,
  mergeRealtimeFeedComment,
  mergeRealtimeFeedPost,
  mergeRemoteCollabPlanSnapshot,
} from './utils/realtimeCollabLogic';
import {
  OfflineMutation,
  dequeueOfflineMutation,
  enqueueOfflineMutation,
  loadOfflineQueue,
  saveOfflineQueue,
} from './utils/offlineSyncQueue';
import {
  EMPTY_NOTIFICATIONS_SNAPSHOT,
  markAllRecentRead,
  mergeCollabInvitation,
  mergeIncomingFriendRequest,
  mergeRecentNotification,
  removeCollabInvitation,
  removePendingFriendRequest,
} from './utils/notificationLogic';
import {
  QuickAccessItemPref,
  loadQuickAccessPrefs,
  saveQuickAccessPrefs,
} from './utils/quickAccessLogic';
import {
  RealtimeConnectionHandle,
  connectRealtimeNotifications,
  fetchNotificationsSnapshot,
  markNotificationsAsRead,
  respondToCollabInvitation,
  sendCollabInvitation,
} from './services/notificationsClient';
import {
  deleteMyAccount,
  fetchCurrentSession,
  logoutSession,
  updateMyProfile,
  updateUserPreferences,
} from './services/authClient';
import {
  deletePlanFromTurso,
  fetchPlansFromTurso,
  savePlanToTurso,
} from './services/plansClient';
import {
  addTursoFeedComment,
  createCommunityPost,
  deleteTursoFeedPost,
  fetchCommunityFeed,
  fetchMyFollows,
  fetchMyFriends,
  followUser,
  publishPlanToTursoFeed,
  removeOrCancelFriend,
  repostTursoFeedPost,
  respondToFriendRequest,
  sendFriendRequest,
  toggleTursoFeedLike,
  unfollowUser,
} from './services/socialClient';
import {
  cloneCollectionPlansFromCloud,
  createCollabRoomInCloud,
  createCollabSectionCommentInCloud,
  createCollabVersionInCloud,
  createCollectionInCloud,
  deleteAnnualUnitFromCloud,
  deleteCollabMessageFromCloud,
  deleteCollabRoomFromCloud,
  deleteCollabSectionCommentFromCloud,
  deleteCollectionFromCloud,
  deleteCourseFromCloud,
  deleteEventFromCloud,
  fetchAnnualUnitsFromCloud,
  fetchCollabRoomByIdFromCloud,
  fetchCollabRoomLiveFromCloud,
  fetchCollabRoomsFromCloud,
  fetchCollabSectionCommentsFromCloud,
  fetchCollabVersionsFromCloud,
  fetchCollectionsFromCloud,
  fetchCoursesFromCloud,
  fetchEventsFromCloud,
  fetchWorkspaceBootstrap,
  reportClientError,
  restoreCollabVersionInCloud,
  saveAnnualUnitToCloud,
  saveCourseToCloud,
  saveEventToCloud,
  sendCollabMessageToCloud,
  sendCollabRoomPresenceToCloud,
  togglePinCollabMessageInCloud,
  toggleReactCollabMessageInCloud,
  toggleResolveCollabSectionCommentInCloud,
  trackProductEvent,
  updateCollabRoomInCloud,
  updateCollectionInCloud,
} from './services/workspaceCloudClient';
import {
  removeSectionComment,
  upsertSectionComment,
} from './utils/collabEnhancementsLogic';
import type { EnterAppOptions } from './components/LandingPage';
import { UpgradeGate } from './components/UpgradeGate';
import { ToastContainer } from './components/ToastContainer';
import { NotificationsBell } from './components/NotificationsBell';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { UserAvatar } from './components/UserAvatar';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  hasSeenFeatureGuide,
  markFeatureGuideSeen,
  resetAllFeatureGuides,
  shouldAutoOpenFeatureGuide,
} from './utils/featureGuides';

const HomeView = lazy(() =>
  import('./components/HomeView').then((m) => ({ default: m.HomeView }))
);
const PlannerView = lazy(() =>
  import('./components/PlannerView').then((m) => ({ default: m.PlannerView }))
);
const PlansLibraryView = lazy(() =>
  import('./components/PlansLibraryView').then((m) => ({ default: m.PlansLibraryView }))
);
const AnnualPlanView = lazy(() =>
  import('./components/AnnualPlanView').then((m) => ({ default: m.AnnualPlanView }))
);
const CurriculumSearchView = lazy(() =>
  import('./components/CurriculumSearchView').then((m) => ({ default: m.CurriculumSearchView }))
);
const CoursesView = lazy(() =>
  import('./components/CoursesView').then((m) => ({ default: m.CoursesView }))
);
const CalendarView = lazy(() =>
  import('./components/CalendarView').then((m) => ({ default: m.CalendarView }))
);
const FeedView = lazy(() =>
  import('./components/FeedView').then((m) => ({ default: m.FeedView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const PublicProfilePage = lazy(() =>
  import('./components/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage }))
);
const PublicCatalogPage = lazy(() =>
  import('./components/PublicCatalogPage').then((m) => ({ default: m.PublicCatalogPage }))
);
const PublicProgressPortalPage = lazy(() =>
  import('./components/PublicProgressPortalPage').then((m) => ({
    default: m.PublicProgressPortalPage,
  }))
);
const CollaborativeView = lazy(() =>
  import('./components/CollaborativeView').then((m) => ({ default: m.CollaborativeView }))
);
const PlansView = lazy(() =>
  import('./components/PlansView').then((m) => ({ default: m.PlansView }))
);
const AdminUsersView = lazy(() =>
  import('./components/AdminUsersView').then((m) => ({ default: m.AdminUsersView }))
);
const AuthPage = lazy(() =>
  import('./components/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const CompleteProfileWizard = lazy(() =>
  import('./components/CompleteProfileWizard').then((m) => ({ default: m.CompleteProfileWizard }))
);
const LandingPage = lazy(() =>
  import('./components/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('./components/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsOfServicePage = lazy(() =>
  import('./components/TermsOfServicePage').then((m) => ({ default: m.TermsOfServicePage }))
);
const OnboardingModal = lazy(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal }))
);
const FeatureGuideModal = lazy(() =>
  import('./components/FeatureGuideModal').then((m) => ({ default: m.FeatureGuideModal }))
);
const TutorialsHubModal = lazy(() =>
  import('./components/TutorialsHubModal').then((m) => ({ default: m.TutorialsHubModal }))
);
const LiveCourtModeModal = lazy(() =>
  import('./components/LiveCourtModeModal').then((m) => ({ default: m.LiveCourtModeModal }))
);
const FeedbackModal = lazy(() =>
  import('./components/FeedbackModal').then((m) => ({ default: m.FeedbackModal }))
);
const QuickAccessEditorModal = lazy(() =>
  import('./components/QuickAccessEditorModal').then((m) => ({
    default: m.QuickAccessEditorModal,
  }))
);
const MobileMoreSheet = lazy(() =>
  import('./components/MobileMoreSheet').then((m) => ({
    default: m.MobileMoreSheet,
  }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-[260px] flex items-center justify-center py-12">
    <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#525252] shadow-xs">
      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0F0F0F]" aria-hidden="true" />
      <span>Cargando vista...</span>
    </div>
  </div>
);

const TAB_TITLES: Record<AppTab, string> = {
  home: 'Resumen',
  feed: 'Feed',
  calendar: 'Calendario',
  planner: 'Planificador',
  annual: 'Plan Anual',
  collaborate: 'Colaborar',
  plans: 'Planificaciones',
  curriculum: 'Bases y OA',
  courses: 'Mis Cursos',
  profile: 'Mi Perfil',
  pricing: 'Planes',
  admin: 'Administración',
};

const SPANISH_MONTHS_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

const ROUTE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function formatShortSpanishDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return `${SPANISH_MONTHS_SHORT[monthIdx] ?? ''} ${day}`;
}

function createBlankPlan(
  template?: PlanTemplate,
  defaultCourse?: Course,
  useCalendarDates = true
): LessonPlan {
  const today = getTodayISO();
  return {
    id: `plan-${Date.now()}`,
    title: '',
    context: template?.context ?? defaultCourse?.context ?? 'escolar',
    templateId: template?.id ?? 'tpl-escolar-mineduc',
    courseId: defaultCourse?.id ?? '',
    level:
      defaultCourse?.level ??
      (template?.context === 'academia' ? 'Academia / Entrenamiento Deportivo' : '5° Básico'),
    subject:
      template?.context === 'academia' ? 'Entrenamiento Deportivo' : 'Educación Física y Salud',
    unidad: '',
    oaCodes: [],
    oaText: '',
    date: useCalendarDates ? today : '',
    durationMinutes: template?.defaultDuration ?? 90,
    objetivoClase: '',
    aptitudesHabilidades: '',
    actitudes: '',
    inicio: '',
    desarrollo: '',
    cierre: '',
    evaluacion: '',
    instrumentoEvaluacion: 'Lista de cotejo formativa',
    recursos: '',
    adaptacionesDUA: '',
    customFields: (template?.customFieldLabels ?? []).map((label, idx) => ({
      id: `cf-${Date.now()}-${idx}`,
      label,
      value: '',
    })),
    status: 'borrador',
    createdAt: today,
    updatedAt: today,
  };
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [sessionChecking, setSessionChecking] = useState(true);
  const [pendingTargetPath, setPendingTargetPath] = useState<string>(APP_ROUTES.home);
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activePlan, setActivePlan] = useState<LessonPlan>(
    () => state.plans[0] ?? createBlankPlan(state.templates[0], state.courses[0], state.useCalendarDates)
  );
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    () => state.courses[0]?.id ?? ''
  );
  const [activeCollabRoomId, setActiveCollabRoomId] = useState<string>(
    () => state.collabRooms[0]?.id ?? ''
  );
  const [plannerCollabRoomId, setPlannerCollabRoomId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [themeMode, setThemeMode] = useState<WorkspaceThemeMode>(() => loadThemeMode());
  const toggleThemeMode = useCallback(() => {
    setThemeMode((prev) => {
      const next: WorkspaceThemeMode = prev === 'dark' ? 'light' : 'dark';
      saveThemeMode(next);
      return next;
    });
  }, []);

  useEffect(() => {
    applyThemeModeToDocument(themeMode);
  }, [themeMode]);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineMutation[]>(() => loadOfflineQueue());
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [coursesInitialTab, setCoursesInitialTab] = useState<
    'students' | 'coach_hub' | 'fitness' | 'indicators' | 'schedule' | 'exams' | undefined
  >(undefined);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showAlertsMenu, setShowAlertsMenu] = useState(false);
  const [notifications, setNotifications] = useState<NotificationsSnapshot>(
    EMPTY_NOTIFICATIONS_SNAPSHOT
  );
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionState>('connecting');
  const [roomPresenceByRoom, setRoomPresenceByRoom] = useState<
    Record<string, CollabPresenceMember[]>
  >({});
  const [roomVersionsByRoom, setRoomVersionsByRoom] = useState<
    Record<string, CollabPlanVersion[]>
  >({});
  const [roomVersionsLoading, setRoomVersionsLoading] = useState(false);
  const [roomCommentsByRoom, setRoomCommentsByRoom] = useState<
    Record<string, CollabSectionComment[]>
  >({});
  const [collabFocusSectionSignal, setCollabFocusSectionSignal] = useState<string | null>(null);
  const [collections, setCollections] = useState<PlanCollection[]>([]);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [courtModePlan, setCourtModePlan] = useState<LessonPlan | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingDismissedThisSession, setOnboardingDismissedThisSession] = useState(false);
  const [showTutorialsHub, setShowTutorialsHub] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showQuickAccessEditor, setShowQuickAccessEditor] = useState(false);
  const [showMobileMoreSheet, setShowMobileMoreSheet] = useState(false);
  const [quickAccessPrefs, setQuickAccessPrefs] = useState<QuickAccessItemPref[]>(() =>
    loadQuickAccessPrefs(null, state.subscriptionTier, state.roleMode)
  );
  const [activeFeatureGuide, setActiveFeatureGuide] = useState<{
    tab: AppTab;
    isFirstVisit: boolean;
    fromHub?: boolean;
  } | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const alertsMenuRef = useRef<HTMLDivElement | null>(null);
  const realtimeConnRef = useRef<RealtimeConnectionHandle | null>(null);
  const collabDebounceRef = useRef<Record<string, number>>({});
  const pendingCollabPatchRef = useRef<
    Record<string, { fields: Partial<LessonPlan>; sectionChanged: string }>
  >({});
  const inFlightCollabFieldsRef = useRef<Record<string, Set<string>>>({});
  const locallyFocusedFieldRef = useRef<{ roomId: string; field: string | null }>({
    roomId: '',
    field: null,
  });
  const roomLiveCursorRef = useRef<Record<string, string>>({});
  const activePresenceRoomRef = useRef<string | null>(null);
  const presenceHeartbeatTimerRef = useRef<number | null>(null);
  const realtimeStatusRef = useRef<RealtimeConnectionState>(realtimeStatus);
  realtimeStatusRef.current = realtimeStatus;
  const latestStateRef = useRef<AppState>(state);
  latestStateRef.current = state;

  useEffect(() => {
    setQuickAccessPrefs(
      loadQuickAccessPrefs(authUser?.id ?? null, state.subscriptionTier, state.roleMode)
    );
  }, [authUser?.id, state.subscriptionTier, state.roleMode]);

  const handleSaveQuickAccessPrefs = useCallback(
    (nextItems: QuickAccessItemPref[]) => {
      setQuickAccessPrefs(nextItems);
      saveQuickAccessPrefs(authUser?.id ?? null, nextItems);
      pushToast('success', 'Accesos rápidos actualizados.');
    },
    [authUser?.id]
  );
  const offlineQueueRef = useRef<OfflineMutation[]>(offlineQueue);
  offlineQueueRef.current = offlineQueue;

  const inAppShell = isAppRoute(location.pathname);
  const activeTab: AppTab = pathToTab(location.pathname);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const queueOfflineMutation = useCallback((mutation: OfflineMutation) => {
    setOfflineQueue((prev) => {
      const next = enqueueOfflineMutation(prev, mutation);
      saveOfflineQueue(next);
      return next;
    });
  }, []);

  const replayOfflineQueue = useCallback(async () => {
    const pending = offlineQueueRef.current;
    if (pending.length === 0 || (typeof navigator !== 'undefined' && !navigator.onLine)) return;
    setSyncingQueue(true);
    let current = [...pending];
    let syncedCount = 0;

    for (const item of pending) {
      try {
        switch (item.kind) {
          case 'save_plan':
            await savePlanToTurso(item.payload);
            break;
          case 'delete_plan':
            await deletePlanFromTurso(item.entityId);
            break;
          case 'save_course':
            await saveCourseToCloud(item.payload);
            break;
          case 'delete_course':
            await deleteCourseFromCloud(item.entityId);
            break;
          case 'save_event':
            await saveEventToCloud(item.payload);
            break;
          case 'delete_event':
            await deleteEventFromCloud(item.entityId);
            break;
          case 'save_unit':
            await saveAnnualUnitToCloud(item.payload);
            break;
          case 'delete_unit':
            await deleteAnnualUnitFromCloud(item.entityId);
            break;
          case 'save_collab_plan':
            await updateCollabRoomInCloud(item.entityId, {
              title: item.payload.title,
              changedFields: item.payload.changedFields,
              sectionChanged: item.payload.sectionChanged,
            });
            break;
        }
        current = dequeueOfflineMutation(current, item.id);
        syncedCount += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        const status = typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : 0;
        const isPermanentClientError =
          (status >= 400 && status < 500 && status !== 408 && status !== 429) ||
          /\b(400|403|404|409|422)\b/.test(msg);
        if (isPermanentClientError) {
          current = dequeueOfflineMutation(current, item.id);
          continue;
        }
        // Stop replaying if network drops again or server has transient 5xx error
        break;
      }
    }

    setOfflineQueue(current);
    saveOfflineQueue(current);
    setSyncingQueue(false);
    if (syncedCount > 0) {
      pushToast(
        'success',
        `${syncedCount} ${syncedCount === 1 ? 'cambio sincronizado' : 'cambios sincronizados'} en la nube.`
      );
    }
  }, [pushToast]);

  // Debounced & idle-scheduled localStorage persistence to prevent main-thread typing stutter
  useEffect(() => {
    let idleId: number | null = null;
    const timer = window.setTimeout(() => {
      const win = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(() => saveAppState(latestStateRef.current), {
          timeout: 1200,
        });
      } else {
        saveAppState(latestStateRef.current);
      }
    }, 450);

    return () => {
      window.clearTimeout(timer);
      const win = window as unknown as { cancelIdleCallback?: (id: number) => void };
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }, [state]);

  // Flush state cleanly before page unload / backgrounding
  useEffect(() => {
    const flushState = () => saveAppState(latestStateRef.current);
    window.addEventListener('pagehide', flushState);
    return () => window.removeEventListener('pagehide', flushState);
  }, []);

  useEffect(() => {
    if (!authUser && inAppShell) {
      const fullTarget = `${location.pathname}${location.search}`;
      setPendingTargetPath(fullTarget || APP_ROUTES.home);
    }
  }, [authUser, inAppShell, location.pathname, location.search]);

  useEffect(() => {
    if (!inAppShell || !authUser || authUser.mustChangePassword) return;
    const params = new URLSearchParams(location.search);
    const forcedTour = params.get('tour') === '1';

    if (forcedTour) {
      setShowOnboarding(true);
      navigate(location.pathname, { replace: true });
      return;
    }

    if (isAutostartSearch(location.search)) {
      setOnboardingDismissedThisSession(true);
      return;
    }

    if (onboardingDismissedThisSession) return;
    const seen = hasSeenOnboarding();
    if (shouldAutoOpenOnboarding(seen, location.search)) {
      setShowOnboarding(true);
    }
  }, [authUser, inAppShell, location.pathname, location.search, navigate, onboardingDismissedThisSession]);

  useEffect(() => {
    if (!inAppShell || !authUser || authUser.mustChangePassword) {
      setActiveFeatureGuide(null);
      return;
    }

    const willMainOnboardingOpen =
      showOnboarding ||
      (!onboardingDismissedThisSession &&
        shouldAutoOpenOnboarding(hasSeenOnboarding(), location.search));

    const isAdminAllowed = activeTab !== 'admin' || authUser.systemRole === 'admin';
    const isTabAccessible = isAdminAllowed && canAccessTab(state.subscriptionTier, activeTab);
    const alreadySeen = hasSeenFeatureGuide(activeTab, authUser.id);

    if (
      !showTutorialsHub &&
      shouldAutoOpenFeatureGuide({
        tab: activeTab,
        alreadySeen,
        isMainOnboardingOpen: willMainOnboardingOpen,
        isTabAccessible,
        search: location.search,
      })
    ) {
      setActiveFeatureGuide({ tab: activeTab, isFirstVisit: true });
    } else {
      setActiveFeatureGuide((prev) =>
        prev && !prev.fromHub && prev.tab !== activeTab ? null : prev
      );
    }
  }, [
    activeTab,
    authUser,
    inAppShell,
    location.search,
    onboardingDismissedThisSession,
    showOnboarding,
    showTutorialsHub,
    state.subscriptionTier,
  ]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setShowProfileMenu(false);
    setShowAlertsMenu(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
      if (alertsMenuRef.current && !alertsMenuRef.current.contains(e.target as Node)) {
        setShowAlertsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navigateToTab = useCallback(
    (tab: AppTab) => {
      navigate(tabToPath(tab));
    },
    [navigate]
  );

  const applyAuthUserToState = useCallback((user: AuthUser) => {
    setAuthUser(user);
    setState((prev) => ({
      ...prev,
      subscriptionTier: user.subscriptionTier,
      roleMode: resolveEffectiveRoleMode(user.roleMode, user.subscriptionTier),
      profile: {
        ...prev.profile,
        id: user.id,
        name: user.name,
        handle: user.handle,
        roleTitle: user.roleTitle,
        institution: user.institution,
        institutionSubtitle: user.institutionSubtitle || '',
        city: user.city,
        specialty: user.specialty,
        bio: user.bio,
        avatarInitials: user.avatarInitials,
        avatarColor: user.avatarColor,
        avatarUrl: user.avatarUrl || null,
        institutionLogoUrl: user.institutionLogoUrl || null,
        institutionAccentColor: user.institutionAccentColor || '#0F0F0F',
        referralCode: user.referralCode || undefined,
      },
    }));
  }, []);

  const hydrateTursoWorkspace = useCallback(async () => {
    try {
      const bootstrap = await fetchWorkspaceBootstrap().catch(() => null);
      if (bootstrap) {
        setState((prev) => ({
          ...prev,
          plans: bootstrap.plans ?? prev.plans,
          courses: bootstrap.courses ?? prev.courses,
          events: bootstrap.events ?? prev.events,
          annualUnits: bootstrap.annualUnits ?? prev.annualUnits,
          collabRooms: bootstrap.collabRooms ?? prev.collabRooms,
          friends: bootstrap.friends ?? prev.friends,
          followingIds: bootstrap.follows ? bootstrap.follows.followingIds : prev.followingIds ?? [],
          following: bootstrap.follows ? bootstrap.follows.following : prev.following ?? [],
          followers: bootstrap.follows ? bootstrap.follows.followers : prev.followers ?? [],
          feedPosts: bootstrap.feedPosts ?? prev.feedPosts,
        }));
        if (bootstrap.collections) {
          setCollections(bootstrap.collections);
        }
        if (bootstrap.notificationsSnapshot) {
          setNotifications(bootstrap.notificationsSnapshot);
        }
        if (bootstrap.plans && bootstrap.plans.length > 0) {
          setActivePlan(bootstrap.plans[0]);
        } else if (bootstrap.plans) {
          setActivePlan((prev) =>
            prev.title.trim() ? prev : createBlankPlan(state.templates[0], undefined, state.useCalendarDates)
          );
        }
        if (bootstrap.courses && bootstrap.courses.length > 0) {
          setSelectedCourseId((prev) => prev || bootstrap.courses[0].id);
        }
        if (bootstrap.collabRooms && bootstrap.collabRooms.length > 0) {
          setActiveCollabRoomId((prev) => prev || bootstrap.collabRooms[0].id);
        }
        if (offlineQueueRef.current.length > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
          void replayOfflineQueue();
        }
        return;
      }

      // Graceful fallback to granular endpoints if unified bootstrap fails
      const [
        remotePlans,
        remoteCourses,
        remoteEvents,
        remoteAnnualUnits,
        remoteRooms,
        remoteFriends,
        remoteFollows,
        remotePosts,
        remoteCollections,
        remoteNotifications,
      ] = await Promise.all([
        fetchPlansFromTurso().catch(() => null),
        fetchCoursesFromCloud().catch(() => null),
        fetchEventsFromCloud().catch(() => null),
        fetchAnnualUnitsFromCloud().catch(() => null),
        fetchCollabRoomsFromCloud().catch(() => null),
        fetchMyFriends().catch(() => null),
        fetchMyFollows().catch(() => null),
        fetchCommunityFeed().catch(() => null),
        fetchCollectionsFromCloud().catch(() => null),
        fetchNotificationsSnapshot().catch(() => null),
      ]);

      setState((prev) => ({
        ...prev,
        plans: remotePlans ?? prev.plans,
        courses: remoteCourses ?? prev.courses,
        events: remoteEvents ?? prev.events,
        annualUnits: remoteAnnualUnits ?? prev.annualUnits,
        collabRooms: remoteRooms ?? prev.collabRooms,
        friends: remoteFriends ?? prev.friends,
        followingIds: remoteFollows ? remoteFollows.followingIds : prev.followingIds ?? [],
        following: remoteFollows ? remoteFollows.following : prev.following ?? [],
        followers: remoteFollows ? remoteFollows.followers : prev.followers ?? [],
        feedPosts: remotePosts ?? prev.feedPosts,
      }));
      if (remoteCollections) {
        setCollections(remoteCollections);
      }
      if (remoteNotifications) {
        setNotifications(remoteNotifications);
      }

      if (remotePlans && remotePlans.length > 0) {
        setActivePlan(remotePlans[0]);
      } else if (remotePlans) {
        setActivePlan((prev) =>
          prev.title.trim() ? prev : createBlankPlan(state.templates[0], undefined, state.useCalendarDates)
        );
      }

      if (remoteCourses && remoteCourses.length > 0) {
        setSelectedCourseId((prev) => prev || remoteCourses[0].id);
      }
      if (remoteRooms && remoteRooms.length > 0) {
        setActiveCollabRoomId((prev) => prev || remoteRooms[0].id);
      }

      if (offlineQueueRef.current.length > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
        void replayOfflineQueue();
      }
    } catch (err) {
      console.error('Turso workspace sync warning:', err);
    }
  }, [replayOfflineQueue, state.templates, state.useCalendarDates]);

  // Boot-time HttpOnly cookie session hydration + idle prefetch of high-traffic chunks
  useEffect(() => {
    let active = true;
    let idleHandle: number | null = null;
    fetchCurrentSession()
      .then((user) => {
        if (!active) return;
        if (user) {
          applyAuthUserToState(user);
          if (!user.mustChangePassword) {
            void hydrateTursoWorkspace();
          }
          const prefetchTopViews = () => {
            void import('./components/PlannerView');
            void import('./components/FeedView');
            void import('./components/PlansLibraryView');
          };
          const win = window as Window & {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
            cancelIdleCallback?: (id: number) => void;
          };
          if (typeof win.requestIdleCallback === 'function') {
            idleHandle = win.requestIdleCallback(prefetchTopViews, { timeout: 2500 });
          } else {
            idleHandle = globalThis.setTimeout(prefetchTopViews, 1500) as unknown as number;
          }
        }
      })
      .finally(() => {
        if (active) setSessionChecking(false);
      });
    return () => {
      active = false;
      if (idleHandle !== null && typeof window !== 'undefined') {
        const win = window as Window & {
          cancelIdleCallback?: (id: number) => void;
        };
        if (typeof win.cancelIdleCallback === 'function') {
          win.cancelIdleCallback(idleHandle);
        } else {
          globalThis.clearTimeout(idleHandle);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Online/offline listeners for real offline field mode
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (authUser) {
        void replayOfflineQueue();
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      pushToast('warning', 'Sin conexión: tus cambios se guardarán localmente y se sincronizarán al volver.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [authUser, pushToast, replayOfflineQueue]);

  // Global uncaught error & unhandled rejection telemetry reporter
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      reportClientError({
        source: 'window.onerror',
        message: event.message || 'Error de ejecución en el navegador',
        route: window.location.pathname,
        stackSnippet: event.error?.stack ? String(event.error.stack).slice(0, 800) : undefined,
      });
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const msg = reason instanceof Error ? reason.message : String(reason ?? 'Promise rejection');
      reportClientError({
        source: 'unhandledrejection',
        message: msg.slice(0, 400),
        route: window.location.pathname,
        stackSnippet: reason instanceof Error && reason.stack ? reason.stack.slice(0, 800) : undefined,
      });
    };
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  const refreshFriends = useCallback(async () => {
    try {
      const remoteFriends = await fetchMyFriends();
      setState((prev) => ({ ...prev, friends: remoteFriends }));
    } catch (err) {
      console.error('Friends refresh warning:', err);
    }
  }, []);

  const refreshFollows = useCallback(async () => {
    try {
      const remoteFollows = await fetchMyFollows();
      setState((prev) => ({
        ...prev,
        followingIds: remoteFollows.followingIds,
        following: remoteFollows.following,
        followers: remoteFollows.followers,
      }));
    } catch (err) {
      console.error('Follows refresh warning:', err);
    }
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const snapshot = await fetchNotificationsSnapshot();
      setNotifications(snapshot);
    } catch (err) {
      console.error('Notifications refresh warning:', err);
    }
  }, []);

  const refreshCollabRooms = useCallback(async () => {
    try {
      const remoteRooms = await fetchCollabRoomsFromCloud();
      setState((prev) => ({ ...prev, collabRooms: remoteRooms }));
      setActiveCollabRoomId((curr) =>
        curr && remoteRooms.some((r) => r.id === curr) ? curr : remoteRooms[0]?.id ?? ''
      );
    } catch (err) {
      console.error('Collab rooms refresh warning:', err);
    }
  }, []);

  const pushHttpPresence = useCallback(
    (roomId: string, opts: { isTyping?: boolean; activeField?: string | null; leaving?: boolean }) => {
      if (!authUser || !isOnline || roomId.startsWith('room-')) return;
      if (realtimeStatusRef.current === 'connected' && !opts.leaving) return;
      void sendCollabRoomPresenceToCloud(roomId, opts)
        .then((res) => {
          if (!opts.leaving) {
            const list = Array.isArray(res?.presence) ? res.presence : [];
            setRoomPresenceByRoom((prev) => ({ ...prev, [roomId]: list }));
          }
        })
        .catch(() => {
          // Silent presence fallback
        });
    },
    [authUser, isOnline]
  );

  const handleJoinPresenceRoom = useCallback(
    (roomId: string | null) => {
      const previousRoomId = activePresenceRoomRef.current;
      if (presenceHeartbeatTimerRef.current !== null) {
        window.clearInterval(presenceHeartbeatTimerRef.current);
        presenceHeartbeatTimerRef.current = null;
      }
      if (previousRoomId && previousRoomId !== roomId) {
        pushHttpPresence(previousRoomId, { leaving: true });
      }
      activePresenceRoomRef.current = roomId;

      if (roomId) {
        realtimeConnRef.current?.joinRoom(roomId);
        pushHttpPresence(roomId, {
          activeField: locallyFocusedFieldRef.current.roomId === roomId
            ? locallyFocusedFieldRef.current.field
            : null,
          isTyping: false,
        });
        presenceHeartbeatTimerRef.current = window.setInterval(() => {
          if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
          if (realtimeStatusRef.current === 'connected') return;
          const activeId = activePresenceRoomRef.current;
          if (!activeId) return;
          pushHttpPresence(activeId, {
            activeField: locallyFocusedFieldRef.current.roomId === activeId
              ? locallyFocusedFieldRef.current.field
              : null,
          });
        }, 14_000);
      } else {
        locallyFocusedFieldRef.current = { roomId: '', field: null };
        realtimeConnRef.current?.leaveRoom();
      }
    },
    [pushHttpPresence]
  );

  const handleCollabFocusField = useCallback(
    (roomId: string, field: string | null) => {
      locallyFocusedFieldRef.current = { roomId, field };
      realtimeConnRef.current?.sendFocusField(roomId, field);
      pushHttpPresence(roomId, { activeField: field });
    },
    [pushHttpPresence]
  );

  const handleCollabTypingChange = useCallback(
    (roomId: string, isTyping: boolean) => {
      realtimeConnRef.current?.sendTyping(roomId, isTyping);
      pushHttpPresence(roomId, {
        isTyping,
        activeField: locallyFocusedFieldRef.current.roomId === roomId
          ? locallyFocusedFieldRef.current.field
          : null,
      });
    },
    [pushHttpPresence]
  );

  // Global Ctrl+K / Cmd+K quick search shortcut
  useEffect(() => {
    if (!inAppShell || !authUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inAppShell, authUser]);

  // Load version history & inline section comments for the active collaborative room (both /colaborar and /planificador)
  const loadedCollabRoomId =
    activeTab === 'collaborate'
      ? activeCollabRoomId
      : activeTab === 'planner'
      ? plannerCollabRoomId ?? ''
      : '';

  useEffect(() => {
    if (
      !authUser?.id ||
      !loadedCollabRoomId ||
      loadedCollabRoomId.startsWith('room-')
    ) {
      return;
    }
    let cancelled = false;
    setRoomVersionsLoading(true);
    Promise.all([
      fetchCollabVersionsFromCloud(loadedCollabRoomId).catch(() => null),
      fetchCollabSectionCommentsFromCloud(loadedCollabRoomId).catch(() => null),
    ])
      .then(([versions, comments]) => {
        if (cancelled) return;
        if (versions) {
          setRoomVersionsByRoom((prev) => ({ ...prev, [loadedCollabRoomId]: versions }));
        }
        if (comments) {
          setRoomCommentsByRoom((prev) => ({ ...prev, [loadedCollabRoomId]: comments }));
        }
      })
      .finally(() => {
        if (!cancelled) setRoomVersionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser?.id, loadedCollabRoomId]);

  // Real-time bidirectional WebSocket subscription for notifications, collaborative editing, presence & live feed
  useEffect(() => {
    if (!authUser?.id) {
      setNotifications(EMPTY_NOTIFICATIONS_SNAPSHOT);
      setRoomPresenceByRoom({});
      realtimeConnRef.current = null;
      return;
    }

    let hasConnectedOnce = false;

    const conn = connectRealtimeNotifications({
      onStatusChange: (status) => {
        setRealtimeStatus(status);
      },
      onConnected: () => {
        // Initial state already hydrated via /api/workspace/bootstrap; resync authoritatively on reconnects
        if (hasConnectedOnce) {
          void refreshNotifications();
          void refreshCollabRooms();
        }
        hasConnectedOnce = true;
      },
      onEvent: (event: RealtimePushEvent) => {
        switch (event.type) {
          case 'friend:request_received':
            setNotifications((prev) => ({
              ...prev,
              pendingFriendRequests: mergeIncomingFriendRequest(
                prev.pendingFriendRequests,
                event.request
              ),
            }));
            void refreshFriends();
            pushToast('info', `${event.request.name} te envió una solicitud de amistad.`);
            break;

          case 'friend:request_accepted':
            setNotifications((prev) => ({
              ...prev,
              pendingFriendRequests: removePendingFriendRequest(
                removePendingFriendRequest(prev.pendingFriendRequests, event.byUserId),
                event.targetUserId
              ),
              recentActivity:
                event.notification && event.byUserId !== authUser.id
                  ? mergeRecentNotification(prev.recentActivity, event.notification)
                  : prev.recentActivity,
            }));
            void refreshFriends();
            if (event.byUserId !== authUser.id) {
              pushToast('success', `${event.byUserName} aceptó tu solicitud de amistad.`);
            }
            break;

          case 'friend:request_declined':
            setNotifications((prev) => ({
              ...prev,
              pendingFriendRequests: removePendingFriendRequest(
                removePendingFriendRequest(prev.pendingFriendRequests, event.byUserId),
                event.targetUserId
              ),
            }));
            void refreshFriends();
            break;

          case 'collab:invite_received':
            setNotifications((prev) => ({
              ...prev,
              pendingCollabInvites: mergeCollabInvitation(
                prev.pendingCollabInvites,
                event.invitation
              ),
            }));
            pushToast(
              'info',
              `${event.invitation.inviterName} te invitó a colaborar en "${event.invitation.roomTitle}".`
            );
            break;

          case 'collab:invite_sent':
            setNotifications((prev) => ({
              ...prev,
              outgoingCollabInvites: mergeCollabInvitation(
                prev.outgoingCollabInvites,
                event.invitation
              ),
            }));
            break;

          case 'collab:invite_accepted':
            setNotifications((prev) => ({
              ...prev,
              pendingCollabInvites: removeCollabInvitation(
                prev.pendingCollabInvites,
                event.invitationId
              ),
              outgoingCollabInvites: removeCollabInvitation(
                prev.outgoingCollabInvites,
                event.invitationId
              ),
              recentActivity:
                event.notification && event.acceptedByUserId !== authUser.id
                  ? mergeRecentNotification(prev.recentActivity, event.notification)
                  : prev.recentActivity,
            }));
            void refreshCollabRooms();
            if (event.acceptedByUserId !== authUser.id) {
              pushToast(
                'success',
                `${event.acceptedByName} aceptó colaborar en "${event.roomTitle}".`
              );
            }
            break;

          case 'collab:invite_declined':
            setNotifications((prev) => ({
              ...prev,
              pendingCollabInvites: removeCollabInvitation(
                prev.pendingCollabInvites,
                event.invitationId
              ),
              outgoingCollabInvites: removeCollabInvitation(
                prev.outgoingCollabInvites,
                event.invitationId
              ),
              recentActivity:
                event.notification && event.declinedByUserId !== authUser.id
                  ? mergeRecentNotification(prev.recentActivity, event.notification)
                  : prev.recentActivity,
            }));
            if (event.declinedByUserId !== authUser.id) {
              pushToast(
                'info',
                `${event.declinedByName} rechazó la invitación a "${event.roomTitle}".`
              );
            }
            break;

          case 'collab:room_updated':
            void refreshCollabRooms();
            break;

          case 'collab:plan_patched':
            if (event.actorId === authUser.id) break;
            setState((prev) => {
              const focused =
                locallyFocusedFieldRef.current.roomId === event.roomId
                  ? locallyFocusedFieldRef.current.field
                  : null;
              const pendingKeys = new Set(
                Object.keys(pendingCollabPatchRef.current[event.roomId]?.fields ?? {})
              );
              return {
                ...prev,
                collabRooms: prev.collabRooms.map((room) =>
                  room.id === event.roomId
                    ? applyRemoteCollabPlanPatch({
                        room,
                        patch: event.patch,
                        title: event.title,
                        sectionChanged: event.sectionChanged,
                        actorName: event.actorName,
                        updatedAt: 'Ahora',
                        locallyFocusedField: focused,
                        pendingLocalFields: pendingKeys,
                      })
                    : room
                ),
              };
            });
            break;

          case 'collab:room_members_updated':
            setState((prev) => ({
              ...prev,
              collabRooms: prev.collabRooms.map((room) =>
                room.id === event.roomId
                  ? { ...room, collaboratorIds: event.collaboratorIds, updatedAt: 'Ahora' }
                  : room
              ),
            }));
            break;

          case 'collab:room_deleted':
            setState((prev) => ({
              ...prev,
              collabRooms: prev.collabRooms.filter((room) => room.id !== event.roomId),
            }));
            setRoomPresenceByRoom((prev) => {
              if (!prev[event.roomId]) return prev;
              const next = { ...prev };
              delete next[event.roomId];
              return next;
            });
            break;

          case 'collab:message_created':
            setState((prev) => ({
              ...prev,
              collabRooms: prev.collabRooms.map((room) =>
                room.id === event.roomId
                  ? {
                      ...room,
                      updatedAt: 'Ahora',
                      lastActivity: `${getDisplayFirstName(event.message.senderName)} escribió en el chat`,
                      messages: mergeRealtimeCollabMessage(room.messages, event.message),
                    }
                  : room
              ),
            }));
            break;

          case 'collab:message_pinned':
            setState((prev) => ({
              ...prev,
              collabRooms: prev.collabRooms.map((room) =>
                room.id === event.roomId
                  ? {
                      ...room,
                      messages: room.messages.map((m) =>
                        m.id === event.messageId ? { ...m, isPinned: event.isPinned } : m
                      ),
                    }
                  : room
              ),
            }));
            break;

          case 'collab:message_reacted':
            setState((prev) => ({
              ...prev,
              collabRooms: prev.collabRooms.map((room) =>
                room.id === event.roomId
                  ? {
                      ...room,
                      messages: room.messages.map((m) =>
                        m.id === event.messageId ? { ...m, reactions: event.reactions } : m
                      ),
                    }
                  : room
              ),
            }));
            break;

          case 'collab:message_deleted':
            setState((prev) => ({
              ...prev,
              collabRooms: prev.collabRooms.map((room) =>
                room.id === event.roomId
                  ? {
                      ...room,
                      messages: room.messages.filter((m) => m.id !== event.messageId),
                    }
                  : room
              ),
            }));
            break;

          case 'collab:presence_updated':
            setRoomPresenceByRoom((prev) => ({
              ...prev,
              [event.roomId]: event.members,
            }));
            break;

          case 'feed:post_created':
            setState((prev) => ({
              ...prev,
              feedPosts: mergeRealtimeFeedPost(prev.feedPosts, event.post),
            }));
            break;

          case 'feed:post_deleted':
            setState((prev) => ({
              ...prev,
              feedPosts: prev.feedPosts
                .filter((p) => p.id !== event.postId && p.repostOfId !== event.postId)
                .map((p) =>
                  event.repostOfId && p.id === event.repostOfId && typeof event.repostsCount === 'number'
                    ? { ...p, repostsCount: event.repostsCount }
                    : p
                ),
            }));
            break;

          case 'feed:post_liked':
            setState((prev) => ({
              ...prev,
              feedPosts: prev.feedPosts.map((p) =>
                p.id === event.postId ? { ...p, likes: event.likes } : p
              ),
            }));
            break;

          case 'feed:post_reposted':
            setState((prev) => ({
              ...prev,
              feedPosts: prev.feedPosts.map((p) =>
                p.id === event.postId
                  ? {
                      ...p,
                      repostsCount: event.repostsCount,
                      repostedByMe:
                        event.actorId === authUser.id ? event.reposted : p.repostedByMe,
                    }
                  : p
              ),
            }));
            break;

          case 'feed:comment_added':
            setState((prev) => ({
              ...prev,
              feedPosts: mergeRealtimeFeedComment(prev.feedPosts, event.postId, event.comment),
            }));
            if (event.notification && event.comment.authorId !== authUser.id) {
              setNotifications((prev) => ({
                ...prev,
                recentActivity: mergeRecentNotification(prev.recentActivity, event.notification!),
              }));
              pushToast('info', `${event.comment.authorName} comentó tu planificación.`);
            }
            break;

          case 'social:followed':
            if (event.targetUserId === authUser.id) {
              void refreshFollows();
              if (event.following && event.notification) {
                setNotifications((prev) => ({
                  ...prev,
                  recentActivity: mergeRecentNotification(prev.recentActivity, event.notification!),
                }));
                pushToast('info', `${event.followerName} comenzó a seguir tus planificaciones.`);
              }
            }
            break;

          case 'notification:created':
            setNotifications((prev) => ({
              ...prev,
              recentActivity: mergeRecentNotification(prev.recentActivity, event.notification),
            }));
            pushToast('info', event.notification.title);
            break;

          case 'collab:version_created':
            setRoomVersionsByRoom((prev) => {
              const list = prev[event.roomId] ?? [];
              const deduped = [event.version, ...list.filter((v) => v.id !== event.version.id)];
              return { ...prev, [event.roomId]: deduped.slice(0, 40) };
            });
            break;

          case 'collab:comment_created':
          case 'collab:comment_updated':
            setRoomCommentsByRoom((prev) => ({
              ...prev,
              [event.roomId]: upsertSectionComment(prev[event.roomId] ?? [], event.comment),
            }));
            break;

          case 'collab:comment_deleted':
            setRoomCommentsByRoom((prev) => ({
              ...prev,
              [event.roomId]: removeSectionComment(prev[event.roomId] ?? [], event.commentId),
            }));
            break;

          case 'collection:shared':
            setCollections((prev) => [
              event.collection,
              ...prev.filter((c) => c.id !== event.collection.id),
            ]);
            if (event.notification) {
              setNotifications((prev) => ({
                ...prev,
                recentActivity: mergeRecentNotification(prev.recentActivity, event.notification!),
              }));
            }
            pushToast(
              'info',
              `${event.collection.ownerName} compartió la carpeta "${event.collection.name}".`
            );
            break;

          case 'collection:updated':
            setCollections((prev) => {
              const exists = prev.some((c) => c.id === event.collection.id);
              return exists
                ? prev.map((c) => (c.id === event.collection.id ? event.collection : c))
                : [event.collection, ...prev];
            });
            break;

          case 'collection:deleted':
            setCollections((prev) => prev.filter((c) => c.id !== event.collectionId));
            setActiveCollectionId((curr) => (curr === event.collectionId ? null : curr));
            break;

          default:
            break;
        }
      },
    });

    realtimeConnRef.current = conn;

    return () => {
      conn.disconnect();
      if (realtimeConnRef.current === conn) {
        realtimeConnRef.current = null;
      }
    };
  }, [
    authUser?.id,
    pushToast,
    refreshCollabRooms,
    refreshFollows,
    refreshFriends,
    refreshNotifications,
  ]);

  const handleAuthSuccess = useCallback(
    (user: AuthUser) => {
      applyAuthUserToState(user);

      if (user.mustChangePassword) {
        navigate(CHANGE_PASSWORD_ROUTE, { replace: true });
        return;
      }

      void hydrateTursoWorkspace();
      navigate(pendingTargetPath || APP_ROUTES.home, { replace: true });
    },
    [applyAuthUserToState, hydrateTursoWorkspace, navigate, pendingTargetPath]
  );

  const handleProfileWizardCompleted = useCallback(
    (updatedUser: AuthUser, openPricing?: boolean) => {
      applyAuthUserToState(updatedUser);
      void hydrateTursoWorkspace();
      pushToast('success', 'Perfil configurado. ¡Bienvenido a la Beta cerrada!');
      navigate(openPricing ? APP_ROUTES.pricing : pendingTargetPath || APP_ROUTES.home, {
        replace: true,
      });
    },
    [applyAuthUserToState, hydrateTursoWorkspace, navigate, pendingTargetPath, pushToast]
  );

  const handleLogout = useCallback(async () => {
    setShowProfileMenu(false);
    setShowAlertsMenu(false);
    if (presenceHeartbeatTimerRef.current !== null) {
      window.clearInterval(presenceHeartbeatTimerRef.current);
      presenceHeartbeatTimerRef.current = null;
    }
    activePresenceRoomRef.current = null;
    roomLiveCursorRef.current = {};
    setNotifications(EMPTY_NOTIFICATIONS_SNAPSHOT);
    await logoutSession();
    clearLocalWorkspaceState();
    saveOfflineQueue([]);
    setOfflineQueue([]);
    setCollections([]);
    setRoomPresenceByRoom({});
    setRoomVersionsByRoom({});
    setRoomCommentsByRoom({});
    const clean = createInitialSeedState();
    setState(clean);
    setActivePlan(createBlankPlan(clean.templates[0], undefined, clean.useCalendarDates));
    setSelectedCourseId('');
    setActiveCollabRoomId('');
    setPendingTargetPath(APP_ROUTES.home);
    setAuthUser(null);
    navigate(LOGIN_ROUTE, { replace: true });
  }, [navigate]);

  const handleDeleteMyAccount = useCallback(
    async (password: string) => {
      await deleteMyAccount(password);
      setNotifications(EMPTY_NOTIFICATIONS_SNAPSHOT);
      clearLocalWorkspaceState();
      saveOfflineQueue([]);
      setOfflineQueue([]);
      setCollections([]);
      setRoomVersionsByRoom({});
      setRoomCommentsByRoom({});
      const clean = createInitialSeedState();
      setState(clean);
      setActivePlan(createBlankPlan(clean.templates[0], undefined, clean.useCalendarDates));
      setSelectedCourseId('');
      setActiveCollabRoomId('');
      setPendingTargetPath(APP_ROUTES.home);
      setAuthUser(null);
      pushToast('info', 'Tu cuenta y datos asociados fueron eliminados permanentemente.');
      navigate('/', { replace: true });
    },
    [navigate, pushToast]
  );

  const handleEnterApp = useCallback(
    (options?: EnterAppOptions) => {
      const basePath = options?.targetPath ?? APP_ROUTES.home;
      if (!authUser) {
        setPendingTargetPath(basePath);
        navigate(options?.authMode === 'register' ? REGISTER_ROUTE : LOGIN_ROUTE);
        return;
      }
      if (authUser.mustChangePassword) {
        navigate(CHANGE_PASSWORD_ROUTE);
        return;
      }
      if (options?.roleMode) {
        setState((prev) => ({
          ...prev,
          roleMode: resolveEffectiveRoleMode(options.roleMode!, prev.subscriptionTier),
        }));
      }
      if (options?.openTour) {
        setOnboardingDismissedThisSession(false);
        navigate(`${basePath}?tour=1`);
        return;
      }
      navigate(basePath);
    },
    [authUser, navigate]
  );

  const handleCompleteOnboarding = useCallback(
    (destination?: AppTab) => {
      markOnboardingSeen();
      setOnboardingDismissedThisSession(true);
      setShowOnboarding(false);
      if (destination) {
        navigate(tabToPath(destination));
      }
    },
    [navigate]
  );

  const handleSkipOnboarding = useCallback(() => {
    markOnboardingSeen();
    setOnboardingDismissedThisSession(true);
    setShowOnboarding(false);
  }, []);

  const handleCloseFeatureGuide = useCallback(() => {
    if (activeFeatureGuide) {
      markFeatureGuideSeen(activeFeatureGuide.tab, authUser?.id);
    }
    setActiveFeatureGuide(null);
  }, [activeFeatureGuide, authUser?.id]);

  const caps = useMemo(
    () => getPlanCapabilities(state.subscriptionTier),
    [state.subscriptionTier]
  );

  const todayISO = getTodayISO();
  const upcomingReminders = useMemo(
    () => getUpcomingExamReminders(state.events, todayISO, 14),
    [state.events, todayISO]
  );
  const nearestReminder = upcomingReminders[0] ?? null;
  const pendingIncomingFriendsCount = useMemo(
    () => state.friends.filter((f) => f.status === 'pending_incoming').length,
    [state.friends]
  );

  // 7 color-differentiated main dock sections
  const dockItems: Array<{
    id: AppTab;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = useMemo(
    () => [
      { id: 'home', label: 'Resumen', mobileLabel: 'Inicio', icon: LayoutGrid },
      { id: 'feed', label: 'Feed', mobileLabel: 'Feed', icon: Sparkles },
      { id: 'planner', label: 'Planificar', mobileLabel: 'Bloc', icon: FilePenLine },
      { id: 'collaborate', label: 'Colaborar', mobileLabel: 'Chat', icon: MessageSquare },
      { id: 'calendar', label: 'Calendario', mobileLabel: 'Agenda', icon: CalendarIcon },
      {
        id: 'courses',
        label: state.roleMode === 'entrenador' ? 'Planteles' : 'Cursos',
        mobileLabel: state.roleMode === 'entrenador' ? 'Equipos' : 'Cursos',
        icon: state.roleMode === 'entrenador' ? Dumbbell : Users,
      },
      { id: 'profile', label: 'Perfil', mobileLabel: 'Perfil', icon: User },
    ],
    [state.roleMode]
  );

  const profileAdaptation = useMemo(
    () =>
      deriveProfileWorkspaceAdaptation({
        roleMode: state.roleMode,
        profileContexts: authUser?.profileContexts,
        canUseCoachMode: caps.canUseCoachMode || authUser?.systemRole === 'admin',
      }),
    [state.roleMode, authUser?.profileContexts, authUser?.systemRole, caps.canUseCoachMode]
  );

  const clientBillingAlerts = useMemo(
    () =>
      caps.canUseClientBillingAndHealth || authUser?.systemRole === 'admin'
        ? computeClientBillingAlerts(state.courses)
        : [],
    [caps.canUseClientBillingAndHealth, authUser?.systemRole, state.courses]
  );

  // Map secondary routes (plans / annual / curriculum) to the Planificar dock slot
  const activeDockId: AppTab =
    activeTab === 'plans' || activeTab === 'annual' || activeTab === 'curriculum'
      ? 'planner'
      : activeTab;

  const isPlanningSubRoute =
    activeTab === 'planner' ||
    activeTab === 'plans' ||
    activeTab === 'annual' ||
    activeTab === 'curriculum';

  const institutionalBranding: InstitutionalBranding = useMemo(
    () => ({
      institutionName: state.profile.institution || '',
      institutionSubtitle: state.profile.institutionSubtitle || '',
      institutionLogoUrl: state.profile.institutionLogoUrl ?? null,
      institutionAccentColor: state.profile.institutionAccentColor || '#0F0F0F',
    }),
    [
      state.profile.institution,
      state.profile.institutionSubtitle,
      state.profile.institutionLogoUrl,
      state.profile.institutionAccentColor,
    ]
  );

  const handleSetRoleMode = (roleMode: UserRoleMode) => {
    if (roleMode === 'entrenador' && !caps.canUseCoachMode) {
      navigateToTab('pricing');
      setShowProfileMenu(false);
      return;
    }
    const effectiveRole = resolveEffectiveRoleMode(roleMode, state.subscriptionTier);
    setState((prev) => ({
      ...prev,
      roleMode: effectiveRole,
    }));
    if (authUser) {
      setAuthUser((prev) => (prev ? { ...prev, roleMode: effectiveRole } : prev));
      void updateUserPreferences({ roleMode: effectiveRole }).catch(() => {});
    }
  };

  const handleStartNewPlan = useCallback(
    (templateId?: string) => {
      const tpl = templateId
        ? state.templates.find((t) => t.id === templateId)
        : state.templates[0];
      const defaultCourse = state.courses.find((c) => c.context === (tpl?.context ?? 'escolar'));
      const blank = createBlankPlan(tpl, defaultCourse, state.useCalendarDates);
      setActivePlan(blank);
      setPlannerCollabRoomId(null);
      navigateToTab('planner');
      setShowProfileMenu(false);
    },
    [navigateToTab, state.courses, state.templates, state.useCalendarDates]
  );

  // Global keyboard shortcuts (Alt+N new plan, Escape closes dropdowns)
  useEffect(() => {
    if (!inAppShell || !authUser) return;
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleStartNewPlan();
        pushToast('info', 'Nueva planificación lista para editar.');
      } else if (e.key === 'Escape') {
        setShowProfileMenu(false);
        setShowAlertsMenu(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [authUser, handleStartNewPlan, inAppShell, pushToast]);

  const handleOpenPlan = (planId: string) => {
    const found = state.plans.find((p) => p.id === planId);
    if (!found) return;
    setActivePlan(found);
    setPlannerCollabRoomId(null);
    navigateToTab('planner');
  };

  const persistPlanCloudOrQueue = (plan: LessonPlan, successMessage?: string) => {
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'save_plan',
        entityId: plan.id,
        payload: plan,
        queuedAt: new Date().toISOString(),
      });
      pushToast('warning', 'Guardado sin conexión. Se sincronizará al volver internet.');
      return;
    }
    void savePlanToTurso(plan)
      .then(() => {
        if (successMessage) pushToast('success', successMessage);
      })
      .catch(() => {
        queueOfflineMutation({
          id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'save_plan',
          entityId: plan.id,
          payload: plan,
          queuedAt: new Date().toISOString(),
        });
        pushToast('warning', 'Guardado localmente. Pendiente de sincronizar con la nube.');
      });
  };

  const handleSavePlan = (savedPlan: LessonPlan) => {
    setState((prev) => {
      const exists = prev.plans.some((p) => p.id === savedPlan.id);
      const nextPlans = exists
        ? prev.plans.map((p) => (p.id === savedPlan.id ? savedPlan : p))
        : [savedPlan, ...prev.plans];
      return { ...prev, plans: nextPlans };
    });
    setActivePlan(savedPlan);
    persistPlanCloudOrQueue(savedPlan, 'Planificación guardada en la nube.');
  };

  const handleDuplicatePlan = (planId: string) => {
    const source = state.plans.find((p) => p.id === planId);
    if (!source) return;
    const today = getTodayISO();
    const copy: LessonPlan = {
      ...source,
      id: `plan-${Date.now()}`,
      title: `${source.title} (Copia)`,
      status: 'borrador',
      isPublic: false,
      createdAt: today,
      updatedAt: today,
    };
    setState((prev) => ({ ...prev, plans: [copy, ...prev.plans] }));
    persistPlanCloudOrQueue(copy, 'Planificación duplicada.');
  };

  const handleDeletePlan = (planId: string) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== planId),
    }));
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'delete_plan',
        entityId: planId,
        queuedAt: new Date().toISOString(),
      });
      pushToast('warning', 'Eliminación en cola sin conexión.');
      return;
    }
    void deletePlanFromTurso(planId)
      .then(() => pushToast('info', 'Planificación eliminada.'))
      .catch(() => {
        queueOfflineMutation({
          id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'delete_plan',
          entityId: planId,
          queuedAt: new Date().toISOString(),
        });
      });
  };

  const handleSaveTemplate = (template: PlanTemplate) => {
    setState((prev) => ({
      ...prev,
      templates: [...prev.templates, template],
    }));
  };

  const handleUseOAInPlanner = (oa: CurriculumOA) => {
    const isAcademia = oa.level === 'Academia / Entrenamiento Deportivo';
    const matchingTpl = state.templates.find((t) =>
      isAcademia
        ? t.context === 'academia'
        : oa.subject === 'Corporalidad y Movimiento'
        ? t.id === 'tpl-parvularia'
        : t.id === 'tpl-escolar-mineduc'
    );
    const matchingCourse = state.courses.find((c) => c.level === oa.level);
    const blank = createBlankPlan(matchingTpl, matchingCourse, state.useCalendarDates);
    const prefilled: LessonPlan = {
      ...blank,
      title: oa.unidadSugerida,
      level: oa.level,
      subject: oa.subject,
      unidad: oa.unidadSugerida,
      oaCodes: [oa.code],
      oaText: oa.description,
      actitudes: oa.actitudes.join(' '),
      evaluacion: `Indicadores sugeridos: ${oa.indicadores.join(' · ')}`,
    };
    setActivePlan(prefilled);
    setPlannerCollabRoomId(null);
    navigateToTab('planner');
  };

  const handleSaveDocNote = (docId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      customDocNotes: {
        ...prev.customDocNotes,
        [docId]: note,
      },
    }));
  };

  const persistCourseCloudOrQueue = (course: Course, successMessage?: string) => {
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'save_course',
        entityId: course.id,
        payload: course,
        queuedAt: new Date().toISOString(),
      });
      pushToast('warning', 'Curso guardado sin conexión. Se sincronizará al volver internet.');
      return;
    }
    void saveCourseToCloud(course)
      .then(() => {
        if (successMessage) pushToast('success', successMessage);
      })
      .catch(() => {
        queueOfflineMutation({
          id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'save_course',
          entityId: course.id,
          payload: course,
          queuedAt: new Date().toISOString(),
        });
      });
  };

  const handleAddCourse = (courseData: Omit<Course, 'id'>) => {
    const newCourse: Course = {
      ...courseData,
      id: `course-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, courses: [...prev.courses, newCourse] }));
    setSelectedCourseId(newCourse.id);
    persistCourseCloudOrQueue(newCourse, 'Curso guardado en la nube.');
  };

  const handleUpdateCourse = (updated: Course) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === updated.id ? updated : c)),
    }));
    persistCourseCloudOrQueue(updated);
  };

  const handleDeleteCourse = (courseId: string) => {
    setState((prev) => {
      const remaining = prev.courses.filter((c) => c.id !== courseId);
      if (selectedCourseId === courseId) {
        setSelectedCourseId(remaining[0]?.id ?? '');
      }
      return { ...prev, courses: remaining };
    });
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'delete_course',
        entityId: courseId,
        queuedAt: new Date().toISOString(),
      });
      return;
    }
    void deleteCourseFromCloud(courseId)
      .then(() => pushToast('info', 'Curso eliminado de la nube.'))
      .catch(() => {
        queueOfflineMutation({
          id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'delete_course',
          entityId: courseId,
          queuedAt: new Date().toISOString(),
        });
      });
  };

  const persistEventCloudOrQueue = (ev: CalendarEvent, successMessage?: string) => {
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'save_event',
        entityId: ev.id,
        payload: ev,
        queuedAt: new Date().toISOString(),
      });
      pushToast('warning', 'Evento guardado sin conexión.');
      return;
    }
    void saveEventToCloud(ev)
      .then(() => {
        if (successMessage) pushToast('success', successMessage);
      })
      .catch(() => {
        queueOfflineMutation({
          id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'save_event',
          entityId: ev.id,
          payload: ev,
          queuedAt: new Date().toISOString(),
        });
      });
  };

  const handleAddEvent = (eventData: Omit<CalendarEvent, 'id'>) => {
    const newEvent: CalendarEvent = {
      ...eventData,
      id: `ev-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, events: [...prev.events, newEvent] }));
    persistEventCloudOrQueue(newEvent, 'Evento agendado y sincronizado.');
  };

  const handleToggleEventCompleted = (eventId: string) => {
    const target = state.events.find((e) => e.id === eventId);
    if (!target) return;
    const toggled: CalendarEvent = { ...target, completed: !target.completed };
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === eventId ? toggled : e)),
    }));
    persistEventCloudOrQueue(toggled);
  };

  const handleDeleteEvent = (eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== eventId),
    }));
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'delete_event',
        entityId: eventId,
        queuedAt: new Date().toISOString(),
      });
      return;
    }
    void deleteEventFromCloud(eventId).catch(() => {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'delete_event',
        entityId: eventId,
        queuedAt: new Date().toISOString(),
      });
    });
  };

  const handleSaveAnnualUnit = (unit: AnnualUnit) => {
    setState((prev) => {
      const exists = prev.annualUnits.some((u) => u.id === unit.id);
      return {
        ...prev,
        annualUnits: exists
          ? prev.annualUnits.map((u) => (u.id === unit.id ? unit : u))
          : [...prev.annualUnits, unit],
      };
    });
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'save_unit',
        entityId: unit.id,
        payload: unit,
        queuedAt: new Date().toISOString(),
      });
      pushToast('warning', 'Unidad guardada sin conexión.');
      return;
    }
    void saveAnnualUnitToCloud(unit)
      .then(() => trackProductEvent('annual_unit_saved', { semester: unit.semester }))
      .catch(() => {
        queueOfflineMutation({
          id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'save_unit',
          entityId: unit.id,
          payload: unit,
          queuedAt: new Date().toISOString(),
        });
      });
  };

  const handleDeleteAnnualUnit = (unitId: string) => {
    setState((prev) => ({
      ...prev,
      annualUnits: prev.annualUnits.filter((u) => u.id !== unitId),
    }));
    if (!authUser) return;
    if (!isOnline) {
      queueOfflineMutation({
        id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'delete_unit',
        entityId: unitId,
        queuedAt: new Date().toISOString(),
      });
      return;
    }
    void deleteAnnualUnitFromCloud(unitId)
      .then(() => pushToast('info', 'Unidad anual eliminada.'))
      .catch(() => {
        queueOfflineMutation({
          id: `mut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: 'delete_unit',
          entityId: unitId,
          queuedAt: new Date().toISOString(),
        });
      });
  };

  // --- Social, Feed & Collaborative Handlers (Turso-backed) ---
  const handlePublishPlanToFeed = async (planId: string, commentary = '', topics: string[] = []) => {
    const source = state.plans.find((p) => p.id === planId);
    if (!source) return;
    const updatedSource: LessonPlan = { ...source, isPublic: true };
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === planId ? updatedSource : p)),
    }));
    if (authUser) {
      try {
        await savePlanToTurso(updatedSource);
        const createdPost = await publishPlanToTursoFeed(updatedSource, commentary, topics);
        setState((prev) => ({
          ...prev,
          feedPosts: [createdPost, ...prev.feedPosts.filter((p) => p.id !== createdPost.id)],
        }));
        pushToast('success', 'Planificación publicada en el Feed.');
      } catch (err) {
        console.error('Error publishing to Turso feed:', err);
        pushToast('error', err instanceof Error ? err.message : 'No se pudo publicar la clase.');
      }
    }
  };

  const handleCreateFeedPost = async (payload: {
    commentary: string;
    planId?: string | null;
    topics?: string[];
  }) => {
    if (!authUser) return;
    if (payload.planId) {
      await handlePublishPlanToFeed(payload.planId, payload.commentary, payload.topics ?? []);
      return;
    }
    const createdPost = await createCommunityPost({
      commentary: payload.commentary,
      plan: null,
      topics: payload.topics ?? [],
    });
    setState((prev) => ({
      ...prev,
      feedPosts: [createdPost, ...prev.feedPosts.filter((p) => p.id !== createdPost.id)],
    }));
    pushToast('success', 'Publicación compartida en la comunidad.');
  };

  const handleDeleteFeedPost = async (postId: string) => {
    if (!authUser) return;
    const snapshot = state.feedPosts;
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.filter((p) => p.id !== postId && p.repostOfId !== postId),
    }));
    try {
      const res = await deleteTursoFeedPost(postId);
      if (res.repostOfId && typeof res.repostsCount === 'number') {
        setState((prev) => ({
          ...prev,
          feedPosts: prev.feedPosts.map((p) =>
            p.id === res.repostOfId
              ? { ...p, repostsCount: res.repostsCount, repostedByMe: false }
              : p
          ),
        }));
      }
      pushToast('info', 'Publicación eliminada.');
    } catch (err) {
      setState((prev) => ({ ...prev, feedPosts: snapshot }));
      pushToast('error', err instanceof Error ? err.message : 'No se pudo eliminar la publicación.');
    }
  };

  const handleRepostFeedPost = async (postId: string, quoteText = '') => {
    if (!authUser) return;
    try {
      const res = await repostTursoFeedPost(postId, quoteText);
      setState((prev) => {
        let nextPosts = prev.feedPosts.map((p) =>
          p.id === res.targetPostId || p.id === postId
            ? {
                ...p,
                repostsCount: res.repostsCount,
                repostedByMe: quoteText.trim() ? p.repostedByMe : res.reposted,
              }
            : p
        );
        if (res.removedPostId) {
          nextPosts = nextPosts.filter((p) => p.id !== res.removedPostId);
        }
        if (res.post) {
          nextPosts = [res.post, ...nextPosts.filter((p) => p.id !== res.post!.id)];
        }
        return { ...prev, feedPosts: nextPosts };
      });
      pushToast(
        'success',
        quoteText.trim()
          ? 'Cita publicada en tu muro.'
          : res.reposted
          ? 'Publicación reposteada en tu perfil.'
          : 'Repost retirado.'
      );
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo repostear.');
    }
  };

  const handleToggleFeedLike = async (postId: string) => {
    if (!authUser) return;
    const prevPost = state.feedPosts.find((p) => p.id === postId);
    if (!prevPost) return;
    const optimisticLiked = !prevPost.likedByMe;
    const optimisticLikes = Math.max(0, prevPost.likes + (optimisticLiked ? 1 : -1));

    // Optimistic update (<16ms visual response)
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.map((p) =>
        p.id === postId
          ? { ...p, likedByMe: optimisticLiked, likes: optimisticLikes }
          : p
      ),
    }));

    try {
      const result = await toggleTursoFeedLike(postId);
      setState((prev) => ({
        ...prev,
        feedPosts: prev.feedPosts.map((p) =>
          p.id === postId
            ? { ...p, likedByMe: result.likedByMe, likes: result.likes }
            : p
        ),
      }));
    } catch (err) {
      // Rollback on failure
      setState((prev) => ({
        ...prev,
        feedPosts: prev.feedPosts.map((p) =>
          p.id === postId
            ? { ...p, likedByMe: prevPost.likedByMe, likes: prevPost.likes }
            : p
        ),
      }));
      console.error('Error toggling like:', err);
    }
  };

  const handleAddFeedComment = async (postId: string, text: string) => {
    const cleanText = text.trim();
    if (!authUser || !cleanText) return;

    const tempId = `tmp-cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticComment: FeedComment = {
      id: tempId,
      authorId: state.profile.id,
      authorName: state.profile.name,
      authorHandle: state.profile.handle,
      authorInitials: state.profile.avatarInitials,
      authorColor: state.profile.avatarColor,
      authorAvatarUrl: state.profile.avatarUrl ?? null,
      text: cleanText,
      createdAt: 'Ahora',
    };

    // Optimistic append
    setState((prev) => ({
      ...prev,
      feedPosts: prev.feedPosts.map((p) =>
        p.id === postId ? { ...p, comments: [...p.comments, optimisticComment] } : p
      ),
    }));

    try {
      const newComment = await addTursoFeedComment(postId, cleanText);
      setState((prev) => ({
        ...prev,
        feedPosts: mergeRealtimeFeedComment(prev.feedPosts, postId, newComment),
      }));
    } catch (err) {
      // Rollback optimistic comment
      setState((prev) => ({
        ...prev,
        feedPosts: prev.feedPosts.map((p) =>
          p.id === postId
            ? { ...p, comments: p.comments.filter((c) => c.id !== tempId) }
            : p
        ),
      }));
      pushToast('error', 'No se pudo publicar tu comentario.');
      console.error('Error adding feed comment:', err);
    }
  };

  const handleCloneFeedPlan = (sourcePlan: LessonPlan) => {
    const cloned = clonePlanFromFeed(sourcePlan, getTodayISO());
    setState((prev) => ({
      ...prev,
      plans: [cloned, ...prev.plans],
    }));
    setActivePlan(cloned);
    if (authUser) {
      void savePlanToTurso(cloned).catch(() => {});
    }
  };

  const handleUpdateProfile = async (nextProfile: TeacherProfile) => {
    if (!authUser) {
      setState((prev) => ({ ...prev, profile: nextProfile }));
      return;
    }
    const { user } = await updateMyProfile({
      name: nextProfile.name,
      handle: nextProfile.handle,
      roleTitle: nextProfile.roleTitle,
      institution: nextProfile.institution,
      institutionSubtitle: nextProfile.institutionSubtitle ?? '',
      city: nextProfile.city,
      specialty: nextProfile.specialty,
      bio: nextProfile.bio,
      avatarColor: nextProfile.avatarColor,
      avatarUrl: nextProfile.avatarUrl ?? null,
      institutionLogoUrl: nextProfile.institutionLogoUrl ?? null,
      institutionAccentColor: nextProfile.institutionAccentColor || '#0F0F0F',
    });
    setAuthUser(user);
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        id: user.id,
        name: user.name,
        handle: user.handle,
        roleTitle: user.roleTitle,
        institution: user.institution,
        institutionSubtitle: user.institutionSubtitle || '',
        city: user.city,
        specialty: user.specialty,
        bio: user.bio,
        avatarInitials: user.avatarInitials,
        avatarColor: user.avatarColor,
        avatarUrl: user.avatarUrl || null,
        institutionLogoUrl: user.institutionLogoUrl || null,
        institutionAccentColor: user.institutionAccentColor || '#0F0F0F',
        referralCode: user.referralCode || prev.profile.referralCode,
        levelsTaught: nextProfile.levelsTaught,
      },
    }));
    pushToast('success', 'Cambios guardados en tu perfil.');
  };

  const handleTogglePlanPublic = (planId: string) => {
    const existing = state.plans.find((p) => p.id === planId);
    if (!existing) return;
    const toggled: LessonPlan = { ...existing, isPublic: !existing.isPublic };
    setState((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === planId ? toggled : p)),
    }));
    if (authUser) {
      void savePlanToTurso(toggled).catch(() => {});
    }
  };

  const handleSendFriendRequest = async (targetUserId: string) => {
    if (!authUser) return;
    await sendFriendRequest(targetUserId);
    await refreshFriends();
    pushToast('success', 'Solicitud de amistad enviada.');
  };

  const handleRespondFriendRequest = async (
    targetUserId: string,
    action: 'accept' | 'decline'
  ) => {
    if (!authUser) return;
    setNotifications((prev) => ({
      ...prev,
      pendingFriendRequests: removePendingFriendRequest(prev.pendingFriendRequests, targetUserId),
    }));
    try {
      await respondToFriendRequest(targetUserId, action);
      await Promise.all([refreshFriends(), refreshNotifications()]);
      pushToast(
        action === 'accept' ? 'success' : 'info',
        action === 'accept' ? 'Solicitud aceptada. ¡Ahora son amigos!' : 'Solicitud rechazada.'
      );
    } catch (err) {
      await refreshNotifications();
      pushToast(
        'error',
        err instanceof Error ? err.message : 'No se pudo procesar la solicitud.'
      );
    }
  };

  const handleRemoveFriend = async (targetUserId: string) => {
    if (!authUser) return;
    await removeOrCancelFriend(targetUserId);
    await refreshFriends();
    pushToast('info', 'Relación actualizada.');
  };

  const handleToggleFollow = useCallback(
    async (targetUserId: string) => {
      if (!authUser || targetUserId === authUser.id) return;
      const currentlyFollowing = (state.followingIds ?? []).includes(targetUserId);
      const nextFollowing = !currentlyFollowing;

      setState((prev) => ({
        ...prev,
        followingIds: applyFollowToggleToIds(prev.followingIds ?? [], targetUserId, nextFollowing),
        feedPosts: prev.feedPosts.map((p) =>
          p.authorId === targetUserId
            ? {
                ...p,
                authorIsFollowing: nextFollowing,
                authorFollowersCount: Math.max(
                  0,
                  (p.authorFollowersCount ?? 0) + (nextFollowing ? 1 : -1)
                ),
              }
            : p
        ),
      }));

      try {
        const res = nextFollowing
          ? await followUser(targetUserId)
          : await unfollowUser(targetUserId);
        setState((prev) => ({
          ...prev,
          followingIds: applyFollowToggleToIds(prev.followingIds ?? [], targetUserId, res.following),
          feedPosts: prev.feedPosts.map((p) =>
            p.authorId === targetUserId
              ? {
                  ...p,
                  authorIsFollowing: res.following,
                  authorFollowersCount: res.followersCount,
                }
              : p
          ),
        }));
        await refreshFollows();
        pushToast(
          res.following ? 'success' : 'info',
          res.following
            ? 'Ahora sigues a este creador de planificaciones.'
            : 'Dejaste de seguir a este creador.'
        );
      } catch (err) {
        await refreshFollows();
        pushToast('error', err instanceof Error ? err.message : 'No se pudo actualizar el seguimiento.');
      }
    },
    [authUser, pushToast, refreshFollows, state.followingIds]
  );

  const handleCreateCollabRoom = (
    title: string,
    collaboratorIds: string[],
    initialPlan?: LessonPlan,
    options?: { openInPlanner?: boolean }
  ) => {
    const basePlan = initialPlan
      ? { ...initialPlan, title }
      : { ...createBlankPlan(state.templates[0], state.courses[0], false), title };
    const localRoom: CollabRoom = {
      id: `room-${Date.now()}`,
      ownerId: authUser?.id || state.profile.id,
      title,
      updatedAt: 'Ahora',
      lastActivity: `${getDisplayFirstName(state.profile.name)} creó la sala`,
      collaboratorIds: [],
      plan: basePlan,
      messages: [],
    };
    setState((prev) => ({ ...prev, collabRooms: [localRoom, ...prev.collabRooms] }));
    setActiveCollabRoomId(localRoom.id);
    if (options?.openInPlanner) {
      setPlannerCollabRoomId(localRoom.id);
    }

    if (authUser && isOnline) {
      void createCollabRoomInCloud({
        title,
        plan: localRoom.plan,
        collaboratorIds,
      })
        .then(({ room: remoteRoom, pendingInvites }) => {
          setState((prev) => ({
            ...prev,
            collabRooms: prev.collabRooms.map((r) => {
              if (r.id !== localRoom.id) return r;
              // Preserve any local edits typed while the room creation POST was in flight
              const editedDuringCreate =
                JSON.stringify(r.plan) !== JSON.stringify(localRoom.plan);
              return editedDuringCreate ? { ...remoteRoom, plan: r.plan } : remoteRoom;
            }),
          }));
          setActiveCollabRoomId((curr) => (curr === localRoom.id ? remoteRoom.id : curr));
          setPlannerCollabRoomId((curr) => (curr === localRoom.id ? remoteRoom.id : curr));
          if (remoteRoom.updatedAt) {
            roomLiveCursorRef.current[remoteRoom.id] = remoteRoom.updatedAt;
          }
          if (pendingInvites && pendingInvites.length > 0) {
            setNotifications((prev) => ({
              ...prev,
              outgoingCollabInvites: pendingInvites.reduce(
                (acc, inv) => mergeCollabInvitation(acc, inv),
                prev.outgoingCollabInvites
              ),
            }));
            pushToast(
              'success',
              `Sala creada. Se ${
                pendingInvites.length === 1
                  ? 'envió 1 invitación'
                  : `enviaron ${pendingInvites.length} invitaciones`
              } para colaborar en tiempo real.`
            );
          } else {
            pushToast('success', 'Sala colaborativa creada y sincronizada.');
          }
        })
        .catch((err) => {
          // Remove phantom unsynced room when server rejects creation (e.g. 403 tier check / 400 validation)
          setState((prev) => ({
            ...prev,
            collabRooms: prev.collabRooms.filter((r) => r.id !== localRoom.id),
          }));
          setActiveCollabRoomId((curr) =>
            curr === localRoom.id ? latestStateRef.current.collabRooms.find((r) => r.id !== localRoom.id)?.id ?? '' : curr
          );
          setPlannerCollabRoomId((curr) => (curr === localRoom.id ? null : curr));
          pushToast(
            'error',
            err instanceof Error
              ? err.message
              : 'No se pudo crear la sala colaborativa en la nube. Intenta nuevamente.'
          );
        });
    }
  };

  const handleDeleteCollabRoom = async (roomId: string) => {
    if (!authUser) return;
    if (roomId.startsWith('room-')) {
      setState((prev) => ({
        ...prev,
        collabRooms: prev.collabRooms.filter((r) => r.id !== roomId),
      }));
      setActiveCollabRoomId((curr) => (curr === roomId ? '' : curr));
      setPlannerCollabRoomId((curr) => (curr === roomId ? null : curr));
      return;
    }
    try {
      await deleteCollabRoomFromCloud(roomId);
      delete roomLiveCursorRef.current[roomId];
      delete pendingCollabPatchRef.current[roomId];
      delete inFlightCollabFieldsRef.current[roomId];
      setState((prev) => {
        const remaining = prev.collabRooms.filter((r) => r.id !== roomId);
        return { ...prev, collabRooms: remaining };
      });
      setActiveCollabRoomId((curr) =>
        curr === roomId
          ? latestStateRef.current.collabRooms.find((r) => r.id !== roomId)?.id ?? ''
          : curr
      );
      setPlannerCollabRoomId((curr) => (curr === roomId ? null : curr));
      pushToast('info', 'Sala colaborativa eliminada.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'No se pudo eliminar la sala colaborativa.'
      );
    }
  };

  const handleInviteToCollabRoom = async (roomId: string, friendId: string) => {
    if (!authUser || !isOnline || roomId.startsWith('room-')) {
      pushToast('warning', 'Espera a que la sala sincronice con la nube para invitar colegas.');
      return;
    }
    try {
      const res = await sendCollabInvitation(roomId, friendId);
      if (res.alreadyPending) {
        pushToast('info', 'Ya existe una invitación pendiente para esta persona en esta sala.');
        return;
      }
      if (res.invitation) {
        setNotifications((prev) => ({
          ...prev,
          outgoingCollabInvites: mergeCollabInvitation(prev.outgoingCollabInvites, res.invitation!),
        }));
      }
      pushToast('success', 'Invitación a colaborar enviada en tiempo real.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo enviar la invitación.');
    }
  };

  const handleRespondCollabInvite = async (
    invitationId: string,
    action: 'accept' | 'decline',
    options?: { openRoom?: boolean }
  ) => {
    if (!authUser) return;
    try {
      const res = await respondToCollabInvitation(invitationId, action);
      setNotifications((prev) => ({
        ...prev,
        pendingCollabInvites: removeCollabInvitation(prev.pendingCollabInvites, invitationId),
      }));
      if (action === 'accept') {
        await Promise.all([refreshCollabRooms(), refreshNotifications()]);
        pushToast('success', `Te uniste a la sala "${res.roomTitle || 'colaborativa'}".`);
        if (options?.openRoom) {
          setActiveCollabRoomId(res.roomId);
          setShowAlertsMenu(false);
          if (activeTab === 'planner' && canAccessTab(state.subscriptionTier, 'collaborate')) {
            setPlannerCollabRoomId(res.roomId);
          } else {
            navigateToTab('collaborate');
          }
        }
      } else {
        await refreshNotifications();
        pushToast('info', 'Invitación rechazada.');
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo procesar la invitación.');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!authUser) return;
    setNotifications((prev) => ({
      ...prev,
      recentActivity: markAllRecentRead(prev.recentActivity),
    }));
    try {
      await markNotificationsAsRead();
    } catch {
      // ignore transient error
    }
  };

  const handleStartCollabWithFriend = (friendId: string) => {
    const existing = state.collabRooms.find((r) => r.collaboratorIds.includes(friendId));
    if (existing) {
      setActiveCollabRoomId(existing.id);
      navigateToTab('collaborate');
      return;
    }
    const friend = state.friends.find((f) => f.id === friendId);
    const title = friend
      ? `Planificación con ${getDisplayFirstName(friend.name)}`
      : 'Nueva sala colaborativa';
    handleCreateCollabRoom(title, [friendId]);
    navigateToTab('collaborate');
  };

  const handleUpdateCollabRoomPlan = (
    roomId: string,
    updatedPlan: LessonPlan,
    sectionChanged: string,
    changedFields?: Partial<LessonPlan>,
    options?: { createSnapshot?: boolean; snapshotLabel?: string }
  ) => {
    const existingRoom = state.collabRooms.find((r) => r.id === roomId);
    const roomTitle = existingRoom?.title || updatedPlan.title || 'Sala colaborativa';
    let computedDelta: Partial<LessonPlan> = changedFields ?? {};
    if (!changedFields && existingRoom) {
      const diff: Record<string, unknown> = {};
      for (const key of Object.keys(updatedPlan) as Array<keyof LessonPlan>) {
        if (JSON.stringify(existingRoom.plan[key]) !== JSON.stringify(updatedPlan[key])) {
          diff[key] = updatedPlan[key];
        }
      }
      computedDelta = diff as Partial<LessonPlan>;
    }
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((r) => {
        if (r.id !== roomId) return r;
        return {
          ...r,
          plan: updatedPlan,
          updatedAt: 'Ahora',
          lastActivity: `${getDisplayFirstName(prev.profile.name)} editó ${sectionChanged}`,
        };
      }),
    }));

    if (authUser && !roomId.startsWith('room-')) {
      if (!isOnline) {
        queueOfflineMutation({
          id: `mut-collab-${Date.now()}`,
          kind: 'save_collab_plan',
          entityId: roomId,
          payload: {
            title: roomTitle,
            plan: updatedPlan,
            changedFields: computedDelta,
            sectionChanged,
          },
          label: `Sala colaborativa (${sectionChanged})`,
          queuedAt: new Date().toISOString(),
        });
        return;
      }

      const existingPending = pendingCollabPatchRef.current[roomId];
      pendingCollabPatchRef.current[roomId] = {
        fields: {
          ...(existingPending?.fields ?? {}),
          ...computedDelta,
        },
        sectionChanged,
      };

      if (collabDebounceRef.current[roomId]) {
        window.clearTimeout(collabDebounceRef.current[roomId]);
      }
      const flushDelay = options?.createSnapshot ? 40 : 280;
      collabDebounceRef.current[roomId] = window.setTimeout(() => {
        const queued = pendingCollabPatchRef.current[roomId];
        delete pendingCollabPatchRef.current[roomId];
        const hasDelta = queued && Object.keys(queued.fields).length > 0;
        const sentKeys = hasDelta
          ? Object.keys(queued.fields)
          : Object.keys(computedDelta);
        if (!inFlightCollabFieldsRef.current[roomId]) {
          inFlightCollabFieldsRef.current[roomId] = new Set();
        }
        for (const k of sentKeys) {
          inFlightCollabFieldsRef.current[roomId].add(k);
        }

        void updateCollabRoomInCloud(
          roomId,
          hasDelta
            ? {
                changedFields: queued.fields,
                sectionChanged: queued.sectionChanged,
                createSnapshot: options?.createSnapshot,
                snapshotLabel: options?.snapshotLabel,
              }
            : {
                plan: updatedPlan,
                sectionChanged,
                createSnapshot: options?.createSnapshot,
                snapshotLabel: options?.snapshotLabel,
              }
        )
          .then((res) => {
            if (res?.updatedAt) {
              roomLiveCursorRef.current[roomId] = res.updatedAt;
            }
          })
          .catch(() => {
            queueOfflineMutation({
              id: `mut-collab-${Date.now()}`,
              kind: 'save_collab_plan',
              entityId: roomId,
              payload: {
                title: roomTitle,
                plan: updatedPlan,
                changedFields: queued?.fields ?? computedDelta,
                sectionChanged: queued?.sectionChanged ?? sectionChanged,
              },
              label: `Sala colaborativa (${sectionChanged})`,
              queuedAt: new Date().toISOString(),
            });
          })
          .finally(() => {
            const setForRoom = inFlightCollabFieldsRef.current[roomId];
            if (setForRoom) {
              for (const k of sentKeys) {
                setForRoom.delete(k);
              }
            }
          });
      }, flushDelay);
    }
  };

  const handleSaveVersionCheckpoint = async (roomId: string, label: string) => {
    if (!authUser || roomId.startsWith('room-')) return;
    try {
      const version = await createCollabVersionInCloud(roomId, { label });
      setRoomVersionsByRoom((prev) => ({
        ...prev,
        [roomId]: [version, ...(prev[roomId] ?? []).filter((v) => v.id !== version.id)].slice(0, 40),
      }));
      pushToast('success', 'Punto de versión guardado en el historial.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'No se pudo guardar el punto de versión.'
      );
    }
  };

  const handleRestoreCollabVersion = async (roomId: string, versionId: string) => {
    if (!authUser || roomId.startsWith('room-')) return;
    try {
      const result = await restoreCollabVersionInCloud(roomId, versionId);
      setState((prev) => ({
        ...prev,
        collabRooms: prev.collabRooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                plan: result.plan,
                updatedAt: 'Ahora',
                lastActivity: `${getDisplayFirstName(prev.profile.name)} restauró una versión`,
              }
            : r
        ),
      }));
      setRoomVersionsByRoom((prev) => ({
        ...prev,
        [roomId]: [
          result.safetyVersion,
          ...(prev[roomId] ?? []).filter((v) => v.id !== result.safetyVersion.id),
        ].slice(0, 40),
      }));
      pushToast('success', 'Versión restaurada (se guardó copia de respaldo del estado previo).');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'No se pudo restaurar la versión.'
      );
    }
  };

  const handleAddSectionComment = async (
    roomId: string,
    sectionKey: CollabSectionKey,
    text: string
  ) => {
    if (!authUser || roomId.startsWith('room-')) return;
    try {
      const comment = await createCollabSectionCommentInCloud(roomId, sectionKey, text);
      setRoomCommentsByRoom((prev) => ({
        ...prev,
        [roomId]: upsertSectionComment(prev[roomId] ?? [], comment),
      }));
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'No se pudo guardar la nota de revisión.'
      );
    }
  };

  const handleToggleResolveSectionComment = async (
    roomId: string,
    commentId: string,
    nextResolved: boolean
  ) => {
    if (!authUser || roomId.startsWith('room-')) return;
    try {
      const updated = await toggleResolveCollabSectionCommentInCloud(
        roomId,
        commentId,
        nextResolved
      );
      setRoomCommentsByRoom((prev) => ({
        ...prev,
        [roomId]: upsertSectionComment(prev[roomId] ?? [], updated),
      }));
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'No se pudo actualizar la nota.'
      );
    }
  };

  const handleDeleteSectionComment = async (roomId: string, commentId: string) => {
    if (!authUser || roomId.startsWith('room-')) return;
    try {
      await deleteCollabSectionCommentFromCloud(roomId, commentId);
      setRoomCommentsByRoom((prev) => ({
        ...prev,
        [roomId]: removeSectionComment(prev[roomId] ?? [], commentId),
      }));
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'No se pudo eliminar la nota.'
      );
    }
  };

  const handleCreateCollection = async (payload: {
    name: string;
    description: string;
    department: string;
    levelScope: string;
    semester: string;
    color: string;
    planIds: string[];
    roomIds: string[];
    sharedWithIds: string[];
  }) => {
    try {
      const created = await createCollectionInCloud(payload);
      setCollections((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      setActiveCollectionId(created.id);
      pushToast('success', `Carpeta "${created.name}" creada.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo crear la carpeta.');
    }
  };

  const handleUpdateCollection = async (
    collectionId: string,
    payload: {
      name: string;
      description: string;
      department: string;
      levelScope: string;
      semester: string;
      color: string;
      planIds: string[];
      roomIds: string[];
      sharedWithIds: string[];
    }
  ) => {
    try {
      const updated = await updateCollectionInCloud(collectionId, payload);
      setCollections((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      pushToast('success', `Carpeta "${updated.name}" actualizada.`);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo actualizar la carpeta.');
    }
  };

  const handleDeleteCollection = async (collectionId: string) => {
    try {
      await deleteCollectionFromCloud(collectionId);
      setCollections((prev) => prev.filter((c) => c.id !== collectionId));
      setActiveCollectionId((curr) => (curr === collectionId ? null : curr));
      pushToast('info', 'Carpeta eliminada.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo eliminar la carpeta.');
    }
  };

  const handleCloneCollection = async (collectionId: string): Promise<number> => {
    try {
      const clonedPlans = await cloneCollectionPlansFromCloud(collectionId);
      if (clonedPlans.length > 0) {
        setState((prev) => ({
          ...prev,
          plans: [...clonedPlans, ...prev.plans],
        }));
        pushToast(
          'success',
          `${clonedPlans.length} ${clonedPlans.length === 1 ? 'planificación clonada' : 'planificaciones clonadas'} a tu biblioteca.`
        );
      }
      return clonedPlans.length;
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'No se pudo clonar el paquete.');
      return 0;
    }
  };

  const handleToggleCollabRoomMember = (roomId: string, friendId: string) => {
    const existingRoom = state.collabRooms.find((r) => r.id === roomId);
    const nextMembers = existingRoom
      ? existingRoom.collaboratorIds.includes(friendId)
        ? existingRoom.collaboratorIds.filter((id) => id !== friendId)
        : [...existingRoom.collaboratorIds, friendId]
      : null;
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((r) => {
        if (r.id !== roomId) return r;
        const exists = r.collaboratorIds.includes(friendId);
        const updated = exists
          ? r.collaboratorIds.filter((id) => id !== friendId)
          : [...r.collaboratorIds, friendId];
        return {
          ...r,
          collaboratorIds: updated,
        };
      }),
    }));
    if (authUser && isOnline && nextMembers) {
      void updateCollabRoomInCloud(roomId, { collaboratorIds: nextMembers }).catch(() => {});
    }
  };

  const handleSendCollabMessage = (
    roomId: string,
    text: string,
    sectionTag?: string,
    replyTo?: { id: string; author: string; snippet: string } | null
  ) => {
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      collabRooms: appendCollabMessage(
        prev.collabRooms,
        roomId,
        prev.profile,
        text,
        sectionTag,
        'Ahora',
        replyTo,
        tempId
      ),
    }));
    if (authUser && isOnline && !roomId.startsWith('room-')) {
      void sendCollabMessageToCloud(roomId, text, sectionTag, replyTo?.id)
        .then((savedMessage) => {
          delete roomLiveCursorRef.current[roomId];
          setState((prev) => ({
            ...prev,
            collabRooms: prev.collabRooms.map((room) =>
              room.id === roomId
                ? {
                    ...room,
                    messages: room.messages.map((m) => (m.id === tempId ? savedMessage : m)),
                  }
                : room
            ),
          }));
        })
        .catch(() => {
          pushToast('warning', 'No pudimos sincronizar este mensaje con la nube.');
        });
    }
  };

  const handleTogglePinCollabMessage = (roomId: string, messageId: string) => {
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((room) =>
        room.id === roomId
          ? {
              ...room,
              messages: room.messages.map((m) =>
                m.id === messageId ? { ...m, isPinned: !m.isPinned } : m
              ),
            }
          : room
      ),
    }));
    if (authUser && isOnline && !roomId.startsWith('room-') && !messageId.startsWith('tmp-')) {
      void togglePinCollabMessageInCloud(roomId, messageId)
        .then(({ isPinned }) => {
          delete roomLiveCursorRef.current[roomId];
          setState((prev) => ({
            ...prev,
            collabRooms: prev.collabRooms.map((room) =>
              room.id === roomId
                ? {
                    ...room,
                    messages: room.messages.map((m) =>
                      m.id === messageId ? { ...m, isPinned } : m
                    ),
                  }
                : room
            ),
          }));
        })
        .catch(() => {});
    }
  };

  const handleToggleReactCollabMessage = (
    roomId: string,
    messageId: string,
    emoji: CollabReactionEmoji
  ) => {
    const myId = state.profile.id;
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((room) =>
        room.id === roomId
          ? {
              ...room,
              messages: room.messages.map((m) =>
                m.id === messageId
                  ? { ...m, reactions: toggleMessageReaction(m.reactions, emoji, myId) }
                  : m
              ),
            }
          : room
      ),
    }));
    if (authUser && isOnline && !roomId.startsWith('room-') && !messageId.startsWith('tmp-')) {
      void toggleReactCollabMessageInCloud(roomId, messageId, emoji)
        .then(({ reactions }) => {
          delete roomLiveCursorRef.current[roomId];
          setState((prev) => ({
            ...prev,
            collabRooms: prev.collabRooms.map((room) =>
              room.id === roomId
                ? {
                    ...room,
                    messages: room.messages.map((m) =>
                      m.id === messageId ? { ...m, reactions } : m
                    ),
                  }
                : room
            ),
          }));
        })
        .catch(() => {});
    }
  };

  const handleDeleteCollabMessage = (roomId: string, messageId: string) => {
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((room) =>
        room.id === roomId
          ? { ...room, messages: room.messages.filter((m) => m.id !== messageId) }
          : room
      ),
    }));
    if (authUser && isOnline && !roomId.startsWith('room-') && !messageId.startsWith('tmp-')) {
      void deleteCollabMessageFromCloud(roomId, messageId)
        .then(() => {
          delete roomLiveCursorRef.current[roomId];
        })
        .catch(() => {});
    }
  };

  const handleSyncCollabRoom = useCallback(
    async (roomId: string, options?: { skipPlanOverwrite?: boolean }) => {
      if (!authUser || !isOnline || roomId.startsWith('room-')) return;
      try {
        const since = roomLiveCursorRef.current[roomId];
        const live = await fetchCollabRoomLiveFromCloud(roomId, {
          since,
          includePlan: !options?.skipPlanOverwrite,
        });

        if (Array.isArray(live.presence)) {
          setRoomPresenceByRoom((prev) => ({ ...prev, [roomId]: live.presence }));
        }

        if (live.updatedAt) {
          roomLiveCursorRef.current[roomId] = live.updatedAt;
        }

        if (live.unchanged) return;

        if (Array.isArray(live.comments)) {
          setRoomCommentsByRoom((prev) => ({ ...prev, [roomId]: live.comments! }));
        }
        if (Array.isArray(live.versions)) {
          setRoomVersionsByRoom((prev) => ({ ...prev, [roomId]: live.versions! }));
        }

        const focusedField =
          locallyFocusedFieldRef.current.roomId === roomId
            ? locallyFocusedFieldRef.current.field
            : null;
        const protectedFields = new Set<string>([
          ...Object.keys(pendingCollabPatchRef.current[roomId]?.fields ?? {}),
          ...(inFlightCollabFieldsRef.current[roomId]
            ? Array.from(inFlightCollabFieldsRef.current[roomId])
            : []),
        ]);

        setState((prev) => ({
          ...prev,
          collabRooms: prev.collabRooms.map((room) => {
            if (room.id !== roomId) return room;
            // Authoritatively adopt remote messages (captures additions, reactions, pins, and deletions)
            // while keeping any in-flight optimistic tmp-* messages until their POST resolves.
            let nextMessages = room.messages;
            if (Array.isArray(live.messages)) {
              const pendingLocal = room.messages.filter(
                (m) =>
                  m.id.startsWith('tmp-') &&
                  !live.messages!.some(
                    (r) => r.senderId === m.senderId && r.text === m.text
                  )
              );
              nextMessages = [...live.messages, ...pendingLocal];
            }
            const nextPlan =
              !options?.skipPlanOverwrite && live.plan
                ? mergeRemoteCollabPlanSnapshot({
                    localPlan: room.plan,
                    remotePlan: live.plan,
                    locallyFocusedField: focusedField,
                    pendingLocalFields: protectedFields,
                  })
                : room.plan;
            return {
              ...room,
              title: live.title || room.title,
              collaboratorIds: Array.isArray(live.collaboratorIds)
                ? live.collaboratorIds
                : room.collaboratorIds,
              lastActivity: live.lastActivity || room.lastActivity,
              plan: nextPlan,
              messages: nextMessages,
            };
          }),
        }));
      } catch {
        // Silent background live-sync fallback
      }
    },
    [authUser, isOnline]
  );

  const handleSaveCollabCopy = (plan: LessonPlan) => {
    const copy = clonePlanFromFeed(plan, getTodayISO());
    setState((prev) => ({ ...prev, plans: [copy, ...prev.plans] }));
    persistPlanCloudOrQueue(copy, 'Copia guardada en tu biblioteca.');
  };

  const handleLaunchLiveCourtMode = useCallback(
    (plan: LessonPlan) => {
      if (caps.canUseLiveCourtMode || authUser?.systemRole === 'admin') {
        setCourtModePlan(plan);
        return;
      }
      pushToast('info', 'Modo Clase en Cancha está disponible en Plan Entrenador y PRO.');
      navigateToTab('pricing');
    },
    [authUser?.systemRole, caps.canUseLiveCourtMode, navigateToTab, pushToast]
  );

  const renderAppWorkspace = () => (
    <div data-workspace-root className="min-h-screen bg-[#FAFAFA] text-[#0F0F0F]">
      {/* Minimal Top Header (Compact 52px on Android/Mobile, 64px on Desktop) */}
      <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[52px] sm:h-16 max-w-[1320px] items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-8">
          <div className="flex items-baseline gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigateToTab('home')}
              className="flex items-center gap-2.5 text-left focus-visible:outline-2 rounded-lg min-w-0"
            >
              <BrandLogo size="sm" />
              <h1 className="font-display text-lg sm:text-[26px] font-bold sm:font-semibold tracking-tight text-[#0F0F0F] truncate">
                {state.roleMode === 'entrenador' && activeTab === 'courses'
                  ? 'Planteles'
                  : TAB_TITLES[activeTab]}
              </h1>
            </button>
            <span
              data-testid="app-beta-badge"
              className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#3B5200] shrink-0"
              title="PlanEFIcador Beta — Chile"
            >
              BETA
            </span>
            <span className="hidden sm:inline font-display text-base font-normal text-[#808080] whitespace-nowrap">
              {formatShortSpanishDate(todayISO)}
            </span>
            {state.roleMode === 'estudiante' && (
              <span className="hidden md:inline rounded-full bg-[#C7FF2E] px-2.5 py-0.5 text-[11px] font-semibold text-[#0F0F0F] whitespace-nowrap">
                Modo Estudiante
              </span>
            )}
            {state.roleMode === 'entrenador' && (
              <span className="hidden md:inline rounded-full bg-[#0F0F0F] px-2.5 py-0.5 text-[11px] font-semibold text-[#C7FF2E] whitespace-nowrap">
                Modo Entrenador
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {(!isOnline || offlineQueue.length > 0) && (
              <button
                type="button"
                onClick={() => void replayOfflineQueue()}
                disabled={!isOnline || syncingQueue}
                title={
                  !isOnline
                    ? 'Trabajando sin conexión en cancha'
                    : 'Sincronizar cambios pendientes ahora'
                }
                className={`inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-full px-2.5 sm:px-3 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  !isOnline
                    ? 'bg-[#FFF9E6] text-[#7A5200]'
                    : 'bg-[#F4F4F4] text-[#2E2E2E] hover:bg-[#F2FFCC]'
                }`}
              >
                {!isOnline ? (
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingQueue ? 'animate-spin' : ''}`} aria-hidden="true" />
                )}
                <span className="hidden sm:inline">
                  {!isOnline
                    ? `Sin conexión${offlineQueue.length > 0 ? ` (${offlineQueue.length})` : ''}`
                    : syncingQueue
                    ? 'Sincronizando...'
                    : `Sincronizar (${offlineQueue.length})`}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="global-search-trigger"
              aria-label="Búsqueda rápida (Ctrl+K)"
              title="Búsqueda global rápida (Ctrl+K)"
              onClick={() => setGlobalSearchOpen(true)}
              className="inline-flex h-10 w-10 sm:h-9 sm:w-auto items-center justify-center sm:gap-1.5 rounded-full bg-[#F4F4F4] sm:px-3 text-xs font-medium text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F] transition-colors whitespace-nowrap"
            >
              <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Buscar</span>
              <kbd className="hidden lg:inline rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#808080] border border-[#E5E5E5]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              data-testid="theme-mode-toggle"
              aria-label={themeMode === 'dark' ? 'Cambiar a modo claro editorial' : 'Cambiar a modo oscuro nocturno'}
              title={themeMode === 'dark' ? 'Modo claro editorial' : 'Modo oscuro nocturno'}
              onClick={toggleThemeMode}
              className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F] transition-colors"
            >
              {themeMode === 'dark' ? (
                <Sun className="h-4 w-4 text-[#C7FF2E]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-testid="section-guide-trigger"
              aria-label="Explicación de esta sección"
              title="Cómo funciona esta sección"
              onClick={() => setActiveFeatureGuide({ tab: activeTab, isFirstVisit: false })}
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F] transition-colors"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="header-plan-badge"
              onClick={() => navigateToTab('pricing')}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                state.subscriptionTier === 'pro'
                  ? 'bg-[#0F0F0F] text-[#C7FF2E] hover:bg-black'
                  : state.subscriptionTier === 'coach'
                  ? 'bg-[#C7FF2E] text-[#0F0F0F] hover:bg-[#B8F01D]'
                  : state.subscriptionTier === 'plus'
                  ? 'bg-[#2E2E2E] text-white hover:bg-[#0F0F0F]'
                  : 'bg-[#F4F4F4] text-[#0F0F0F] hover:bg-[#E5E5E5]'
              }`}
            >
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{getTierBadgeLabel(state.subscriptionTier)}</span>
            </button>

            {caps.canUseCalendar && nearestReminder && (
              <button
                type="button"
                onClick={() => navigateToTab('calendar')}
                className="hidden lg:inline-flex items-center gap-1.5 rounded-xl bg-[#FCEEEC] px-3.5 py-2 text-xs font-medium text-[#B84A47] hover:bg-[#FADFD9] transition-colors whitespace-nowrap"
              >
                <span className="max-w-[160px] truncate">{nearestReminder.event.title}</span>
                <span className="font-mono font-semibold tabular-nums">
                  {nearestReminder.daysUntil === 0
                    ? '· Hoy'
                    : nearestReminder.daysUntil === 1
                    ? '· Mañana'
                    : `· en ${nearestReminder.daysUntil}d`}
                </span>
              </button>
            )}

            {/* Quick Suggestions & Bug Report Trigger (Desktop/Tablet; lives in More Sheet & Profile Menu on Mobile) */}
            <button
              type="button"
              data-testid="header-feedback-btn"
              onClick={() => {
                setShowProfileMenu(false);
                setShowAlertsMenu(false);
                setShowFeedbackModal(true);
              }}
              aria-label="Enviar sugerencia o notificar error"
              title="Enviar sugerencia o notificar un error"
              className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F4F4] text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F] transition-colors shrink-0"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            </button>

            {/* Real-Time Notifications Bell (Friend Requests, Collab Invites, Mentions, Folders & Reminders) */}
            <NotificationsBell
              open={showAlertsMenu}
              onToggle={() => {
                setShowAlertsMenu((prev) => !prev);
                setShowProfileMenu(false);
              }}
              onClose={() => setShowAlertsMenu(false)}
              containerRef={alertsMenuRef}
              pendingFriendRequests={notifications.pendingFriendRequests}
              pendingCollabInvites={notifications.pendingCollabInvites}
              recentActivity={notifications.recentActivity}
              canUseCalendar={caps.canUseCalendar}
              canUseCollaborate={
                canAccessTab(state.subscriptionTier, 'collaborate') ||
                authUser?.systemRole === 'admin' ||
                state.collabRooms.length > 0 ||
                notifications.pendingCollabInvites.length > 0
              }
              upcomingReminders={upcomingReminders}
              billingAlerts={clientBillingAlerts}
              onRespondFriendRequest={handleRespondFriendRequest}
              onRespondCollabInvite={handleRespondCollabInvite}
              onMarkAllRead={handleMarkAllNotificationsRead}
              onOpenCalendar={() => navigateToTab('calendar')}
              onOpenCourseBilling={(courseId) => {
                setSelectedCourseId(courseId);
                setCoursesInitialTab('coach_hub');
                navigateToTab('courses');
              }}
              onOpenCollaborateRoom={(roomId, focusSection) => {
                setActiveCollabRoomId(roomId);
                if (focusSection) {
                  setCollabFocusSectionSignal(focusSection);
                }
                navigateToTab('collaborate');
              }}
              onOpenCollection={(collectionId) => {
                setActiveCollectionId(collectionId);
                navigateToTab('plans');
              }}
              onOpenFeed={() => navigateToTab('feed')}
            />

            {/* Profile Dropdown */}
            <div className="relative" ref={profileMenuRef}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                aria-label="Menú de perfil y modos"
                aria-expanded={showProfileMenu}
                onClick={() => {
                  setShowProfileMenu((prev) => !prev);
                  setShowAlertsMenu(false);
                }}
                className="rounded-full hover:opacity-90 transition-opacity focus-visible:outline-2"
              >
                <UserAvatar
                  name={state.profile.name}
                  initials={state.profile.avatarInitials}
                  color={state.profile.avatarColor}
                  avatarUrl={state.profile.avatarUrl}
                  size="md"
                />
              </motion.button>

              <AnimatePresence>
                {showProfileMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: ROUTE_EASE }}
                    className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-24px)] max-h-[calc(100vh-88px)] overflow-y-auto rounded-3xl border border-[#E5E5E5] bg-white p-3 shadow-[0_16px_44px_rgba(17,18,20,0.14)] z-50"
                  >
                    <div className="px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold text-[#0F0F0F] truncate">
                          {state.profile.name}
                        </p>
                        {authUser?.systemRole === 'admin' && (
                          <span className="rounded-full bg-[#0F0F0F] px-2 py-0.5 font-mono text-[10px] font-bold text-[#C7FF2E] shrink-0">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#808080] truncate">
                        {authUser?.email || state.profile.handle}
                      </p>
                    </div>

                    <div className="px-2 pt-2 pb-1">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#808080]">
                        Modo de trabajo
                      </p>
                      <div className="rounded-2xl bg-[#F4F4F4] p-1 grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => handleSetRoleMode('docente')}
                          className={`rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                            state.roleMode === 'docente'
                              ? 'bg-[#0F0F0F] text-white'
                              : 'text-[#808080] hover:text-[#0F0F0F]'
                          }`}
                        >
                          Docente
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetRoleMode('estudiante')}
                          className={`rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                            state.roleMode === 'estudiante'
                              ? 'bg-[#0F0F0F] text-white'
                              : 'text-[#808080] hover:text-[#0F0F0F]'
                          }`}
                        >
                          Estudiante
                        </button>
                        <button
                          type="button"
                          disabled={!caps.canUseCoachMode}
                          title={
                            caps.canUseCoachMode
                              ? 'Activar modo Entrenador'
                              : 'Requiere Plan Entrenador o PRO'
                          }
                          onClick={() => handleSetRoleMode('entrenador')}
                          className={`inline-flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                            state.roleMode === 'entrenador'
                              ? 'bg-[#0F0F0F] text-[#C7FF2E]'
                              : !caps.canUseCoachMode
                              ? 'text-[#808080] cursor-not-allowed'
                              : 'text-[#808080] hover:text-[#0F0F0F]'
                          }`}
                        >
                          {!caps.canUseCoachMode && (
                            <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>Entrenador</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('pricing');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <Crown className="h-4 w-4 text-[#2E2E2E]" aria-hidden="true" />
                        Planes y canjear código
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('profile');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <User className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Mi perfil público
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartNewPlan()}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <FilePlus2 className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Nueva planificación
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('plans');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <FolderOpen className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Biblioteca ({state.plans.length + state.collabRooms.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('annual');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <CalendarRange className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Planificación anual ({state.annualUnits.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('curriculum');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <BookOpen className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Bases y Buscador OA
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('courses');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <span className="flex items-center gap-3">
                          <GraduationCap className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                          {state.roleMode === 'entrenador' ? 'Planteles y Tests' : 'Mis cursos y nóminas'}
                        </span>
                      </button>
                      {authUser?.systemRole === 'admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            navigateToTab('admin');
                            setShowProfileMenu(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-semibold text-[#3B5200] bg-[#F2FFCC] hover:bg-[#C7FF2E] hover:text-[#0F0F0F] transition-colors"
                        >
                          <ShieldCheck className="h-4 w-4 text-current" aria-hidden="true" />
                          Panel Admin (cuentas y keys)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate(CHANGE_PASSWORD_ROUTE);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <KeyRound className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Cambiar contraseña
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          setShowQuickAccessEditor(true);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <SlidersHorizontal className="h-4 w-4 text-[#3B5200]" aria-hidden="true" />
                        Editar accesos rápidos
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          setShowFeedbackModal(true);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <MessageSquarePlus className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Sugerencias o reportar error
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          setShowTutorialsHub(true);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#0F0F0F] hover:bg-[#F4F4F4]"
                      >
                        <Compass className="h-4 w-4 text-[#808080]" aria-hidden="true" />
                        Tutoriales de uso
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-semibold text-[#B84A47] hover:bg-[#FCEEEC]"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Cerrar sesión
                      </button>
                    </div>

                    <div className="mt-2 border-t border-[#F4F4F4] pt-2.5 px-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#808080] mb-1.5 px-2">
                        <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Instalar en móvil o PC</span>
                      </div>
                      <PWAInstallButton />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1320px] px-3.5 pt-3 pb-24 sm:px-8 sm:pt-4 sm:pb-32">
        {/* Clear Offline-in-Court & Pending Sync Banner */}
        {(!isOnline || offlineQueue.length > 0) && (
          <div
            role="status"
            data-testid="offline-court-status-banner"
            className={`mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-4 py-2.5 text-xs ${
              !isOnline
                ? 'border-[#E5E5E5] bg-[#2E2E2E] text-white'
                : 'border-[#C7FF2E] bg-[#F2FFCC] text-[#0F0F0F]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {!isOnline ? (
                <CloudOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <RefreshCw
                  className={`h-4 w-4 shrink-0 ${syncingQueue ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              )}
              <p className="font-medium leading-snug">
                {!isOnline
                  ? `Modo sin conexión en cancha activo. Tus cambios en asistencia, notas, cronómetro y RPE se guardan en tu dispositivo${
                      offlineQueue.length > 0 ? ` (${offlineQueue.length} pendientes)` : ''
                    } y se sincronizarán al volver la señal.`
                  : syncingQueue
                  ? `Sincronizando ${offlineQueue.length} cambios guardados sin conexión...`
                  : `Tienes ${offlineQueue.length} ${
                      offlineQueue.length === 1 ? 'cambio guardado' : 'cambios guardados'
                    } sin conexión listos para subir a la nube.`}
              </p>
            </div>
            {isOnline && offlineQueue.length > 0 && (
              <button
                type="button"
                disabled={syncingQueue}
                onClick={() => void replayOfflineQueue()}
                className="min-h-[34px] shrink-0 rounded-full bg-[#0F0F0F] px-3.5 py-1 text-[11px] font-bold text-[#C7FF2E] hover:bg-[#2E2E2E] disabled:opacity-60 whitespace-nowrap"
              >
                {syncingQueue ? 'Sincronizando...' : 'Sincronizar ahora'}
              </button>
            )}
          </div>
        )}

        {/* Clean Contextual Sub-Bar for Planning Suite (Adapted dynamically by Profile) */}
        {isPlanningSubRoute && (
          <div className="mb-4 sm:mb-5 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar">
            <div className="inline-flex flex-nowrap items-center gap-1 rounded-full bg-[#F4F4F4] p-1">
              {profileAdaptation.planningSubTabs.map((subId) => {
                const label =
                  subId === 'planner'
                    ? profileAdaptation.isCoachFocus
                      ? 'Sesión'
                      : 'Editor'
                    : subId === 'plans'
                    ? `Biblioteca (${state.plans.length + state.collabRooms.length})`
                    : subId === 'annual'
                    ? profileAdaptation.isCoachFocus
                      ? `Plan de Temporada (${state.annualUnits.length})`
                      : `Plan Anual (${state.annualUnits.length})`
                    : 'Buscador OA';
                const active = activeTab === subId;
                return (
                  <button
                    key={subId}
                    type="button"
                    onClick={() => navigateToTab(subId)}
                    className={`min-h-[36px] rounded-full px-3.5 sm:px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#2E2E2E] text-white'
                        : 'text-[#525252] hover:text-[#0F0F0F]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: ROUTE_EASE }}
          >
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes location={location}>
              <Route
                index
                element={
                  <HomeView
                    plans={state.plans}
                    courses={state.courses}
                    events={state.events}
                    templates={state.templates}
                    roleMode={state.roleMode}
                    subscriptionTier={state.subscriptionTier}
                    isAdmin={authUser?.systemRole === 'admin'}
                    useCalendarDates={state.useCalendarDates}
                    quickAccessPrefs={quickAccessPrefs}
                    onOpenQuickAccessEditor={() => setShowQuickAccessEditor(true)}
                    onNavigate={navigateToTab}
                    onStartNewPlan={handleStartNewPlan}
                    onOpenPlan={handleOpenPlan}
                    onQuickAddEvent={handleAddEvent}
                    onSelectCourse={(courseId) => {
                      setSelectedCourseId(courseId);
                      navigateToTab('courses');
                    }}
                    onOpenPricing={() => navigateToTab('pricing')}
                    onLaunchLiveCourtMode={handleLaunchLiveCourtMode}
                  />
                }
              />
              <Route
                path="feed"
                element={
                  <FeedView
                    profile={state.profile}
                    plans={state.plans}
                    friends={state.friends}
                    followingIds={state.followingIds ?? []}
                    followersCount={(state.followers ?? []).length}
                    posts={state.feedPosts}
                    canUseCollaborate={caps.canUseCollaborate}
                    isAdmin={authUser?.systemRole === 'admin'}
                    onCreatePost={handleCreateFeedPost}
                    onDeletePost={handleDeleteFeedPost}
                    onRepostPost={handleRepostFeedPost}
                    onToggleLike={(postId) => void handleToggleFeedLike(postId)}
                    onAddComment={(postId, text) => void handleAddFeedComment(postId, text)}
                    onClonePlan={handleCloneFeedPlan}
                    onSendFriendRequest={handleSendFriendRequest}
                    onRespondFriendRequest={handleRespondFriendRequest}
                    onToggleFollow={handleToggleFollow}
                    onOpenProfile={() => navigateToTab('profile')}
                    onCreateFirstPlan={() => handleStartNewPlan()}
                    onStartCollabWithFriend={handleStartCollabWithFriend}
                    onApplyLiveFeedPosts={(livePosts) =>
                      setState((prev) => ({ ...prev, feedPosts: livePosts }))
                    }
                  />
                }
              />
              <Route
                path="planificador"
                element={
                  (() => {
                    const activePlannerRoom = plannerCollabRoomId
                      ? state.collabRooms.find((r) => r.id === plannerCollabRoomId) ?? null
                      : null;
                    return (
                      <PlannerView
                        activePlan={activePlan}
                        courses={state.courses}
                        annualUnits={state.annualUnits}
                        templates={state.templates}
                        roleMode={state.roleMode}
                        subscriptionTier={state.subscriptionTier}
                        institutionalBranding={institutionalBranding}
                        onSavePlan={handleSavePlan}
                        onCreateNewPlan={handleStartNewPlan}
                        onSaveTemplate={handleSaveTemplate}
                        onOpenCurriculumSearch={() => navigateToTab('curriculum')}
                        onOpenPricing={() => navigateToTab('pricing')}
                        onLaunchLiveCourtMode={handleLaunchLiveCourtMode}
                        onNotify={(tone, msg) => pushToast(tone, msg)}
                        collaboration={{
                          canUseCollaborate: canAccessTab(state.subscriptionTier, 'collaborate'),
                          profile: state.profile,
                          friends: state.friends,
                          rooms: state.collabRooms,
                          activeRoom: activePlannerRoom,
                          pendingCollabInvites: notifications.pendingCollabInvites,
                          outgoingCollabInvites: notifications.outgoingCollabInvites,
                          roomPresence: activePlannerRoom
                            ? roomPresenceByRoom[activePlannerRoom.id] ?? []
                            : [],
                          realtimeStatus,
                          roomVersions: activePlannerRoom
                            ? roomVersionsByRoom[activePlannerRoom.id] ?? []
                            : [],
                          roomVersionsLoading,
                          roomSectionComments: activePlannerRoom
                            ? roomCommentsByRoom[activePlannerRoom.id] ?? []
                            : [],
                          focusSectionSignal: collabFocusSectionSignal,
                          onClearFocusSectionSignal: () => setCollabFocusSectionSignal(null),
                          onStartCollabFromPlan: (planToShare, collaboratorIds) =>
                            handleCreateCollabRoom(
                              planToShare.title.trim() || 'Planificación colaborativa',
                              collaboratorIds,
                              planToShare,
                              { openInPlanner: true }
                            ),
                          onSelectCollabRoom: (roomId) => {
                            setActiveCollabRoomId(roomId);
                            setPlannerCollabRoomId(roomId);
                          },
                          onExitCollabMode: () => setPlannerCollabRoomId(null),
                          onUpdateRoomPlan: handleUpdateCollabRoomPlan,
                          onSaveVersionCheckpoint: handleSaveVersionCheckpoint,
                          onRestoreVersion: handleRestoreCollabVersion,
                          onAddSectionComment: handleAddSectionComment,
                          onToggleResolveSectionComment: handleToggleResolveSectionComment,
                          onDeleteSectionComment: handleDeleteSectionComment,
                          onToggleRoomMember: handleToggleCollabRoomMember,
                          onInviteToRoom: handleInviteToCollabRoom,
                          onRespondCollabInvite: handleRespondCollabInvite,
                          onSendMessage: handleSendCollabMessage,
                          onTogglePinMessage: handleTogglePinCollabMessage,
                          onToggleReactMessage: handleToggleReactCollabMessage,
                          onDeleteMessage: handleDeleteCollabMessage,
                          onSyncRoom: handleSyncCollabRoom,
                          onJoinPresenceRoom: handleJoinPresenceRoom,
                          onFocusField: handleCollabFocusField,
                          onTypingChange: handleCollabTypingChange,
                          onSaveCopyToLibrary: handleSaveCollabCopy,
                        }}
                      />
                    );
                  })()
                }
              />
              <Route
                path="anual"
                element={
                  <AnnualPlanView
                    units={state.annualUnits}
                    plans={state.plans}
                    courses={state.courses}
                    branding={institutionalBranding}
                    subscriptionTier={state.subscriptionTier}
                    onSaveUnit={handleSaveAnnualUnit}
                    onDeleteUnit={handleDeleteAnnualUnit}
                    onOpenPlan={handleOpenPlan}
                    onCreatePlanForOA={handleUseOAInPlanner}
                    onOpenPricing={() => navigateToTab('pricing')}
                    onNotify={(msg) => pushToast('success', msg)}
                  />
                }
              />
              <Route
                path="colaborar"
                element={
                  canAccessTab(state.subscriptionTier, 'collaborate') ||
                  authUser?.systemRole === 'admin' ||
                  state.collabRooms.length > 0 ||
                  notifications.pendingCollabInvites.length > 0 ? (
                    <CollaborativeView
                      profile={state.profile}
                      friends={state.friends}
                      rooms={state.collabRooms}
                      activeRoomId={activeCollabRoomId}
                      courses={state.courses}
                      annualUnits={state.annualUnits}
                      templates={state.templates}
                      roleMode={state.roleMode}
                      subscriptionTier={state.subscriptionTier}
                      canCreateRoom={
                        canAccessTab(state.subscriptionTier, 'collaborate') ||
                        authUser?.systemRole === 'admin'
                      }
                      institutionalBranding={institutionalBranding}
                      pendingCollabInvites={notifications.pendingCollabInvites}
                      outgoingCollabInvites={notifications.outgoingCollabInvites}
                      roomPresence={roomPresenceByRoom[activeCollabRoomId] ?? []}
                      realtimeStatus={realtimeStatus}
                      roomVersions={roomVersionsByRoom[activeCollabRoomId] ?? []}
                      roomVersionsLoading={roomVersionsLoading}
                      roomSectionComments={roomCommentsByRoom[activeCollabRoomId] ?? []}
                      focusSectionSignal={collabFocusSectionSignal}
                      onClearFocusSectionSignal={() => setCollabFocusSectionSignal(null)}
                      onSelectRoom={setActiveCollabRoomId}
                      onCreateRoom={handleCreateCollabRoom}
                      onDeleteRoom={handleDeleteCollabRoom}
                      onUpdateRoomPlan={handleUpdateCollabRoomPlan}
                      onSaveVersionCheckpoint={handleSaveVersionCheckpoint}
                      onRestoreVersion={handleRestoreCollabVersion}
                      onAddSectionComment={handleAddSectionComment}
                      onToggleResolveSectionComment={handleToggleResolveSectionComment}
                      onDeleteSectionComment={handleDeleteSectionComment}
                      onToggleRoomMember={handleToggleCollabRoomMember}
                      onInviteToRoom={handleInviteToCollabRoom}
                      onRespondCollabInvite={handleRespondCollabInvite}
                      onSendMessage={handleSendCollabMessage}
                      onTogglePinMessage={handleTogglePinCollabMessage}
                      onToggleReactMessage={handleToggleReactCollabMessage}
                      onDeleteMessage={handleDeleteCollabMessage}
                      onSyncRoom={handleSyncCollabRoom}
                      onJoinPresenceRoom={handleJoinPresenceRoom}
                      onFocusField={handleCollabFocusField}
                      onTypingChange={handleCollabTypingChange}
                      onSaveCopyToLibrary={handleSaveCollabCopy}
                      onSavePlan={handleSavePlan}
                      onCreateNewPlan={handleStartNewPlan}
                      onSaveTemplate={handleSaveTemplate}
                      onOpenCurriculumSearch={() => navigateToTab('curriculum')}
                      onOpenPricing={() => navigateToTab('pricing')}
                      onLaunchLiveCourtMode={handleLaunchLiveCourtMode}
                      onNotify={(tone, msg) => pushToast(tone, msg)}
                    />
                  ) : (
                    <UpgradeGate
                      featureTitle="Salas colaborativas y chat"
                      description="Edita planificaciones en conjunto con tus colegas, etiqueta secciones y guarda copias en tu biblioteca."
                      requiredTier="plus"
                      highlights={[
                        'Edición compartida por bloques (Inicio, Desarrollo, Cierre)',
                        'Chat integrado por planificación con etiquetas de sección',
                        'Invitación directa a colegas conectados de tu red',
                      ]}
                      isAdmin={authUser?.systemRole === 'admin'}
                      onOpenPricing={() => navigateToTab('pricing')}
                      onOpenAdminPanel={() => navigateToTab('admin')}
                    />
                  )
                }
              />
              <Route
                path="planificaciones"
                element={
                  <PlansLibraryView
                    plans={state.plans}
                    collabRooms={state.collabRooms}
                    collections={collections}
                    activeCollectionId={activeCollectionId}
                    friends={state.friends}
                    currentUserId={authUser?.id}
                    courses={state.courses}
                    institutionalBranding={institutionalBranding}
                    onOpenPlan={handleOpenPlan}
                    onOpenCollabRoom={(roomId) => {
                      setActiveCollabRoomId(roomId);
                      navigateToTab('collaborate');
                    }}
                    onCopyCollabToPersonal={handleSaveCollabCopy}
                    onSelectCollection={setActiveCollectionId}
                    onCreateCollection={handleCreateCollection}
                    onUpdateCollection={handleUpdateCollection}
                    onDeleteCollection={handleDeleteCollection}
                    onCloneCollection={handleCloneCollection}
                    onStartNewPlan={() => handleStartNewPlan()}
                    onDuplicatePlan={handleDuplicatePlan}
                    onDeletePlan={handleDeletePlan}
                    canUseLiveCourtMode={caps.canUseLiveCourtMode || authUser?.systemRole === 'admin'}
                    onLaunchLiveCourtMode={handleLaunchLiveCourtMode}
                    onPublishPlanToFeed={(planId) => {
                      void handlePublishPlanToFeed(planId);
                    }}
                  />
                }
              />
              <Route
                path="curriculum"
                element={
                  <CurriculumSearchView
                    customDocNotes={state.customDocNotes}
                    onSaveDocNote={handleSaveDocNote}
                    onUseOAInPlanner={handleUseOAInPlanner}
                  />
                }
              />
              <Route
                path="cursos"
                element={
                  <CoursesView
                    courses={state.courses}
                    events={state.events}
                    selectedCourseId={selectedCourseId}
                    roleMode={state.roleMode}
                    subscriptionTier={state.subscriptionTier}
                    institutionalBranding={institutionalBranding}
                    onSelectCourse={setSelectedCourseId}
                    onAddCourse={handleAddCourse}
                    onUpdateCourse={handleUpdateCourse}
                    onDeleteCourse={handleDeleteCourse}
                    onScheduleExam={handleAddEvent}
                    onOpenPricing={() => navigateToTab('pricing')}
                    initialInnerTab={coursesInitialTab}
                  />
                }
              />
              <Route
                path="calendario"
                element={
                  canAccessTab(state.subscriptionTier, 'calendar') ? (
                    <CalendarView
                      events={state.events}
                      courses={state.courses}
                      plans={state.plans}
                      useCalendarDates={state.useCalendarDates}
                      onToggleCalendarDates={(val) =>
                        setState((prev) => ({ ...prev, useCalendarDates: val }))
                      }
                      onAddEvent={handleAddEvent}
                      onToggleEventCompleted={handleToggleEventCompleted}
                      onDeleteEvent={handleDeleteEvent}
                      onOpenPlan={handleOpenPlan}
                      onStartPlanForDate={(isoDate) => {
                        const tpl = state.templates[0];
                        const defaultCourse = state.courses.find(
                          (c) => c.context === (tpl?.context ?? 'escolar')
                        );
                        const blank = createBlankPlan(tpl, defaultCourse, true);
                        setActivePlan({ ...blank, date: isoDate });
                        setPlannerCollabRoomId(null);
                        navigateToTab('planner');
                      }}
                    />
                  ) : (
                    <UpgradeGate
                      featureTitle="Calendario académico y recordatorios"
                      description="Organiza clases, pruebas prácticas, torneos y fechas límite con alertas automáticas en el encabezado."
                      requiredTier="plus"
                      highlights={[
                        'Vista semanal y diaria por bloques horarios',
                        'Recordatorios automáticos de evaluaciones y torneos',
                        'Vínculo directo entre sesiones agendadas y tus planificaciones',
                      ]}
                      isAdmin={authUser?.systemRole === 'admin'}
                      onOpenPricing={() => navigateToTab('pricing')}
                      onOpenAdminPanel={() => navigateToTab('admin')}
                    />
                  )
                }
              />
              <Route
                path="perfil"
                element={
                  <ProfileView
                    profile={state.profile}
                    plans={state.plans}
                    friends={state.friends}
                    followingIds={state.followingIds ?? []}
                    following={state.following ?? []}
                    followers={state.followers ?? []}
                    feedPosts={state.feedPosts}
                    canUseCollaborate={caps.canUseCollaborate}
                    isAdmin={authUser?.systemRole === 'admin'}
                    onUpdateProfile={handleUpdateProfile}
                    onDeleteAccount={handleDeleteMyAccount}
                    onTogglePlanPublic={handleTogglePlanPublic}
                    onOpenPlan={handleOpenPlan}
                    onPublishToFeed={(planId) => void handlePublishPlanToFeed(planId)}
                    onCreatePost={handleCreateFeedPost}
                    onDeletePost={handleDeleteFeedPost}
                    onRepostPost={handleRepostFeedPost}
                    onToggleLike={(postId) => void handleToggleFeedLike(postId)}
                    onAddComment={(postId, text) => void handleAddFeedComment(postId, text)}
                    onClonePlan={handleCloneFeedPlan}
                    onSendFriendRequest={handleSendFriendRequest}
                    onRespondFriendRequest={handleRespondFriendRequest}
                    onRemoveFriend={handleRemoveFriend}
                    onToggleFollow={handleToggleFollow}
                    onStartCollabWithFriend={handleStartCollabWithFriend}
                    onOpenFeed={() => navigateToTab('feed')}
                    onNotify={(kind, text) => pushToast(kind, text)}
                  />
                }
              />
              <Route
                path="planes"
                element={
                  <PlansView
                    currentUser={authUser}
                    currentTier={state.subscriptionTier}
                    roleMode={state.roleMode}
                    isAdmin={authUser?.systemRole === 'admin'}
                    onSelectRole={handleSetRoleMode}
                    onGoToPlanner={() => navigateToTab('planner')}
                    onOpenAdminPanel={() => navigateToTab('admin')}
                    onUserTierUpdated={(updatedUser) => {
                      setAuthUser(updatedUser);
                      setState((prev) => ({
                        ...prev,
                        subscriptionTier: updatedUser.subscriptionTier,
                        roleMode: resolveEffectiveRoleMode(
                          updatedUser.roleMode,
                          updatedUser.subscriptionTier
                        ),
                      }));
                    }}
                  />
                }
              />
              <Route
                path="admin"
                element={
                  authUser?.systemRole === 'admin' ? (
                    <AdminUsersView
                      currentUserId={authUser.id}
                      onSelfUpdated={({ subscriptionTier, roleMode }) => {
                        setAuthUser((prev) =>
                          prev ? { ...prev, subscriptionTier, roleMode } : prev
                        );
                        setState((prev) => ({
                          ...prev,
                          subscriptionTier,
                          roleMode: resolveEffectiveRoleMode(roleMode, subscriptionTier),
                        }));
                      }}
                    />
                  ) : (
                    <Navigate to={APP_ROUTES.home} replace />
                  )
                }
              />
              <Route path="*" element={<Navigate to={APP_ROUTES.home} replace />} />
              </Routes>
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Desktop Color-Coded Floating Centered Bottom Pill Dock (lg+) */}
      <nav
        aria-label="Navegación principal"
        className="hidden lg:block fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-16px)] pb-safe"
      >
        <div className="flex items-center gap-1 rounded-full border border-black/[0.06] bg-[#F4F4F4]/95 p-1.5 shadow-[0_12px_36px_rgba(17,18,20,0.12)] backdrop-blur-md">
          {dockItems.map((item) => {
            const Icon = item.icon;
            const active = activeDockId === item.id;
            const locked =
              item.id === 'collaborate'
                ? !(
                    canAccessTab(state.subscriptionTier, 'collaborate') ||
                    authUser?.systemRole === 'admin' ||
                    state.collabRooms.length > 0 ||
                    notifications.pendingCollabInvites.length > 0
                  )
                : item.id !== 'courses' && !canAccessTab(state.subscriptionTier, item.id);
            const style = DOCK_SECTION_STYLES[item.id];
            return (
              <button
                key={item.id}
                type="button"
                aria-label={locked ? `${item.label} (requiere Plan Plus)` : item.label}
                onClick={() => navigateToTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? style.activeText
                    : locked
                    ? 'text-[#0F0F0F]/45 hover:text-[#0F0F0F]/80 hover:bg-black/[0.04]'
                    : `text-[#0F0F0F]/75 hover:text-[#0F0F0F] ${style.hoverBg}`
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="active-dock-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-full shadow-xs ${style.activeBg}`}
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 ${
                    active ? '' : locked ? 'text-[#808080]' : style.iconTint
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10">{item.label}</span>
                {item.id === 'profile' && pendingIncomingFriendsCount > 0 && (
                  <span
                    data-testid="dock-friend-requests-badge"
                    className="relative z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C7FF2E] px-1 font-mono text-[10px] font-bold text-[#0F0F0F] tabular-nums"
                  >
                    {pendingIncomingFriendsCount}
                  </span>
                )}
                {locked && (
                  <Lock
                    className={`relative z-10 h-3 w-3 shrink-0 ${
                      active ? 'opacity-80' : 'text-[#808080]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Native Android / Mobile 5-Slot Bottom Navigation Bar (< lg) */}
      <nav
        aria-label="Navegación móvil"
        data-testid="mobile-bottom-nav"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.07] bg-white/95 backdrop-blur-md pb-safe shadow-[0_-4px_20px_rgba(17,18,20,0.06)]"
      >
        <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-center px-1">
          {(
            [
              { id: 'home' as const, label: 'Inicio', icon: LayoutGrid },
              { id: 'planner' as const, label: 'Plan', icon: FilePenLine },
              {
                id: 'courses' as const,
                label: state.roleMode === 'entrenador' ? 'Equipos' : 'Cursos',
                icon: state.roleMode === 'entrenador' ? Dumbbell : Users,
              },
              { id: 'feed' as const, label: 'Feed', icon: Sparkles },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeDockId === tab.id && !showMobileMoreSheet;
            const style = DOCK_SECTION_STYLES[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  navigateToTab(tab.id);
                }}
                className="flex h-full min-w-[44px] flex-col items-center justify-center gap-0.5 text-center transition-colors"
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? `${style.activeBg} ${style.activeText}` : 'text-[#525252]'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span
                  className={`text-[10px] leading-tight tracking-tight whitespace-nowrap ${
                    active ? 'font-bold text-[#0F0F0F]' : 'font-medium text-[#808080]'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}

          {/* 5th Tab: Más (Secondary sections, role switcher, quick access editor & tools) */}
          {(() => {
            const onSecondaryTab =
              activeTab === 'collaborate' ||
              activeTab === 'calendar' ||
              activeTab === 'profile' ||
              activeTab === 'pricing' ||
              activeTab === 'admin';
            const active = showMobileMoreSheet || onSecondaryTab;
            return (
              <button
                type="button"
                data-testid="mobile-more-trigger"
                aria-expanded={showMobileMoreSheet}
                onClick={() => setShowMobileMoreSheet((prev) => !prev)}
                className="relative flex h-full min-w-[44px] flex-col items-center justify-center gap-0.5 text-center transition-colors"
              >
                <span
                  className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-[#0F0F0F] text-[#C7FF2E]' : 'text-[#525252]'
                  }`}
                >
                  <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
                  {pendingIncomingFriendsCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C7FF2E] px-1 font-mono text-[9px] font-bold text-[#0F0F0F] tabular-nums">
                      {pendingIncomingFriendsCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] leading-tight tracking-tight whitespace-nowrap ${
                    active ? 'font-bold text-[#0F0F0F]' : 'font-medium text-[#808080]'
                  }`}
                >
                  Más
                </span>
              </button>
            );
          })()}
        </div>
      </nav>

      {/* Lazy Modals: mounted only when open to avoid loading modal chunks upfront */}
      <Suspense fallback={null}>
        {showOnboarding && (
          <OnboardingModal
            isOpen={showOnboarding}
            roleMode={state.roleMode}
            onSetRoleMode={handleSetRoleMode}
            onComplete={handleCompleteOnboarding}
            onSkip={handleSkipOnboarding}
          />
        )}

        {activeFeatureGuide !== null && (
          <FeatureGuideModal
            isOpen={true}
            tab={activeFeatureGuide.tab}
            roleMode={state.roleMode}
            isFirstVisit={activeFeatureGuide.isFirstVisit}
            onBackToHub={
              activeFeatureGuide.fromHub
                ? () => {
                    setActiveFeatureGuide(null);
                    setShowTutorialsHub(true);
                  }
                : undefined
            }
            onClose={handleCloseFeatureGuide}
          />
        )}

        {showTutorialsHub && (
          <TutorialsHubModal
            isOpen={showTutorialsHub}
            roleMode={state.roleMode}
            isAdmin={authUser?.systemRole === 'admin'}
            onSelectFeatureTutorial={(tab) => {
              setShowTutorialsHub(false);
              setActiveFeatureGuide({ tab, isFirstVisit: false, fromHub: true });
            }}
            onOpenGeneralWalkthrough={() => {
              setShowTutorialsHub(false);
              setShowOnboarding(true);
            }}
            onResetFirstVisitGuides={() => {
              resetAllFeatureGuides(authUser?.id);
            }}
            onClose={() => setShowTutorialsHub(false)}
          />
        )}

        {courtModePlan !== null && (
          <LiveCourtModeModal
            open={true}
            plan={courtModePlan}
            courses={state.courses}
            onClose={() => setCourtModePlan(null)}
            onUpdateCourse={handleUpdateCourse}
          />
        )}

        {showFeedbackModal && (
          <FeedbackModal
            open={showFeedbackModal}
            activeTab={activeTab}
            pagePath={location.pathname}
            onClose={() => setShowFeedbackModal(false)}
            onSubmitted={(cat) =>
              pushToast(
                'success',
                cat === 'error'
                  ? 'Reporte de error enviado. ¡Gracias por avisarnos!'
                  : 'Sugerencia enviada correctamente. ¡Gracias por ayudarnos a mejorar!'
              )
            }
          />
        )}

        {showQuickAccessEditor && (
          <QuickAccessEditorModal
            isOpen={showQuickAccessEditor}
            items={quickAccessPrefs}
            roleMode={state.roleMode}
            subscriptionTier={state.subscriptionTier}
            isAdmin={authUser?.systemRole === 'admin'}
            onClose={() => setShowQuickAccessEditor(false)}
            onSave={handleSaveQuickAccessPrefs}
          />
        )}

        {showMobileMoreSheet && (
          <MobileMoreSheet
            isOpen={showMobileMoreSheet}
            activeTab={activeTab}
            roleMode={state.roleMode}
            subscriptionTier={state.subscriptionTier}
            isAdmin={authUser?.systemRole === 'admin'}
            plansCount={state.plans.length + state.collabRooms.length}
            annualUnitsCount={state.annualUnits.length}
            pendingFriendRequestsCount={pendingIncomingFriendsCount}
            onClose={() => setShowMobileMoreSheet(false)}
            onNavigate={navigateToTab}
            onSetRoleMode={handleSetRoleMode}
            onOpenQuickAccessEditor={() => setShowQuickAccessEditor(true)}
            onOpenSectionGuide={() =>
              setActiveFeatureGuide({ tab: activeTab, isFirstVisit: false })
            }
            onOpenFeedback={() => setShowFeedbackModal(true)}
            onOpenTutorials={() => setShowTutorialsHub(true)}
          />
        )}
      </Suspense>

      <GlobalSearchModal
        open={globalSearchOpen}
        onClose={() => setGlobalSearchOpen(false)}
        plans={state.plans}
        collabRooms={state.collabRooms}
        collections={collections}
        courses={state.courses}
        friends={state.friends}
        onSelectPlan={(planId) => handleOpenPlan(planId)}
        onSelectCollabRoom={(roomId) => {
          setActiveCollabRoomId(roomId);
          navigateToTab('collaborate');
        }}
        onSelectCollection={(collectionId) => {
          setActiveCollectionId(collectionId);
          navigateToTab('plans');
        }}
        onSelectCourse={(courseId) => {
          setSelectedCourseId(courseId);
          navigateToTab('courses');
        }}
        onSelectFriend={() => navigateToTab('feed')}
        onSelectOA={() => navigateToTab('curriculum')}
        onNavigateTab={navigateToTab}
        onStartNewPlan={() => handleStartNewPlan()}
      />

      <OfflineIndicator
        pendingMutations={offlineQueue}
        isSyncing={syncingQueue}
        onSyncNow={() => void replayOfflineQueue()}
      />
    </div>
  );

  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-screen bg-white flex items-center justify-center">
            <RouteLoadingFallback />
          </div>
        }
      >
      <Routes>
        <Route path="/" element={<LandingPage onEnterApp={handleEnterApp} />} />
        <Route
          path={PRIVACY_ROUTE}
          element={<PrivacyPolicyPage onEnterApp={() => handleEnterApp()} />}
        />
        <Route path={TERMS_ROUTE} element={<TermsOfServicePage />} />
        <Route
          path="/progreso/:token"
          element={<PublicProgressRoute onGoHome={() => navigate('/')} />}
        />
        <Route
          path={CATALOG_ROUTE}
          element={
            <PublicCatalogPage
              isAuthenticated={Boolean(authUser)}
              currentUserId={authUser?.id}
              followingIds={state.followingIds ?? []}
              onToggleFollow={authUser ? handleToggleFollow : undefined}
              onClonePlan={
                authUser
                  ? (plan) => {
                      handleCloneFeedPlan(plan);
                      pushToast('success', 'Planificación clonada a tu biblioteca.');
                      navigateToTab('planner');
                    }
                  : undefined
              }
            />
          }
        />
        <Route
          path={`${CATALOG_ROUTE}/:planId`}
          element={
            <PublicCatalogPage
              isAuthenticated={Boolean(authUser)}
              currentUserId={authUser?.id}
              followingIds={state.followingIds ?? []}
              onToggleFollow={authUser ? handleToggleFollow : undefined}
              onClonePlan={
                authUser
                  ? (plan) => {
                      handleCloneFeedPlan(plan);
                      pushToast('success', 'Planificación clonada a tu biblioteca.');
                      navigateToTab('planner');
                    }
                  : undefined
              }
            />
          }
        />
        <Route
          path={LOGIN_ROUTE}
          element={
            authUser && !authUser.mustChangePassword ? (
              <Navigate to={APP_ROUTES.home} replace />
            ) : (
              <AuthPage
                initialMode="login"
                currentUser={authUser}
                onAuthSuccess={handleAuthSuccess}
                onLogout={() => void handleLogout()}
              />
            )
          }
        />
        <Route
          path={REGISTER_ROUTE}
          element={
            authUser && !authUser.mustChangePassword ? (
              <Navigate to={APP_ROUTES.home} replace />
            ) : (
              <AuthPage
                initialMode="register"
                currentUser={authUser}
                onAuthSuccess={handleAuthSuccess}
                onLogout={() => void handleLogout()}
              />
            )
          }
        />
        <Route
          path={CHANGE_PASSWORD_ROUTE}
          element={
            authUser ? (
              <AuthPage
                initialMode="change_password"
                currentUser={authUser}
                onAuthSuccess={handleAuthSuccess}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to={LOGIN_ROUTE} replace />
            )
          }
        />
        <Route
          path="/u/:handle"
          element={
            <PublicProfilePage
              currentUser={authUser}
              myFriends={state.friends}
              myFollowingIds={state.followingIds ?? []}
              onFriendChanged={() => {
                if (authUser) void refreshFriends();
              }}
              onFollowChanged={(targetUserId, nextFollowing) => {
                setState((prev) => ({
                  ...prev,
                  followingIds: applyFollowToggleToIds(
                    prev.followingIds ?? [],
                    targetUserId,
                    nextFollowing
                  ),
                }));
                if (authUser) void refreshFollows();
              }}
              onClonePlan={
                authUser
                  ? (plan) => {
                      handleCloneFeedPlan(plan);
                      pushToast('success', 'Planificación clonada a tu biblioteca.');
                      navigateToTab('planner');
                    }
                  : undefined
              }
            />
          }
        />
        <Route
          path="/perfil/:handle"
          element={
            <PublicProfilePage
              currentUser={authUser}
              myFriends={state.friends}
              myFollowingIds={state.followingIds ?? []}
              onFriendChanged={() => {
                if (authUser) void refreshFriends();
              }}
              onFollowChanged={(targetUserId, nextFollowing) => {
                setState((prev) => ({
                  ...prev,
                  followingIds: applyFollowToggleToIds(
                    prev.followingIds ?? [],
                    targetUserId,
                    nextFollowing
                  ),
                }));
                if (authUser) void refreshFollows();
              }}
              onClonePlan={
                authUser
                  ? (plan) => {
                      handleCloneFeedPlan(plan);
                      pushToast('success', 'Planificación clonada a tu biblioteca.');
                      navigateToTab('planner');
                    }
                  : undefined
              }
            />
          }
        />
        <Route
          path="/app/*"
          element={
            sessionChecking && !authUser ? (
              <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3 text-sm text-[#808080]">
                <Loader2 className="h-6 w-6 animate-spin text-[#0F0F0F]" aria-hidden="true" />
                <span>Restaurando tu sesión...</span>
              </div>
            ) : !authUser ? (
              <Navigate to={LOGIN_ROUTE} replace />
            ) : authUser.mustChangePassword ? (
              <Navigate to={CHANGE_PASSWORD_ROUTE} replace />
            ) : authUser.profileCompleted === false ? (
              <CompleteProfileWizard
                user={authUser}
                onCompleted={handleProfileWizardCompleted}
              />
            ) : (
              renderAppWorkspace()
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

function PublicProgressRoute({ onGoHome }: { onGoHome: () => void }) {
  const { token } = useParams<{ token: string }>();
  if (!token) {
    return <Navigate to="/" replace />;
  }
  return <PublicProgressPortalPage token={token} onGoHome={onGoHome} />;
}
