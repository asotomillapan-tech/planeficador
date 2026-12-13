import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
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
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  AnnualUnit,
  AppState,
  AppTab,
  AuthUser,
  CalendarEvent,
  CollabReactionEmoji,
  CollabRoom,
  Course,
  CurriculumOA,
  InstitutionalBranding,
  LessonPlan,
  PlanTemplate,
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
import { createInitialSeedState } from './data/seedData';
import { getUpcomingExamReminders } from './utils/curriculumLogic';
import {
  canAccessTab,
  getPlanCapabilities,
  getTierBadgeLabel,
  resolveEffectiveRoleMode,
} from './utils/subscriptionLogic';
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
  OfflineMutation,
  dequeueOfflineMutation,
  enqueueOfflineMutation,
  loadOfflineQueue,
  saveOfflineQueue,
} from './utils/offlineSyncQueue';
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
  fetchCommunityFeed,
  fetchMyFollows,
  fetchMyFriends,
  followUser,
  publishPlanToTursoFeed,
  removeOrCancelFriend,
  respondToFriendRequest,
  sendFriendRequest,
  toggleTursoFeedLike,
  unfollowUser,
} from './services/socialClient';
import {
  createCollabRoomInCloud,
  deleteAnnualUnitFromCloud,
  deleteCollabMessageFromCloud,
  deleteCourseFromCloud,
  deleteEventFromCloud,
  fetchAnnualUnitsFromCloud,
  fetchCollabRoomByIdFromCloud,
  fetchCollabRoomsFromCloud,
  fetchCoursesFromCloud,
  fetchEventsFromCloud,
  reportClientError,
  saveAnnualUnitToCloud,
  saveCourseToCloud,
  saveEventToCloud,
  sendCollabMessageToCloud,
  togglePinCollabMessageInCloud,
  toggleReactCollabMessageInCloud,
  trackProductEvent,
  updateCollabRoomInCloud,
} from './services/workspaceCloudClient';
import { HomeView } from './components/HomeView';
import { PlannerView } from './components/PlannerView';
import { PlansLibraryView } from './components/PlansLibraryView';
import { AnnualPlanView } from './components/AnnualPlanView';
import { CurriculumSearchView } from './components/CurriculumSearchView';
import { CoursesView } from './components/CoursesView';
import { CalendarView } from './components/CalendarView';
import { FeedView } from './components/FeedView';
import { ProfileView } from './components/ProfileView';
import { PublicProfilePage } from './components/PublicProfilePage';
import { PublicCatalogPage } from './components/PublicCatalogPage';
import { CollaborativeView } from './components/CollaborativeView';
import { PlansView } from './components/PlansView';
import { AdminUsersView } from './components/AdminUsersView';
import { AuthPage } from './components/AuthPage';
import { UpgradeGate } from './components/UpgradeGate';
import { EnterAppOptions, LandingPage } from './components/LandingPage';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { TermsOfServicePage } from './components/TermsOfServicePage';
import { OnboardingModal } from './components/OnboardingModal';
import { FeatureGuideModal } from './components/FeatureGuideModal';
import { TutorialsHubModal } from './components/TutorialsHubModal';
import { ToastContainer } from './components/ToastContainer';
import { UserAvatar } from './components/UserAvatar';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  hasSeenFeatureGuide,
  markFeatureGuideSeen,
  resetAllFeatureGuides,
  shouldAutoOpenFeatureGuide,
} from './utils/featureGuides';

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
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineMutation[]>(() => loadOfflineQueue());
  const [syncingQueue, setSyncingQueue] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showAlertsMenu, setShowAlertsMenu] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingDismissedThisSession, setOnboardingDismissedThisSession] = useState(false);
  const [showTutorialsHub, setShowTutorialsHub] = useState(false);
  const [activeFeatureGuide, setActiveFeatureGuide] = useState<{
    tab: AppTab;
    isFirstVisit: boolean;
    fromHub?: boolean;
  } | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const alertsMenuRef = useRef<HTMLDivElement | null>(null);
  const collabDebounceRef = useRef<Record<string, number>>({});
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
        }
        current = dequeueOfflineMutation(current, item.id);
        syncedCount += 1;
      } catch {
        // Stop replaying if network drops again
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

  useEffect(() => {
    saveAppState(state);
  }, [state]);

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
        institutionAccentColor: user.institutionAccentColor || '#111214',
        referralCode: user.referralCode || undefined,
      },
    }));
  }, []);

  const hydrateTursoWorkspace = useCallback(async () => {
    try {
      const [
        remotePlans,
        remoteCourses,
        remoteEvents,
        remoteAnnualUnits,
        remoteRooms,
        remoteFriends,
        remoteFollows,
        remotePosts,
      ] = await Promise.all([
        fetchPlansFromTurso().catch(() => null),
        fetchCoursesFromCloud().catch(() => null),
        fetchEventsFromCloud().catch(() => null),
        fetchAnnualUnitsFromCloud().catch(() => null),
        fetchCollabRoomsFromCloud().catch(() => null),
        fetchMyFriends().catch(() => null),
        fetchMyFollows().catch(() => null),
        fetchCommunityFeed().catch(() => null),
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

  // Boot-time HttpOnly cookie session hydration
  useEffect(() => {
    let active = true;
    fetchCurrentSession()
      .then((user) => {
        if (!active) return;
        if (user) {
          applyAuthUserToState(user);
          if (!user.mustChangePassword) {
            void hydrateTursoWorkspace();
          }
        }
      })
      .finally(() => {
        if (active) setSessionChecking(false);
      });
    return () => {
      active = false;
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

  const handleLogout = useCallback(async () => {
    setShowProfileMenu(false);
    await logoutSession();
    clearLocalWorkspaceState();
    saveOfflineQueue([]);
    setOfflineQueue([]);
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
      clearLocalWorkspaceState();
      saveOfflineQueue([]);
      setOfflineQueue([]);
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
      institutionAccentColor: state.profile.institutionAccentColor || '#111214',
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
    trackProductEvent('plan_saved', { level: savedPlan.level, context: savedPlan.context });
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
  const handlePublishPlanToFeed = async (planId: string, commentary = '') => {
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
        const createdPost = await publishPlanToTursoFeed(updatedSource, commentary);
        setState((prev) => ({
          ...prev,
          feedPosts: [createdPost, ...prev.feedPosts.filter((p) => p.id !== createdPost.id)],
        }));
      } catch (err) {
        console.error('Error publishing to Turso feed:', err);
      }
    }
  };

  const handleToggleFeedLike = async (postId: string) => {
    if (!authUser) return;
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
      console.error('Error toggling like:', err);
    }
  };

  const handleAddFeedComment = async (postId: string, text: string) => {
    if (!authUser || !text.trim()) return;
    try {
      const newComment = await addTursoFeedComment(postId, text.trim());
      setState((prev) => ({
        ...prev,
        feedPosts: prev.feedPosts.map((p) =>
          p.id === postId ? { ...p, comments: [...p.comments, newComment] } : p
        ),
      }));
    } catch (err) {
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
      institutionAccentColor: nextProfile.institutionAccentColor || '#111214',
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
        institutionAccentColor: user.institutionAccentColor || '#111214',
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
    await respondToFriendRequest(targetUserId, action);
    await refreshFriends();
    pushToast(
      action === 'accept' ? 'success' : 'info',
      action === 'accept' ? 'Solicitud aceptada. ¡Ahora son amigos!' : 'Solicitud rechazada.'
    );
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

  const handleCreateCollabRoom = (title: string, collaboratorIds: string[]) => {
    const blank = createBlankPlan(state.templates[0], state.courses[0], false);
    const localRoom: CollabRoom = {
      id: `room-${Date.now()}`,
      title,
      updatedAt: 'Ahora',
      lastActivity: `${getDisplayFirstName(state.profile.name)} creó la sala`,
      collaboratorIds,
      plan: { ...blank, title },
      messages: [],
    };
    setState((prev) => ({ ...prev, collabRooms: [localRoom, ...prev.collabRooms] }));
    setActiveCollabRoomId(localRoom.id);

    if (authUser && isOnline) {
      void createCollabRoomInCloud({
        title,
        plan: localRoom.plan,
        collaboratorIds,
      })
        .then((remoteRoom) => {
          setState((prev) => ({
            ...prev,
            collabRooms: prev.collabRooms.map((r) => (r.id === localRoom.id ? remoteRoom : r)),
          }));
          setActiveCollabRoomId((curr) => (curr === localRoom.id ? remoteRoom.id : curr));
          pushToast('success', 'Sala colaborativa creada y sincronizada.');
        })
        .catch(() => {
          pushToast('warning', 'Sala creada localmente. Se sincronizará cuando haya conexión.');
        });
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
    sectionChanged: string
  ) => {
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((r) =>
        r.id === roomId
          ? {
              ...r,
              plan: updatedPlan,
              updatedAt: 'Ahora',
              lastActivity: `${getDisplayFirstName(prev.profile.name)} editó ${sectionChanged}`,
            }
          : r
      ),
    }));

    if (authUser && isOnline) {
      if (collabDebounceRef.current[roomId]) {
        window.clearTimeout(collabDebounceRef.current[roomId]);
      }
      collabDebounceRef.current[roomId] = window.setTimeout(() => {
        void updateCollabRoomInCloud(roomId, { plan: updatedPlan }).catch(() => {});
      }, 450);
    }
  };

  const handleToggleCollabRoomMember = (roomId: string, friendId: string) => {
    let nextMembers: string[] | null = null;
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((r) => {
        if (r.id !== roomId) return r;
        const exists = r.collaboratorIds.includes(friendId);
        nextMembers = exists
          ? r.collaboratorIds.filter((id) => id !== friendId)
          : [...r.collaboratorIds, friendId];
        return {
          ...r,
          collaboratorIds: nextMembers,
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
      void deleteCollabMessageFromCloud(roomId, messageId).catch(() => {});
    }
  };

  const handleSyncCollabRoom = useCallback(
    async (roomId: string, options?: { skipPlanOverwrite?: boolean }) => {
      if (!authUser || !isOnline || roomId.startsWith('room-')) return;
      try {
        const remoteRoom = await fetchCollabRoomByIdFromCloud(roomId);
        setState((prev) => ({
          ...prev,
          collabRooms: prev.collabRooms.map((room) =>
            room.id === roomId
              ? {
                  ...remoteRoom,
                  plan: options?.skipPlanOverwrite ? room.plan : remoteRoom.plan,
                  messages: mergeCollabMessagesIdempotent(room.messages, remoteRoom.messages),
                }
              : room
          ),
        }));
      } catch {
        // Silent background polling fallback
      }
    },
    [authUser, isOnline]
  );

  const handleSaveCollabCopy = (plan: LessonPlan) => {
    const copy = clonePlanFromFeed(plan, getTodayISO());
    setState((prev) => ({ ...prev, plans: [copy, ...prev.plans] }));
    persistPlanCloudOrQueue(copy, 'Copia guardada en tu biblioteca.');
  };

  const renderAppWorkspace = () => (
    <div className="min-h-screen bg-white text-[#111214]">
      {/* Minimal Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-baseline gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigateToTab('home')}
              className="flex items-center gap-2 text-left focus-visible:outline-2 rounded-lg"
            >
              <h1 className="font-display text-xl sm:text-[26px] font-semibold tracking-tight text-[#111214] whitespace-nowrap">
                {state.roleMode === 'entrenador' && activeTab === 'courses'
                  ? 'Planteles'
                  : TAB_TITLES[activeTab]}
              </h1>
            </button>
            <span className="hidden sm:inline font-display text-base font-normal text-[#8E929B] whitespace-nowrap">
              {formatShortSpanishDate(todayISO)}
            </span>
            {state.roleMode === 'estudiante' && (
              <span className="hidden md:inline rounded-full bg-[#E8EE63] px-2.5 py-0.5 text-[11px] font-semibold text-[#111214] whitespace-nowrap">
                Modo Estudiante
              </span>
            )}
            {state.roleMode === 'entrenador' && (
              <span className="hidden md:inline rounded-full bg-[#111214] px-2.5 py-0.5 text-[11px] font-semibold text-[#E8EE63] whitespace-nowrap">
                Modo Entrenador
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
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
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  !isOnline
                    ? 'bg-[#FFF9E6] text-[#7A5200]'
                    : 'bg-[#EEF9FF] text-[#0E5B7D] hover:bg-[#DFF3FF]'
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
              data-testid="section-guide-trigger"
              aria-label="Explicación de esta sección"
              title="Cómo funciona esta sección"
              onClick={() => setActiveFeatureGuide({ tab: activeTab, isFirstVisit: false })}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E7E9EE] hover:text-[#111214] transition-colors"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="header-plan-badge"
              onClick={() => navigateToTab('pricing')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                state.subscriptionTier === 'pro'
                  ? 'bg-[#111214] text-[#E8EE63] hover:bg-black'
                  : state.subscriptionTier === 'plus'
                  ? 'bg-[#9884F4] text-white hover:bg-[#826CEB]'
                  : 'bg-[#F4F5F7] text-[#111214] hover:bg-[#E7E9EE]'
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

            {/* Notification Bell Popover (Plus/Pro Calendar) */}
            {caps.canUseCalendar && (
              <div className="relative" ref={alertsMenuRef}>
                <button
                  type="button"
                  aria-label="Recordatorios y notificaciones"
                  aria-expanded={showAlertsMenu}
                  onClick={() => {
                    setShowAlertsMenu((prev) => !prev);
                    setShowProfileMenu(false);
                  }}
                  className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#111214] hover:bg-[#F4F5F7] transition-colors"
                >
                  <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                  {upcomingReminders.length > 0 && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E8EE63] px-1 font-mono text-[10px] font-bold text-[#111214] tabular-nums">
                      {upcomingReminders.length}
                    </span>
                  )}
                </button>

                <AnimatePresence>
                  {showAlertsMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 4, scale: 0.97 }}
                      transition={{ duration: 0.16, ease: ROUTE_EASE }}
                      className="absolute right-0 mt-2 w-80 rounded-3xl border border-[#ECEEF2] bg-white p-4 shadow-[0_16px_44px_rgba(17,18,20,0.12)] z-50"
                    >
                      <div className="flex items-center justify-between pb-2.5 border-b border-[#F1F2F5]">
                        <p className="text-sm font-semibold text-[#111214]">Próximos eventos</p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowAlertsMenu(false);
                            navigateToTab('calendar');
                          }}
                          className="text-xs font-medium text-[#6B7280] hover:text-[#111214]"
                        >
                          Ver agenda
                        </button>
                      </div>
                      {upcomingReminders.length === 0 ? (
                        <p className="py-5 text-center text-xs text-[#6B7280]">
                          Sin recordatorios próximos.
                        </p>
                      ) : (
                        <div className="mt-2 space-y-1.5">
                          {upcomingReminders.slice(0, 5).map(({ event, daysUntil }) => (
                            <button
                              key={event.id}
                              type="button"
                              onClick={() => {
                                setShowAlertsMenu(false);
                                navigateToTab('calendar');
                              }}
                              className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-left hover:bg-[#ECEEF2] transition-colors"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-[#111214] truncate">
                                  {event.title}
                                </p>
                                <p className="text-[11px] text-[#6B7280] capitalize">
                                  {event.type} · {event.startTime}
                                </p>
                              </div>
                              <span className="rounded-lg bg-[#FCEEEC] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B84A47] shrink-0 tabular-nums">
                                {daysUntil === 0 ? 'Hoy' : `${daysUntil}d`}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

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
                    className="absolute right-0 mt-2 w-72 rounded-3xl border border-[#ECEEF2] bg-white p-3 shadow-[0_16px_44px_rgba(17,18,20,0.14)] z-50"
                  >
                    <div className="px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-display text-sm font-bold text-[#111214] truncate">
                          {state.profile.name}
                        </p>
                        {authUser?.systemRole === 'admin' && (
                          <span className="rounded-full bg-[#111214] px-2 py-0.5 font-mono text-[10px] font-bold text-[#E8EE63] shrink-0">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#6B7280] truncate">
                        {authUser?.email || state.profile.handle}
                      </p>
                    </div>

                    <div className="px-2 pt-2 pb-1">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#8E929B]">
                        Modo de trabajo
                      </p>
                      <div className="rounded-2xl bg-[#F4F5F7] p-1 grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => handleSetRoleMode('docente')}
                          className={`rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                            state.roleMode === 'docente'
                              ? 'bg-[#111214] text-white'
                              : 'text-[#6B7280] hover:text-[#111214]'
                          }`}
                        >
                          Docente
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSetRoleMode('estudiante')}
                          className={`rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                            state.roleMode === 'estudiante'
                              ? 'bg-[#111214] text-white'
                              : 'text-[#6B7280] hover:text-[#111214]'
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
                              : 'Requiere Plan PRO activo'
                          }
                          onClick={() => handleSetRoleMode('entrenador')}
                          className={`inline-flex items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                            state.roleMode === 'entrenador'
                              ? 'bg-[#111214] text-[#E8EE63]'
                              : !caps.canUseCoachMode
                              ? 'text-[#9CA3AF] cursor-not-allowed'
                              : 'text-[#6B7280] hover:text-[#111214]'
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
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-semibold text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <Crown className="h-4 w-4 text-[#9884F4]" aria-hidden="true" />
                        Planes y canjear código
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('profile');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <User className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        Mi perfil público
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartNewPlan()}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <FilePlus2 className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        Nueva planificación
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('plans');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <FolderOpen className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        Biblioteca ({state.plans.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('annual');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <CalendarRange className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        Planificación anual ({state.annualUnits.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('curriculum');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <BookOpen className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        Bases y Buscador OA
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigateToTab('courses');
                          setShowProfileMenu(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <span className="flex items-center gap-3">
                          <GraduationCap className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                          {state.roleMode === 'entrenador' ? 'Planteles y Tests' : 'Mis cursos y notas'}
                        </span>
                        {!caps.canUseCoursesAndGrades && (
                          <Lock className="h-3.5 w-3.5 text-[#8E929B]" aria-hidden="true" />
                        )}
                      </button>
                      {authUser?.systemRole === 'admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            navigateToTab('admin');
                            setShowProfileMenu(false);
                          }}
                          className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-semibold text-[#111214] bg-[#F9FBD8] hover:bg-[#E8EE63]"
                        >
                          <ShieldCheck className="h-4 w-4 text-[#111214]" aria-hidden="true" />
                          Panel Admin (cuentas y keys)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          navigate(CHANGE_PASSWORD_ROUTE);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <KeyRound className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                        Cambiar contraseña
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowProfileMenu(false);
                          setShowTutorialsHub(true);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                      >
                        <Compass className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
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

                    <div className="mt-2 border-t border-[#F1F2F5] pt-2.5 px-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280] mb-1.5 px-2">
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
      <main className="mx-auto w-full max-w-[1320px] px-4 pt-3 pb-28 sm:px-8 sm:pt-4 sm:pb-32">
        {/* Clean Contextual Sub-Bar for Planning Suite (Editor · Biblioteca · Plan Anual · Buscador OA) */}
        {isPlanningSubRoute && (
          <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-full bg-[#F4F5F7] p-1 w-fit">
            {(
              [
                { id: 'planner', label: 'Editor' },
                { id: 'plans', label: `Biblioteca (${state.plans.length})` },
                { id: 'annual', label: `Plan Anual (${state.annualUnits.length})` },
                { id: 'curriculum', label: 'Buscador OA' },
              ] as const
            ).map((sub) => {
              const active = activeTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => navigateToTab(sub.id)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#9884F4] text-white'
                      : 'text-[#525866] hover:text-[#111214]'
                  }`}
                >
                  {sub.label}
                </button>
              );
            })}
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
                    useCalendarDates={state.useCalendarDates}
                    onNavigate={navigateToTab}
                    onStartNewPlan={handleStartNewPlan}
                    onOpenPlan={handleOpenPlan}
                    onQuickAddEvent={handleAddEvent}
                    onSelectCourse={(courseId) => {
                      setSelectedCourseId(courseId);
                      navigateToTab('courses');
                    }}
                    onOpenPricing={() => navigateToTab('pricing')}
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
                    onPublishPlan={(planId, commentary) => void handlePublishPlanToFeed(planId, commentary)}
                    onToggleLike={(postId) => void handleToggleFeedLike(postId)}
                    onAddComment={(postId, text) => void handleAddFeedComment(postId, text)}
                    onClonePlan={handleCloneFeedPlan}
                    onSendFriendRequest={handleSendFriendRequest}
                    onRespondFriendRequest={handleRespondFriendRequest}
                    onToggleFollow={handleToggleFollow}
                    onOpenProfile={() => navigateToTab('profile')}
                    onCreateFirstPlan={() => handleStartNewPlan()}
                    onStartCollabWithFriend={handleStartCollabWithFriend}
                  />
                }
              />
              <Route
                path="planificador"
                element={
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
                    onNotify={(tone, msg) => pushToast(tone, msg)}
                  />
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
                    onSaveUnit={handleSaveAnnualUnit}
                    onDeleteUnit={handleDeleteAnnualUnit}
                    onOpenPlan={handleOpenPlan}
                    onNotify={(msg) => pushToast('success', msg)}
                  />
                }
              />
              <Route
                path="colaborar"
                element={
                  canAccessTab(state.subscriptionTier, 'collaborate') ? (
                    <CollaborativeView
                      profile={state.profile}
                      friends={state.friends}
                      rooms={state.collabRooms}
                      activeRoomId={activeCollabRoomId}
                      institutionalBranding={institutionalBranding}
                      onSelectRoom={setActiveCollabRoomId}
                      onCreateRoom={handleCreateCollabRoom}
                      onUpdateRoomPlan={handleUpdateCollabRoomPlan}
                      onToggleRoomMember={handleToggleCollabRoomMember}
                      onSendMessage={handleSendCollabMessage}
                      onTogglePinMessage={handleTogglePinCollabMessage}
                      onToggleReactMessage={handleToggleReactCollabMessage}
                      onDeleteMessage={handleDeleteCollabMessage}
                      onSyncRoom={handleSyncCollabRoom}
                      onSaveCopyToLibrary={handleSaveCollabCopy}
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
                    courses={state.courses}
                    institutionalBranding={institutionalBranding}
                    onOpenPlan={handleOpenPlan}
                    onStartNewPlan={() => handleStartNewPlan()}
                    onDuplicatePlan={handleDuplicatePlan}
                    onDeletePlan={handleDeletePlan}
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
                  canAccessTab(state.subscriptionTier, 'courses') ? (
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
                    />
                  ) : (
                    <UpgradeGate
                      featureTitle="Cursos, registro de notas e indicadores"
                      description="Lleva tu libro de notas 1,0 a 7,0, asistencia y genera indicadores automáticos de logro por curso o plantel."
                      requiredTier="plus"
                      highlights={[
                        'Registro de estudiantes, asistencia y notas 1,0 a 7,0',
                        'Indicadores automáticos de aprobación, logro destacado y alertas',
                        'Exportación de promedios y evaluaciones a PDF y Excel',
                      ]}
                      isAdmin={authUser?.systemRole === 'admin'}
                      onOpenPricing={() => navigateToTab('pricing')}
                      onOpenAdminPanel={() => navigateToTab('admin')}
                    />
                  )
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
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Color-Coded Floating Centered Bottom Pill Dock */}
      <nav
        aria-label="Navegación principal"
        className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[calc(100vw-12px)] pb-safe"
      >
        <div className="flex items-center gap-0.5 sm:gap-1 rounded-full border border-black/[0.06] bg-[#F2F3F6]/95 p-1.5 shadow-[0_12px_36px_rgba(17,18,20,0.12)] backdrop-blur-md">
          {dockItems.map((item) => {
            const Icon = item.icon;
            const active = activeDockId === item.id;
            const locked = !canAccessTab(state.subscriptionTier, item.id);
            const style = DOCK_SECTION_STYLES[item.id];
            return (
              <button
                key={item.id}
                type="button"
                aria-label={locked ? `${item.label} (requiere Plan Plus)` : item.label}
                onClick={() => navigateToTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative inline-flex min-h-[42px] sm:min-h-[44px] items-center justify-center gap-1.5 rounded-full px-2.5 sm:px-4 py-2 text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? style.activeText
                    : locked
                    ? 'text-[#111214]/45 hover:text-[#111214]/80 hover:bg-black/[0.04]'
                    : `text-[#111214]/75 hover:text-[#111214] ${style.hoverBg}`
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
                    active ? '' : locked ? 'text-[#8E929B]' : style.iconTint
                  }`}
                  aria-hidden="true"
                />
                <span className="relative z-10 hidden lg:inline">{item.label}</span>
                <span
                  className={`relative z-10 lg:hidden text-[11px] ${
                    active ? 'inline' : 'hidden'
                  }`}
                >
                  {item.mobileLabel}
                </span>
                {item.id === 'profile' && pendingIncomingFriendsCount > 0 && (
                  <span
                    data-testid="dock-friend-requests-badge"
                    className="relative z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E8EE63] px-1 font-mono text-[10px] font-bold text-[#111214] tabular-nums"
                  >
                    {pendingIncomingFriendsCount}
                  </span>
                )}
                {item.id === 'profile' && pendingIncomingFriendsCount > 0 && (
                  <span
                    data-testid="dock-friend-requests-badge"
                    className="relative z-10 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E8EE63] px-1 font-mono text-[10px] font-bold text-[#111214] tabular-nums"
                  >
                    {pendingIncomingFriendsCount}
                  </span>
                )}
                {locked && (
                  <Lock
                    className={`relative z-10 h-3 w-3 shrink-0 ${
                      active ? 'opacity-80' : 'text-[#8E929B]'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* First-Time Guided Walkthrough Modal */}
      <OnboardingModal
        isOpen={showOnboarding}
        roleMode={state.roleMode}
        onSetRoleMode={handleSetRoleMode}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />

      {/* Per-Feature First-Visit & On-Demand Explanation Modal */}
      <FeatureGuideModal
        isOpen={activeFeatureGuide !== null}
        tab={activeFeatureGuide?.tab ?? activeTab}
        roleMode={state.roleMode}
        isFirstVisit={activeFeatureGuide?.isFirstVisit ?? true}
        onBackToHub={
          activeFeatureGuide?.fromHub
            ? () => {
                setActiveFeatureGuide(null);
                setShowTutorialsHub(true);
              }
            : undefined
        }
        onClose={handleCloseFeatureGuide}
      />

      {/* Tutorials Hub Modal ("Tutoriales de uso") */}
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

      <OfflineIndicator />
    </div>
  );

  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage onEnterApp={handleEnterApp} />} />
        <Route
          path={PRIVACY_ROUTE}
          element={<PrivacyPolicyPage onEnterApp={() => handleEnterApp()} />}
        />
        <Route path={TERMS_ROUTE} element={<TermsOfServicePage />} />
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
              <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3 text-sm text-[#6B7280]">
                <Loader2 className="h-6 w-6 animate-spin text-[#111214]" aria-hidden="true" />
                <span>Restaurando tu sesión...</span>
              </div>
            ) : !authUser ? (
              <Navigate to={LOGIN_ROUTE} replace />
            ) : authUser.mustChangePassword ? (
              <Navigate to={CHANGE_PASSWORD_ROUTE} replace />
            ) : (
              renderAppWorkspace()
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
