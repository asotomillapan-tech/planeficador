import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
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
  Lock,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import {
  AppState,
  AppTab,
  AuthUser,
  CalendarEvent,
  CollabRoom,
  Course,
  CurriculumOA,
  LessonPlan,
  PlanTemplate,
  TeacherProfile,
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
  CHANGE_PASSWORD_ROUTE,
  DOCK_SECTION_STYLES,
  LOGIN_ROUTE,
  PRIVACY_ROUTE,
  REGISTER_ROUTE,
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
  clonePlanFromFeed,
  getDisplayFirstName,
} from './utils/socialLogic';
import {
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
  fetchMyFriends,
  publishPlanToTursoFeed,
  removeOrCancelFriend,
  respondToFriendRequest,
  sendFriendRequest,
  toggleTursoFeedLike,
} from './services/socialClient';
import { HomeView } from './components/HomeView';
import { PlannerView } from './components/PlannerView';
import { PlansLibraryView } from './components/PlansLibraryView';
import { CurriculumSearchView } from './components/CurriculumSearchView';
import { CoursesView } from './components/CoursesView';
import { CalendarView } from './components/CalendarView';
import { FeedView } from './components/FeedView';
import { ProfileView } from './components/ProfileView';
import { PublicProfilePage } from './components/PublicProfilePage';
import { CollaborativeView } from './components/CollaborativeView';
import { PlansView } from './components/PlansView';
import { AdminUsersView } from './components/AdminUsersView';
import { AuthPage } from './components/AuthPage';
import { UpgradeGate } from './components/UpgradeGate';
import { EnterAppOptions, LandingPage } from './components/LandingPage';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { OnboardingModal } from './components/OnboardingModal';
import { FeatureGuideModal } from './components/FeatureGuideModal';
import { TutorialsHubModal } from './components/TutorialsHubModal';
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

  const inAppShell = isAppRoute(location.pathname);
  const activeTab: AppTab = pathToTab(location.pathname);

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

  const hydrateTursoWorkspace = useCallback(async () => {
    try {
      const [remotePlans, remoteFriends, remotePosts] = await Promise.all([
        fetchPlansFromTurso().catch(() => []),
        fetchMyFriends().catch(() => []),
        fetchCommunityFeed().catch(() => []),
      ]);
      setState((prev) => ({
        ...prev,
        plans: remotePlans,
        friends: remoteFriends,
        feedPosts: remotePosts,
      }));
      if (remotePlans.length > 0) {
        setActivePlan(remotePlans[0]);
      } else {
        setActivePlan((prev) =>
          prev.title.trim() ? prev : createBlankPlan(state.templates[0], undefined, state.useCalendarDates)
        );
      }
    } catch (err) {
      console.error('Turso workspace sync warning:', err);
    }
  }, [state.templates, state.useCalendarDates]);

  const refreshFriends = useCallback(async () => {
    try {
      const remoteFriends = await fetchMyFriends();
      setState((prev) => ({ ...prev, friends: remoteFriends }));
    } catch (err) {
      console.error('Friends refresh warning:', err);
    }
  }, []);

  const handleAuthSuccess = useCallback(
    (user: AuthUser) => {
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
          city: user.city,
          specialty: user.specialty,
          bio: user.bio,
          avatarInitials: user.avatarInitials,
          avatarColor: user.avatarColor,
        },
      }));

      if (user.mustChangePassword) {
        navigate(CHANGE_PASSWORD_ROUTE, { replace: true });
        return;
      }

      void hydrateTursoWorkspace();
      navigate(pendingTargetPath || APP_ROUTES.home, { replace: true });
    },
    [hydrateTursoWorkspace, navigate, pendingTargetPath]
  );

  const handleLogout = useCallback(async () => {
    setShowProfileMenu(false);
    await logoutSession();
    clearLocalWorkspaceState();
    const clean = createInitialSeedState();
    setState(clean);
    setActivePlan(createBlankPlan(clean.templates[0], undefined, clean.useCalendarDates));
    setSelectedCourseId('');
    setActiveCollabRoomId('');
    setPendingTargetPath(APP_ROUTES.home);
    setAuthUser(null);
    navigate(LOGIN_ROUTE, { replace: true });
  }, [navigate]);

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

  // Map secondary routes (plans / curriculum) to the Planificar dock slot
  const activeDockId: AppTab =
    activeTab === 'plans' || activeTab === 'curriculum' ? 'planner' : activeTab;

  const isPlanningSubRoute =
    activeTab === 'planner' || activeTab === 'plans' || activeTab === 'curriculum';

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

  const handleStartNewPlan = (templateId?: string) => {
    const tpl = templateId
      ? state.templates.find((t) => t.id === templateId)
      : state.templates[0];
    const defaultCourse = state.courses.find((c) => c.context === (tpl?.context ?? 'escolar'));
    const blank = createBlankPlan(tpl, defaultCourse, state.useCalendarDates);
    setActivePlan(blank);
    navigateToTab('planner');
    setShowProfileMenu(false);
  };

  const handleOpenPlan = (planId: string) => {
    const found = state.plans.find((p) => p.id === planId);
    if (!found) return;
    setActivePlan(found);
    navigateToTab('planner');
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
    if (authUser) {
      void savePlanToTurso(savedPlan).catch((err) => {
        console.error('Error saving plan to Turso:', err);
      });
    }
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
    if (authUser) {
      void savePlanToTurso(copy).catch(() => {});
    }
  };

  const handleDeletePlan = (planId: string) => {
    setState((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== planId),
    }));
    if (authUser) {
      void deletePlanFromTurso(planId).catch(() => {});
    }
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

  const handleAddCourse = (courseData: Omit<Course, 'id'>) => {
    const newCourse: Course = {
      ...courseData,
      id: `course-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, courses: [...prev.courses, newCourse] }));
    setSelectedCourseId(newCourse.id);
  };

  const handleUpdateCourse = (updated: Course) => {
    setState((prev) => ({
      ...prev,
      courses: prev.courses.map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const handleDeleteCourse = (courseId: string) => {
    setState((prev) => {
      const remaining = prev.courses.filter((c) => c.id !== courseId);
      if (selectedCourseId === courseId) {
        setSelectedCourseId(remaining[0]?.id ?? '');
      }
      return { ...prev, courses: remaining };
    });
  };

  const handleAddEvent = (eventData: Omit<CalendarEvent, 'id'>) => {
    const newEvent: CalendarEvent = {
      ...eventData,
      id: `ev-${Date.now()}`,
    };
    setState((prev) => ({ ...prev, events: [...prev.events, newEvent] }));
  };

  const handleToggleEventCompleted = (eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === eventId ? { ...e, completed: !e.completed } : e
      ),
    }));
  };

  const handleDeleteEvent = (eventId: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== eventId),
    }));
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
      city: nextProfile.city,
      specialty: nextProfile.specialty,
      bio: nextProfile.bio,
      avatarColor: nextProfile.avatarColor,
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
        city: user.city,
        specialty: user.specialty,
        bio: user.bio,
        avatarInitials: user.avatarInitials,
        avatarColor: user.avatarColor,
        levelsTaught: nextProfile.levelsTaught,
      },
    }));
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
  };

  const handleRespondFriendRequest = async (
    targetUserId: string,
    action: 'accept' | 'decline'
  ) => {
    if (!authUser) return;
    await respondToFriendRequest(targetUserId, action);
    await refreshFriends();
  };

  const handleRemoveFriend = async (targetUserId: string) => {
    if (!authUser) return;
    await removeOrCancelFriend(targetUserId);
    await refreshFriends();
  };

  const handleCreateCollabRoom = (title: string, collaboratorIds: string[]) => {
    const blank = createBlankPlan(state.templates[0], state.courses[0], false);
    const room: CollabRoom = {
      id: `room-${Date.now()}`,
      title,
      updatedAt: 'Ahora',
      lastActivity: `${getDisplayFirstName(state.profile.name)} creó la sala`,
      collaboratorIds,
      plan: { ...blank, title },
      messages: [],
    };
    setState((prev) => ({ ...prev, collabRooms: [room, ...prev.collabRooms] }));
    setActiveCollabRoomId(room.id);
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
  };

  const handleToggleCollabRoomMember = (roomId: string, friendId: string) => {
    setState((prev) => ({
      ...prev,
      collabRooms: prev.collabRooms.map((r) => {
        if (r.id !== roomId) return r;
        const exists = r.collaboratorIds.includes(friendId);
        return {
          ...r,
          collaboratorIds: exists
            ? r.collaboratorIds.filter((id) => id !== friendId)
            : [...r.collaboratorIds, friendId],
        };
      }),
    }));
  };

  const handleSendCollabMessage = (roomId: string, text: string, sectionTag?: string) => {
    setState((prev) => ({
      ...prev,
      collabRooms: appendCollabMessage(prev.collabRooms, roomId, prev.profile, text, sectionTag),
    }));
  };

  const handleSaveCollabCopy = (plan: LessonPlan) => {
    const copy = clonePlanFromFeed(plan, getTodayISO());
    setState((prev) => ({ ...prev, plans: [copy, ...prev.plans] }));
    if (authUser) {
      void savePlanToTurso(copy).catch(() => {});
    }
  };

  const avatarTextColor =
    state.profile.avatarColor === '#7CD4FA' ||
    state.profile.avatarColor === '#85E8A8' ||
    state.profile.avatarColor === '#E8EE63'
      ? '#111214'
      : '#FFFFFF';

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
                style={{ backgroundColor: state.profile.avatarColor, color: avatarTextColor }}
                className="flex h-10 w-10 items-center justify-center rounded-full font-display text-xs font-bold hover:opacity-90 transition-opacity"
              >
                {state.profile.avatarInitials}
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
        {/* Clean Contextual Sub-Bar for Planning Suite (Editor · Biblioteca · Buscador OA) */}
        {isPlanningSubRoute && (
          <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-full bg-[#F4F5F7] p-1 w-fit">
            {(
              [
                { id: 'planner', label: 'Editor' },
                { id: 'plans', label: `Biblioteca (${state.plans.length})` },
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
                    posts={state.feedPosts}
                    canUseCollaborate={caps.canUseCollaborate}
                    onPublishPlan={(planId, commentary) => void handlePublishPlanToFeed(planId, commentary)}
                    onToggleLike={(postId) => void handleToggleFeedLike(postId)}
                    onAddComment={(postId, text) => void handleAddFeedComment(postId, text)}
                    onClonePlan={handleCloneFeedPlan}
                    onSendFriendRequest={handleSendFriendRequest}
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
                    templates={state.templates}
                    roleMode={state.roleMode}
                    subscriptionTier={state.subscriptionTier}
                    onSavePlan={handleSavePlan}
                    onCreateNewPlan={handleStartNewPlan}
                    onSaveTemplate={handleSaveTemplate}
                    onOpenCurriculumSearch={() => navigateToTab('curriculum')}
                    onOpenPricing={() => navigateToTab('pricing')}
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
                      onSelectRoom={setActiveCollabRoomId}
                      onCreateRoom={handleCreateCollabRoom}
                      onUpdateRoomPlan={handleUpdateCollabRoomPlan}
                      onToggleRoomMember={handleToggleCollabRoomMember}
                      onSendMessage={handleSendCollabMessage}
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
                    feedPosts={state.feedPosts}
                    canUseCollaborate={caps.canUseCollaborate}
                    onUpdateProfile={handleUpdateProfile}
                    onTogglePlanPublic={handleTogglePlanPublic}
                    onOpenPlan={handleOpenPlan}
                    onPublishToFeed={(planId) => void handlePublishPlanToFeed(planId)}
                    onSendFriendRequest={handleSendFriendRequest}
                    onRespondFriendRequest={handleRespondFriendRequest}
                    onRemoveFriend={handleRemoveFriend}
                    onStartCollabWithFriend={handleStartCollabWithFriend}
                    onOpenFeed={() => navigateToTab('feed')}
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
    <Routes>
      <Route path="/" element={<LandingPage onEnterApp={handleEnterApp} />} />
      <Route
        path={PRIVACY_ROUTE}
        element={<PrivacyPolicyPage onEnterApp={() => handleEnterApp()} />}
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
            onFriendChanged={() => {
              if (authUser) void refreshFriends();
            }}
            onClonePlan={
              authUser
                ? (plan) => {
                    handleCloneFeedPlan(plan);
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
            onFriendChanged={() => {
              if (authUser) void refreshFriends();
            }}
            onClonePlan={
              authUser
                ? (plan) => {
                    handleCloneFeedPlan(plan);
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
          !authUser ? (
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
  );
}
