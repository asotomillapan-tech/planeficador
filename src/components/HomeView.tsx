import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Asterisk,
  BookOpen,
  FilePenLine,
  FilePlus2,
  Lock,
  Plus,
  SlidersHorizontal,
  Timer,
  TrendingUp,
} from 'lucide-react';
import {
  AppTab,
  CalendarEvent,
  CalendarEventType,
  Course,
  LessonPlan,
  PlanTemplate,
  SubscriptionTier,
  UserRoleMode,
} from '../types';
import { CURRICULUM_OAS } from '../data/curriculum';
import {
  calculateCourseAverage,
  calculateOACoverage,
  DAY_NAMES_SHORT,
  getUpcomingExamReminders,
} from '../utils/curriculumLogic';
import { getPlanCapabilities } from '../utils/subscriptionLogic';
import { getTodayISO } from '../utils/storage';
import {
  formatChileanGrade,
  getCourseTheme,
  getGradeChipClasses,
} from '../utils/themeTokens';
import {
  QUICK_ACCESS_TONES,
  QuickAccessId,
  QuickAccessItemPref,
  getDefaultQuickAccessPrefs,
  getQuickAccessEntry,
  isQuickAccessItemLocked,
} from '../utils/quickAccessLogic';
import { renderQuickAccessIcon } from './QuickAccessEditorModal';
import { OACoverageRing, TacticalBoardIllustration } from './TacticalIllustrations';

interface HomeViewProps {
  plans: LessonPlan[];
  courses: Course[];
  events: CalendarEvent[];
  templates: PlanTemplate[];
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  isAdmin?: boolean;
  useCalendarDates: boolean;
  quickAccessPrefs?: QuickAccessItemPref[];
  onOpenQuickAccessEditor?: () => void;
  onNavigate: (tab: AppTab) => void;
  onStartNewPlan: (templateId?: string) => void;
  onOpenPlan: (planId: string) => void;
  onQuickAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onSelectCourse: (courseId: string) => void;
  onOpenPricing: () => void;
  onLaunchLiveCourtMode?: (plan: LessonPlan) => void;
}

interface TimelineItem {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  subtitle: string;
  room?: string;
  tagLabel?: string;
  tagClass?: string;
  secondTag?: string;
  accentBar: string;
  isPast?: boolean;
  onClick: () => void;
}

function getNextScheduleLabel(course: Course, todayDow: number): string {
  if (course.schedule.length === 0) {
    return course.context === 'academia' ? 'Academia' : 'Flexible';
  }
  const hasToday = course.schedule.some((s) => s.dayOfWeek === todayDow);
  if (hasToday) return 'Hoy';
  const tomorrowDow = todayDow === 7 ? 1 : todayDow + 1;
  if (course.schedule.some((s) => s.dayOfWeek === tomorrowDow)) return 'Mañana';
  const sorted = [...course.schedule].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  return DAY_NAMES_SHORT[sorted[0].dayOfWeek] ?? 'Semana';
}

export const HomeView: React.FC<HomeViewProps> = ({
  plans,
  courses,
  events,
  templates,
  roleMode,
  subscriptionTier,
  isAdmin = false,
  useCalendarDates,
  quickAccessPrefs,
  onOpenQuickAccessEditor,
  onNavigate,
  onStartNewPlan,
  onOpenPlan,
  onQuickAddEvent,
  onSelectCourse,
  onOpenPricing,
  onLaunchLiveCourtMode,
}) => {
  const caps = useMemo(() => getPlanCapabilities(subscriptionTier), [subscriptionTier]);
  const isCoachMode = roleMode === 'entrenador' && caps.canUseCoachMode;
  const [mobileSection, setMobileSection] = useState<'hoy' | 'cursos' | 'recientes'>('hoy');
  const todayISO = getTodayISO();
  const now = new Date();
  const todayDow = now.getDay() === 0 ? 7 : now.getDay();
  const currentTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const coverage = useMemo(
    () => calculateOACoverage(plans, courses, CURRICULUM_OAS),
    [plans, courses]
  );
  const upcomingReminders = useMemo(
    () => getUpcomingExamReminders(events, todayISO, 21),
    [events, todayISO]
  );
  const nextExam = upcomingReminders.find((r) => r.event.type === 'examen') ?? upcomingReminders[0] ?? null;

  const recentPlans = useMemo(
    () =>
      [...plans]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 3),
    [plans]
  );

  // Collect recent grades across all courses for the Grades chip matrix (Image 1)
  const allGradeScores = useMemo(() => {
    const scores: Array<{ id: string; score: number; courseId: string; title: string }> = [];
    for (const c of courses) {
      for (const st of c.students) {
        for (const g of st.grades) {
          scores.push({ id: `${c.id}-${st.id}-${g.id}`, score: g.score, courseId: c.id, title: `${st.name} · ${g.title}` });
        }
      }
    }
    return scores;
  }, [courses]);

  const globalGradeAvg = useMemo(() => {
    if (allGradeScores.length === 0) return null;
    const sum = allGradeScores.reduce((acc, g) => acc + g.score, 0);
    return Math.round((sum / allGradeScores.length) * 10) / 10;
  }, [allGradeScores]);

  // Total OA progress fraction for the bold black progress bar card
  const totalCoveredOAs = coverage.reduce((acc, c) => acc + c.coveredOACodes.length, 0);
  const totalLevelOAs = Math.max(
    coverage.reduce((acc, c) => acc + c.totalLevelOAs, 0),
    1
  );
  const overallProgressPct = Math.min(100, Math.round((totalCoveredOAs / totalLevelOAs) * 100));

  const courseIndexMap = useMemo(
    () => new Map(courses.map((c, idx) => [c.id, idx])),
    [courses]
  );
  const courseNameMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c.name])),
    [courses]
  );

  // Quick-add event inline state
  const [showQuickEvent, setShowQuickEvent] = useState(false);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayISO);
  const [evTime, setEvTime] = useState('09:30');
  const [evType, setEvType] = useState<CalendarEventType>('examen');
  const [evCourseId, setEvCourseId] = useState(courses[0]?.id ?? '');
  const [quickError, setQuickError] = useState('');

  const handleCreateQuickEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) {
      setQuickError('Escribe un título para el evento o evaluación.');
      return;
    }
    onQuickAddEvent({
      title: evTitle.trim(),
      date: evDate,
      startTime: evTime,
      endTime: evTime,
      type: evType,
      courseId: evCourseId || undefined,
      notes: 'Creado desde la agenda rápida del Resumen.',
      reminderDaysBefore: evType === 'examen' ? 3 : 1,
    });
    setEvTitle('');
    setQuickError('');
    setShowQuickEvent(false);
  };

  // Build vertical agenda timeline items (today's events + today's recurring slots, or next upcoming events)
  const timelineItems: TimelineItem[] = useMemo(() => {
    const items: TimelineItem[] = [];

    // 1. Today's recurring course schedules
    courses.forEach((course, idx) => {
      const theme = getCourseTheme(idx);
      course.schedule
        .filter((s) => s.dayOfWeek === todayDow)
        .forEach((slot) => {
          items.push({
            id: `slot-${course.id}-${slot.id}`,
            startTime: slot.startTime,
            endTime: slot.endTime,
            title: course.name,
            subtitle: course.level,
            room: slot.location,
            tagLabel: course.context === 'academia' ? 'Entrenamiento' : 'Clase',
            tagClass: `${theme.softBg} ${theme.softText}`,
            accentBar: theme.accentBar,
            isPast: slot.endTime < currentTimeStr,
            onClick: () => onSelectCourse(course.id),
          });
        });
    });

    // 2. Today's or upcoming calendar events
    const relevantEvents = events
      .filter((ev) => !ev.completed && ev.date >= todayISO)
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
      .slice(0, 5);

    relevantEvents.forEach((ev) => {
      const cIdx = ev.courseId ? courseIndexMap.get(ev.courseId) ?? 0 : 2;
      const theme = getCourseTheme(cIdx);
      const isToday = ev.date === todayISO;
      items.push({
        id: `ev-${ev.id}`,
        startTime: ev.startTime,
        endTime: ev.endTime && ev.endTime !== ev.startTime ? ev.endTime : ev.startTime,
        title: ev.title,
        subtitle: ev.courseId ? courseNameMap.get(ev.courseId) ?? ev.type : ev.type,
        room: isToday ? 'Hoy' : ev.date.slice(5),
        tagLabel: ev.type === 'examen' ? 'Evaluación' : ev.type === 'entrenamiento' ? 'Academia' : 'Agenda',
        tagClass:
          ev.type === 'examen'
            ? 'bg-[#FCEEEC] text-[#B84A47]'
            : 'bg-[#F4F4F4] text-[#2E2E2E]',
        secondTag: ev.planId ? 'Con planif.' : undefined,
        accentBar: ev.type === 'examen' ? 'bg-[#F26666]' : theme.accentBar,
        isPast: isToday && ev.startTime < currentTimeStr,
        onClick: () => (ev.planId ? onOpenPlan(ev.planId) : onNavigate('calendar')),
      });
    });

    // If no items today, also pull next weekday course blocks so the schedule feels alive
    if (items.length < 3) {
      courses.forEach((course, idx) => {
        const theme = getCourseTheme(idx);
        const firstSlot = course.schedule[0];
        if (!firstSlot) return;
        const already = items.some((i) => i.title === course.name);
        if (!already) {
          items.push({
            id: `next-${course.id}-${firstSlot.id}`,
            startTime: firstSlot.startTime,
            endTime: firstSlot.endTime,
            title: course.name,
            subtitle: `${DAY_NAMES_SHORT[firstSlot.dayOfWeek]} · ${course.level}`,
            room: firstSlot.location,
            tagLabel: 'Horario',
            tagClass: `${theme.softBg} ${theme.softText}`,
            accentBar: theme.accentBar,
            onClick: () => onSelectCourse(course.id),
          });
        }
      });
    }

    return items
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .slice(0, 6);
  }, [courses, events, todayDow, todayISO, currentTimeStr, courseIndexMap, courseNameMap, onSelectCourse, onOpenPlan, onNavigate]);

  // Determine where to show the crisp jet-black current-time divider line
  const dividerIndex = useMemo(() => {
    const idx = timelineItems.findIndex((i) => !i.isPast);
    return idx === -1 ? Math.min(1, timelineItems.length) : idx;
  }, [timelineItems]);

  // Build 5 vibrant bento tiles + 1 stacked summary tile (3x2 grid matching Image 1)
  const bentoTiles = useMemo(() => {
    const tiles: Array<{
      id: string;
      topLabel: string;
      title: string;
      metric: string;
      themeIdx: number;
      decorType: 'pie' | 'bars' | 'rings' | 'wave' | 'atom';
      onClick: () => void;
    }> = [];

    const decorOrder: Array<'pie' | 'bars' | 'rings' | 'wave' | 'atom'> = [
      'pie',
      'bars',
      'rings',
      'wave',
      'atom',
    ];

    courses.slice(0, 3).forEach((course, idx) => {
      const m = coverage.find((c) => c.courseId === course.id);
      const avg = calculateCourseAverage(course.students);
      tiles.push({
        id: course.id,
        topLabel: getNextScheduleLabel(course, todayDow),
        title: course.name,
        metric:
          avg !== null
            ? `Prom. ${formatChileanGrade(avg)} · ${m?.coveragePct ?? 0}% OA`
            : `${m?.coveragePct ?? 0}% OA cubiertos`,
        themeIdx: idx,
        decorType: decorOrder[idx % decorOrder.length],
        onClick: () => onSelectCourse(course.id),
      });
    });

    // Quick-action Bento Tile: Planificador (Lavender or next color)
    tiles.push({
      id: 'quick-planner',
      topLabel: roleMode === 'estudiante' ? 'Guía paso a paso' : 'Acceso rápido',
      title: 'Planificador',
      metric: 'Editor + Asistente IA',
      themeIdx: 3,
      decorType: 'wave',
      onClick: () => onStartNewPlan(),
    });

    // Quick-action Bento Tile: Buscador OA & Bases MINEDUC (Mint)
    tiles.push({
      id: 'quick-oa',
      topLabel: 'MINEDUC',
      title: 'Buscador OA',
      metric: 'Sala Cuna a IV° M',
      themeIdx: 4,
      decorType: 'atom',
      onClick: () => onNavigate('curriculum'),
    });

    return tiles.slice(0, 5);
  }, [courses, coverage, todayDow, roleMode, onSelectCourse, onStartNewPlan, onNavigate]);

  const effectiveQuickAccess = useMemo(
    () =>
      quickAccessPrefs && quickAccessPrefs.length > 0
        ? quickAccessPrefs
        : getDefaultQuickAccessPrefs(subscriptionTier, roleMode),
    [quickAccessPrefs, subscriptionTier, roleMode]
  );

  const handleQuickAccessAction = (id: QuickAccessId) => {
    const entry = getQuickAccessEntry(id);
    if (!entry) return;
    if (isQuickAccessItemLocked(entry, subscriptionTier, isAdmin)) {
      onOpenPricing();
      return;
    }
    if (id === 'new_plan') {
      onStartNewPlan();
      return;
    }
    if (id === 'live_court') {
      if (onLaunchLiveCourtMode && recentPlans[0]) {
        onLaunchLiveCourtMode(recentPlans[0]);
      } else {
        onStartNewPlan();
      }
      return;
    }
    if (entry.targetTab) {
      onNavigate(entry.targetTab);
    }
  };

  const renderQuickAccessSection = (variant: 'free' | 'dashboard') => (
    <section aria-label="Accesos rápidos editables" data-testid="quick-access-section">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-sm sm:text-base font-semibold text-[#0F0F0F] truncate">
            Accesos rápidos
          </h2>
          <span className="hidden sm:inline text-xs text-[#808080]">
            Personalizables
          </span>
        </div>
        {onOpenQuickAccessEditor && (
          <button
            type="button"
            data-testid="edit-quick-access-btn"
            onClick={onOpenQuickAccessEditor}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F4F4F4] px-3 py-1.5 text-xs font-semibold text-[#0F0F0F] hover:bg-[#E5E5E5] transition-colors shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>
        )}
      </div>

      <div
        className={
          variant === 'free'
            ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 sm:gap-3'
            : 'grid grid-cols-2 gap-2.5 sm:grid-cols-4'
        }
      >
        {effectiveQuickAccess.map((item) => {
          const entry = getQuickAccessEntry(item.id);
          if (!entry) return null;
          const toneStyle = QUICK_ACCESS_TONES[item.tone] ?? QUICK_ACCESS_TONES[entry.defaultTone];
          const locked = isQuickAccessItemLocked(entry, subscriptionTier, isAdmin);
          const title = isCoachMode && entry.coachLabel ? entry.coachLabel : entry.label;
          const subtitle = isCoachMode && entry.coachSubtitle ? entry.coachSubtitle : entry.subtitle;

          return (
            <button
              key={item.id}
              type="button"
              data-testid={`quick-access-tile-${item.id}`}
              onClick={() => handleQuickAccessAction(item.id)}
              className={`group relative flex min-h-[86px] sm:min-h-[92px] flex-col justify-between rounded-[22px] p-3.5 text-left transition-transform active:scale-[0.98] hover:-translate-y-0.5 ${toneStyle.bg} ${toneStyle.text} ${
                locked ? 'opacity-80' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-xl shrink-0 ${toneStyle.iconBg}`}
                >
                  {renderQuickAccessIcon(item.id, roleMode, 'h-4 w-4')}
                </span>
                {locked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                    <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    {entry.requiresTier === 'pro' ? 'Pro' : 'Plus'}
                  </span>
                ) : (
                  <ArrowRight
                    className="h-3.5 w-3.5 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="mt-2.5 min-w-0">
                <p className="font-display text-sm font-bold leading-tight truncate">
                  {title}
                </p>
                <p className={`mt-0.5 text-[11px] leading-snug truncate ${toneStyle.subtext}`}>
                  {subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );

  const lastPlan = recentPlans[0] ?? null;

  const renderContinueLastPlanBanner = () => {
    if (!lastPlan) return null;
    const courseName = lastPlan.courseId ? courseNameMap.get(lastPlan.courseId) : undefined;
    return (
      <section
        aria-label="Continuar última planificación"
        data-testid="home-continue-last-plan"
        className="flex flex-col gap-3 rounded-[24px] border border-[#E5E5E5] bg-white p-4 sm:flex-row sm:items-center sm:justify-between shadow-[0_2px_10px_rgba(17,18,20,0.03)]"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4F4F4] text-[#0F0F0F]">
            <FilePenLine className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#808080]">
              Continuar donde quedaste
            </p>
            <p className="mt-0.5 font-display text-sm sm:text-[15px] font-bold text-[#0F0F0F] truncate">
              {lastPlan.title || 'Planificación sin título'}
            </p>
            <p className="mt-0.5 text-xs text-[#808080] truncate tabular-nums">
              {courseName || lastPlan.level}
              {lastPlan.oaCodes.length > 0 ? ` · ${lastPlan.oaCodes.slice(0, 2).join(', ')}` : ''}
              {' · '}
              {lastPlan.durationMinutes} min
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onLaunchLiveCourtMode && (
            <button
              type="button"
              onClick={() => onLaunchLiveCourtMode(lastPlan)}
              className="inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#C7FF2E] px-3.5 py-2 text-xs font-bold text-[#0F0F0F] hover:brightness-95 transition-all whitespace-nowrap"
            >
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>En Cancha</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenPlan(lastPlan.id)}
            className="inline-flex min-h-[40px] flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2E] transition-colors whitespace-nowrap"
          >
            <span>Seguir editando</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  };

  if (subscriptionTier === 'free') {
    return (
      <div className="space-y-5 sm:space-y-6" data-testid="free-tier-home">
        {/* Clean Base Gratis Focus Banner (Upgrade card moves below plans on mobile for immediate utility) */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-[26px] sm:rounded-[30px] bg-[#C7FF2E] p-5 sm:p-7 text-[#0F0F0F] lg:col-span-7 flex flex-col justify-between">
            <div className="space-y-1.5 sm:space-y-2">
              <p className="font-mono text-[11px] sm:text-xs font-semibold text-[#0F0F0F]/70">
                Cuenta Base Gratis · {roleMode === 'estudiante' ? 'Estudiante' : 'Profesor'}
              </p>
              <h2 className="font-display text-xl sm:text-3xl font-bold tracking-tight">
                Tu espacio para planificar y compartir
              </h2>
              <p className="hidden sm:block text-sm text-[#0F0F0F]/80 max-w-lg">
                Crea planificaciones guardadas en la nube con PDF horizontal MINEDUC y explora clases reales en el Feed público.
              </p>
            </div>
            <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onStartNewPlan()}
                className="inline-flex min-h-[44px] flex-1 sm:flex-none justify-center items-center gap-2 rounded-full bg-[#0F0F0F] px-4 sm:px-5 py-2 text-xs font-bold text-white hover:bg-[#2E2E2E]"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                Nueva clase
              </button>
              <button
                type="button"
                onClick={() => onNavigate('feed')}
                className="inline-flex min-h-[44px] flex-1 sm:flex-none justify-center items-center gap-2 rounded-full bg-white px-4 sm:px-5 py-2 text-xs font-bold text-[#0F0F0F] hover:bg-[#F4F4F4]"
              >
                Explorar Feed
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="hidden lg:flex rounded-[30px] bg-[#0F0F0F] p-6 sm:p-7 text-white lg:col-span-5 flex-col justify-between">
            <div className="space-y-2">
              <p className="font-mono text-[11px] font-semibold text-[#C7FF2E]">
                BETA CERRADA · Plus $2.990 · Entrenador $3.490 · Pro $5.490/mes · Pack 3 meses especial
              </p>
              <h3 className="font-display text-xl font-bold">
                Elige el plan exacto para tu trabajo
              </h3>
              <p className="text-xs leading-relaxed text-white/75">
                Desbloquea libro de notas 1,0–7,0, calendario, salas colaborativas, Modo Entrenador, Modo Clase en Cancha, Pruebas Físicas, Cobertura OA o Asistente Pedagógico IA.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenPricing}
                className="inline-flex min-h-[40px] items-center rounded-full bg-[#C7FF2E] px-5 py-2 text-xs font-bold text-[#0F0F0F] hover:bg-[#B8F01D]"
              >
                Ver planes mensuales
              </button>
            </div>
          </div>
        </section>

        {/* Editable Quick Access Grid */}
        {renderQuickAccessSection('free')}

        {/* 1-Click Resume Last Plan */}
        {renderContinueLastPlanBanner()}

        {/* Recent Saved Plans */}
        <section aria-label="Tus planificaciones guardadas">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#0F0F0F]">
              Planificaciones guardadas ({plans.length})
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('plans')}
              className="min-h-[36px] inline-flex items-center text-xs font-medium text-[#808080] hover:text-[#0F0F0F]"
            >
              Ver biblioteca
            </button>
          </div>
          {recentPlans.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-[#D4D4D4] bg-white p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
              <div className="flex items-center gap-4">
                <TacticalBoardIllustration variant="plans" className="hidden sm:block w-24 h-16 shrink-0" />
                <div className="space-y-1">
                  <p className="font-display text-sm sm:text-base font-bold text-[#0F0F0F]">
                    Aún no tienes planificaciones guardadas
                  </p>
                  <p className="text-xs text-[#525252] leading-relaxed">
                    Empieza con una plantilla MINEDUC o explora el Buscador de OA para precargar los objetivos del nivel.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartNewPlan()}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-bold text-[#C7FF2E] hover:bg-[#2E2E2E] transition-colors"
                >
                  <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Crear primera clase</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('curriculum')}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white border border-[#E5E5E5] px-4 py-2 text-xs font-semibold text-[#0F0F0F] hover:bg-[#F4F4F4] transition-colors"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Explorar OA</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:gap-3 sm:grid-cols-3">
              {recentPlans.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onOpenPlan(plan.id)}
                  className="flex min-h-[104px] sm:min-h-[136px] flex-col justify-between rounded-[22px] border border-[#E5E5E5] bg-white p-4 text-left hover:border-[#0F0F0F]/30 transition-colors"
                >
                  <div>
                    <p className="text-[11px] text-[#808080]">{plan.level}</p>
                    <p className="mt-1 font-display text-sm font-semibold text-[#0F0F0F] line-clamp-2">
                      {plan.title || 'Planificación sin título'}
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#F4F4F4] pt-2 text-[11px] text-[#808080]">
                    <span className="font-mono truncate">{plan.oaCodes.join(', ') || 'Sin OA'}</span>
                    <span className="font-mono font-semibold text-[#0F0F0F]">{plan.durationMinutes}m</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Compact Mobile Upgrade Banner at bottom so actions stay above the fold */}
        <section className="lg:hidden rounded-[24px] bg-[#0F0F0F] p-4 text-white flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-semibold text-[#C7FF2E]">
              BETA · Plus $2.990 · Entrenador $3.490 · Pro $5.490 · Pack 3m
            </p>
            <p className="mt-0.5 font-display text-sm font-bold truncate">
              Desbloquea notas, cancha o IA
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPricing}
            className="inline-flex min-h-[40px] shrink-0 items-center rounded-full bg-[#C7FF2E] px-4 py-1.5 text-xs font-bold text-[#0F0F0F]"
          >
            Ver planes
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1-Click Resume Last Plan Banner */}
      {renderContinueLastPlanBanner()}

      {/* MOBILE-FIRST TOP BLOCK: Editable Quick Access + Compact Segmented Tab Switcher */}
      <div className="lg:hidden space-y-4">
        {renderQuickAccessSection('dashboard')}

        <div
          role="tablist"
          aria-label="Secciones del inicio"
          className="grid grid-cols-3 gap-1 rounded-full bg-[#F4F4F4] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileSection === 'hoy'}
            onClick={() => setMobileSection('hoy')}
            className={`min-h-[40px] rounded-full px-2 text-xs font-semibold transition-colors ${
              mobileSection === 'hoy'
                ? 'bg-[#0F0F0F] text-white shadow-sm'
                : 'text-[#808080] hover:text-[#0F0F0F]'
            }`}
          >
            Hoy ({timelineItems.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileSection === 'cursos'}
            onClick={() => setMobileSection('cursos')}
            className={`min-h-[40px] rounded-full px-2 text-xs font-semibold transition-colors ${
              mobileSection === 'cursos'
                ? 'bg-[#0F0F0F] text-white shadow-sm'
                : 'text-[#808080] hover:text-[#0F0F0F]'
            }`}
          >
            {isCoachMode ? 'Planteles' : 'Cursos'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileSection === 'recientes'}
            onClick={() => setMobileSection('recientes')}
            className={`min-h-[40px] rounded-full px-2 text-xs font-semibold transition-colors ${
              mobileSection === 'recientes'
                ? 'bg-[#0F0F0F] text-white shadow-sm'
                : 'text-[#808080] hover:text-[#0F0F0F]'
            }`}
          >
            Recientes ({plans.length})
          </button>
        </div>
      </div>

      {/* Main Reference-Inspired 2-Column Split (Overview) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN (5 cols): Vertical Hourly Schedule Timeline (Image 1 Left) */}
        <section
          aria-label="Agenda del día"
          className={`lg:col-span-5 ${mobileSection === 'hoy' ? 'block' : 'hidden lg:block'}`}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-[#0F0F0F]">
                {isCoachMode ? 'Agenda de entrenamientos' : 'Agenda diaria'}
              </h2>
              <span className="text-xs text-[#808080]">
                {isCoachMode ? 'Modo Entrenador' : useCalendarDates ? 'Horarios y eventos' : 'Modo flexible'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowQuickEvent((prev) => !prev)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#F4F4F4] px-3 py-1 text-xs font-medium text-[#0F0F0F] hover:bg-[#E5E5E5] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Agregar
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#808080] hover:text-[#0F0F0F] transition-colors"
              >
                Calendario
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Inline Quick Event Form */}
          {showQuickEvent && (
            <form
              onSubmit={handleCreateQuickEvent}
              className="mb-4 space-y-3 rounded-3xl border border-[#E5E5E5] bg-[#F4F4F4] p-4"
            >
              <div>
                <label htmlFor="quick-ev-title" className="block text-xs font-medium text-[#525252]">
                  Evento, clase o evaluación
                </label>
                <input
                  id="quick-ev-title"
                  type="text"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Ej. Test de Navette 5°A"
                  className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-white px-3.5 py-2 text-sm text-[#0F0F0F] focus:border-[#0F0F0F] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="quick-ev-date" className="block text-xs font-medium text-[#525252]">
                    Fecha
                  </label>
                  <input
                    id="quick-ev-date"
                    type="date"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-white px-3 py-2 font-mono text-xs text-[#0F0F0F]"
                  />
                </div>
                <div>
                  <label htmlFor="quick-ev-time" className="block text-xs font-medium text-[#525252]">
                    Hora
                  </label>
                  <input
                    id="quick-ev-time"
                    type="time"
                    value={evTime}
                    onChange={(e) => setEvTime(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-white px-3 py-2 font-mono text-xs text-[#0F0F0F]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="quick-ev-type" className="block text-xs font-medium text-[#525252]">
                    Tipo
                  </label>
                  <select
                    id="quick-ev-type"
                    value={evType}
                    onChange={(e) => setEvType(e.target.value as CalendarEventType)}
                    className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#0F0F0F]"
                  >
                    <option value="examen">Evaluación / Examen</option>
                    <option value="clase">Clase</option>
                    <option value="entrenamiento">Entrenamiento</option>
                    <option value="recordatorio">Recordatorio</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="quick-ev-course" className="block text-xs font-medium text-[#525252]">
                    Curso
                  </label>
                  <select
                    id="quick-ev-course"
                    value={evCourseId}
                    onChange={(e) => setEvCourseId(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-[#E5E5E5] bg-white px-3 py-2 text-xs text-[#0F0F0F]"
                  >
                    <option value="">Sin curso</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {quickError && <p className="text-xs text-[#B84A47]">{quickError}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowQuickEvent(false)}
                  className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#808080] hover:bg-black/5"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#0F0F0F] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#2E2E2E]"
                >
                  Guardar
                </button>
              </div>
            </form>
          )}

          {/* Vertical Hourly Timeline Cards */}
          <div className="space-y-2.5">
            {timelineItems.map((item, idx) => (
              <React.Fragment key={item.id}>
                {/* Jet-black current time indicator line (Image 1) */}
                {idx === dividerIndex && (
                  <div className="flex items-center gap-2.5 py-1">
                    <span className="w-11 text-right font-mono text-[11px] font-bold text-[#0F0F0F] tabular-nums shrink-0">
                      {currentTimeStr}
                    </span>
                    <div className="relative flex flex-1 items-center">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#0F0F0F] shrink-0" />
                      <div className="h-[1.5px] flex-1 bg-[#0F0F0F]" />
                    </div>
                  </div>
                )}

                <div className="flex items-stretch gap-3">
                  {/* Left Hour Tick */}
                  <div className="w-11 pt-2.5 text-right font-mono text-[11px] text-[#808080] tabular-nums shrink-0">
                    {item.startTime}
                  </div>

                  {/* Soft Rounded Card with Inner Vertical Accent Bar */}
                  <button
                    type="button"
                    onClick={item.onClick}
                    className={`group relative flex flex-1 items-stretch overflow-hidden rounded-2xl p-3.5 text-left transition-colors ${
                      item.isPast
                        ? 'bg-[#FAFAFA] opacity-70 hover:opacity-100'
                        : 'bg-[#F4F4F4] hover:bg-[#EAEAEA]'
                    }`}
                  >
                    {/* Inner slender rounded vertical color bar matching Images 1–3 */}
                    <span
                      className={`mr-3.5 w-1 shrink-0 rounded-full ${item.accentBar}`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs text-[#525252] tabular-nums">
                        {item.startTime}
                        {item.endTime !== item.startTime ? ` – ${item.endTime}` : ''}
                      </p>
                      <p className="mt-0.5 font-display text-[15px] font-semibold text-[#0F0F0F] truncate">
                        {item.title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#525252]">
                        <span className="truncate">{item.subtitle}</span>
                        {item.room && (
                          <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-[#2E2E2E]">
                            {item.room}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right subtle semantic pills */}
                    <div className="ml-2 flex flex-col items-end justify-start gap-1.5 shrink-0">
                      {item.tagLabel && (
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                            item.tagClass ?? 'bg-[#F4F4F4] text-[#2E2E2E]'
                          }`}
                        >
                          {item.tagLabel}
                        </span>
                      )}
                      {item.secondTag && (
                        <span className="rounded-lg bg-[#F2FFCC] px-2 py-0.5 text-[11px] font-semibold text-[#3B5200]">
                          {item.secondTag}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              </React.Fragment>
            ))}

            {/* Diagonal-hatched Reminder / Prep Slot Card (Hidden on small mobile since Quick Access is at top) */}
            <div className="hidden sm:flex items-stretch gap-3 pt-1">
              <div className="w-11 pt-2.5 text-right font-mono text-[11px] text-[#808080] tabular-nums shrink-0">
                17:00
              </div>
              <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-12">
                <button
                  type="button"
                  onClick={() => onStartNewPlan()}
                  className="flex flex-col justify-between rounded-2xl bg-[#F2FFCC] p-3.5 text-left hover:bg-[#E9FF9E] transition-colors sm:col-span-7"
                >
                  <div>
                    <p className="font-mono text-xs text-[#3B5200]">Espacio docente</p>
                    <p className="mt-0.5 font-display text-sm font-bold text-[#0F0F0F]">
                      Preparar próxima clase
                    </p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="rounded-md bg-white/85 px-2 py-0.5 text-[11px] font-semibold text-[#3B5200]">
                      Editor + Asistente IA
                    </span>
                    <span className="rounded-lg bg-[#0F0F0F] px-2.5 py-1 text-[11px] font-bold text-[#C7FF2E]">
                      Abrir
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('curriculum')}
                  className="bg-hatch-subtle flex flex-col justify-between rounded-2xl border border-[#E5E5E5] p-3.5 text-left hover:border-[#D4D4D4] transition-colors sm:col-span-5"
                >
                  <div>
                    <p className="font-mono text-[10px] text-[#808080]">MINEDUC</p>
                    <p className="mt-0.5 font-display text-sm font-semibold text-[#0F0F0F] leading-snug">
                      Bases y PDFs
                    </p>
                  </div>
                  <span className="mt-2 inline-flex w-fit rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#525252]">
                    {CURRICULUM_OAS.length} OA
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN (7 cols): Editable Quick Access (Desktop) + Colorful 3x2 Bento Grid + Exam/Progress + Grades + Quick Notes */}
        <div className="space-y-5 lg:col-span-7">
          {/* Desktop Editable Quick Access strip */}
          <div className="hidden lg:block">{renderQuickAccessSection('dashboard')}</div>

          {/* Courses + OA Coverage + Grades group (Controlled by "Cursos" tab on mobile) */}
          <div className={`space-y-5 ${mobileSection === 'cursos' ? 'block' : 'hidden lg:block'}`}>
            {/* 1. Vibrant 3x2 Bento Tiles (Direct match to Image 1 right top) */}
            <section aria-label="Cursos y accesos principales">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5">
              {bentoTiles.map((tile, idx) => {
                const theme = getCourseTheme(tile.themeIdx);
                return (
                  <motion.button
                    key={tile.id}
                    type="button"
                    initial={{ y: 8 }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.025, ease: [0.16, 1, 0.3, 1] }}
                    whileHover={{ y: -3, scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={tile.onClick}
                    className={`group relative flex min-h-[138px] sm:min-h-[148px] flex-col justify-between overflow-hidden rounded-[26px] p-4 sm:p-5 text-left ${theme.bg} ${theme.text}`}
                  >
                    <div className="relative z-10">
                      <p className={`text-[11px] font-medium ${theme.subtext}`}>
                        {tile.topLabel}
                      </p>
                      <h3 className="mt-1 font-display text-[17px] sm:text-[19px] font-semibold leading-tight tracking-tight line-clamp-2">
                        {tile.title}
                      </h3>
                    </div>

                    <div className={`relative z-10 mt-3 flex items-center gap-1 text-[11px] font-medium ${theme.subtext}`}>
                      <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate tabular-nums">{tile.metric}</span>
                    </div>

                    {/* Subtle Decorative Geometric Corner Graphic (matching Image 1 tiles) */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 80 80"
                      className="pointer-events-none absolute -right-2 -bottom-2 h-20 w-20 opacity-25 transition-transform group-hover:scale-105"
                    >
                      {tile.decorType === 'pie' && (
                        <>
                          <path d="M40 40 L40 8 A32 32 0 1 1 10 52 Z" fill={theme.decorColor} />
                          <path d="M35 35 L35 6 A29 29 0 0 0 9 46 Z" fill={theme.decorColor} opacity="0.6" />
                        </>
                      )}
                      {tile.decorType === 'bars' && (
                        <>
                          <rect x="14" y="42" width="12" height="30" rx="4" fill={theme.decorColor} />
                          <rect x="34" y="26" width="12" height="46" rx="4" fill={theme.decorColor} />
                          <rect x="54" y="14" width="12" height="58" rx="4" fill={theme.decorColor} />
                        </>
                      )}
                      {tile.decorType === 'rings' && (
                        <>
                          <circle cx="48" cy="48" r="24" fill="none" stroke={theme.decorColor} strokeWidth="6" />
                          <circle cx="48" cy="48" r="12" fill="none" stroke={theme.decorColor} strokeWidth="5" />
                        </>
                      )}
                      {tile.decorType === 'wave' && (
                        <path
                          d="M8 56 Q 24 24, 42 48 T 76 34"
                          fill="none"
                          stroke={theme.decorColor}
                          strokeWidth="7"
                          strokeLinecap="round"
                        />
                      )}
                      {tile.decorType === 'atom' && (
                        <>
                          <ellipse cx="44" cy="44" rx="26" ry="11" transform="rotate(35 44 44)" fill="none" stroke={theme.decorColor} strokeWidth="4" />
                          <ellipse cx="44" cy="44" rx="26" ry="11" transform="rotate(-35 44 44)" fill="none" stroke={theme.decorColor} strokeWidth="4" />
                          <circle cx="44" cy="44" r="5" fill={theme.decorColor} />
                        </>
                      )}
                    </svg>
                  </motion.button>
                );
              })}

              {/* 6th Tile: Light-Gray Stacked Summary Card (matching "+11 subjects" in Image 1) */}
              <motion.button
                type="button"
                initial={{ y: 8 }}
                animate={{ y: 0 }}
                transition={{ duration: 0.22, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onNavigate('plans')}
                className="group relative flex min-h-[138px] sm:min-h-[148px] flex-col items-center justify-center rounded-[26px] bg-[#EFF1F4] p-4 text-center transition-colors hover:bg-[#E5E5E5] shadow-[0_7px_0_-3px_#E2E5EA,0_13px_0_-6px_#E5E5E5]"
              >
                <Asterisk className="h-7 w-7 text-[#0F0F0F] transition-transform group-hover:rotate-45" aria-hidden="true" />
                <p className="mt-2 font-display text-base font-semibold text-[#0F0F0F]">
                  +{plans.length} planif.
                </p>
                <p className="mt-0.5 text-[11px] text-[#808080]">
                  {templates.length} plantillas · Biblioteca
                </p>
              </motion.button>
            </div>
          </section>

          {/* 2. Middle Row: Exam / OA Progress Card + Grades Chip Matrix (Image 1 Middle) */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {/* Exam & OA Progress Card with Sports Telemetry Ring + Progress Bar */}
            <section className="flex flex-col justify-between rounded-[24px] bg-[#F4F4F4] p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-[#0F0F0F] truncate">
                    {nextExam ? nextExam.event.title : 'Cobertura OA'}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#525252]">
                    {nextExam
                      ? nextExam.daysUntil === 0
                        ? 'Evaluación hoy'
                        : `Faltan ${nextExam.daysUntil} días · ${nextExam.event.date.slice(5)}`
                      : `${courses.length} cursos activos`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(nextExam ? 'calendar' : 'courses')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#0F0F0F] px-3.5 py-1 text-xs font-bold text-[#C7FF2E] hover:bg-[#2E2E2E] transition-colors shrink-0"
                >
                  Ir
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 flex items-center gap-4">
                <OACoverageRing
                  percentage={overallProgressPct}
                  size={64}
                  strokeWidth={6}
                  className="text-[#0F0F0F]"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between mb-1.5">
                    <span className="text-xs font-medium text-[#525252]">
                      Avance curricular OA
                    </span>
                    <span className="font-display text-xl font-bold text-[#0F0F0F] tabular-nums">
                      {totalCoveredOAs}/{totalLevelOAs}
                    </span>
                  </div>
                  <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#E5E5E5]">
                    <motion.div
                      initial={{ scaleX: 0.25 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      style={{ width: `${Math.max(overallProgressPct, 8)}%`, transformOrigin: 'left center' }}
                      className="h-full rounded-full bg-[#0F0F0F]"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Grades Matrix Card (Modeled after "Grades 9,23" in Image 1) */}
            <section className="flex flex-col justify-between rounded-[26px] bg-[#F4F4F4] p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h3 className="font-display text-base font-semibold text-[#0F0F0F]">
                    {isCoachMode ? 'Indicadores y Tests' : 'Notas e Indicadores'}
                  </h3>
                  <span className="rounded-lg bg-[#F2FFCC] px-2 py-0.5 font-mono text-xs font-bold text-[#3B5200] tabular-nums">
                    {globalGradeAvg !== null ? formatChileanGrade(globalGradeAvg) : 'S/N'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('courses')}
                  className="text-xs font-medium text-[#808080] hover:text-[#0F0F0F]"
                >
                  {isCoachMode ? 'Ver planteles' : 'Ver indicadores'}
                </button>
              </div>

              {allGradeScores.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#808080]">
                  Registra calificaciones en Mis Cursos para ver el resumen aquí.
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-4 sm:grid-cols-5 gap-2">
                  {allGradeScores.slice(0, 15).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      title={g.title}
                      onClick={() => onSelectCourse(g.courseId)}
                      className={`flex h-10 sm:h-9 items-center justify-center rounded-xl font-mono text-xs font-semibold tabular-nums transition-transform hover:scale-105 ${getGradeChipClasses(
                        g.score
                      )}`}
                    >
                      {formatChileanGrade(g.score)}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
          </div>

          {/* 3. Bottom Row: Quick Notes / Planificaciones Recientes (Controlled by "Recientes" tab on mobile) */}
          <div className={`space-y-4 ${mobileSection === 'recientes' ? 'block' : 'hidden lg:block'}`}>
          <section aria-label="Planificaciones recientes">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-lg font-semibold text-[#0F0F0F]">
                  Planificaciones recientes
                </h2>
                <button
                  type="button"
                  onClick={() => onStartNewPlan()}
                  className="inline-flex items-center gap-1 rounded-full bg-[#0F0F0F] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#2E2E2E]"
                >
                  <FilePlus2 className="h-3 w-3" aria-hidden="true" />
                  Nueva
                </button>
                {onLaunchLiveCourtMode && recentPlans[0] && (
                  <button
                    type="button"
                    onClick={() => onLaunchLiveCourtMode(recentPlans[0])}
                    className="inline-flex items-center gap-1 rounded-full bg-[#C7FF2E] px-3 py-1 text-[11px] font-bold text-[#0F0F0F] hover:brightness-95"
                  >
                    <Timer className="h-3 w-3" aria-hidden="true" />
                    Clase en Cancha
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {templates.slice(0, 3).map((tpl) => {
                  const shortLabel =
                    tpl.context === 'academia'
                      ? 'Academia'
                      : tpl.id.includes('parvularia')
                      ? 'Parvularia'
                      : 'Escolar';
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onStartNewPlan(tpl.id)}
                      className="hidden sm:inline-flex items-center rounded-full bg-[#F4F4F4] px-2.5 py-1 text-[11px] font-medium text-[#525252] hover:bg-[#E5E5E5] hover:text-[#0F0F0F]"
                    >
                      + {shortLabel}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onNavigate('plans')}
                  className="text-xs font-medium text-[#808080] hover:text-[#0F0F0F]"
                >
                  Ver todas
                </button>
              </div>
            </div>

            {recentPlans.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#E5E5E5] bg-[#F4F4F4] p-6 text-center">
                <p className="text-sm text-[#808080]">No hay planificaciones guardadas aún.</p>
                <button
                  type="button"
                  onClick={() => onStartNewPlan()}
                  className="mt-3 rounded-full bg-[#0F0F0F] px-4 py-2 text-xs font-semibold text-white"
                >
                  Crear primera planificación
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {recentPlans.map((plan, idx) => {
                  const cName = courseNameMap.get(plan.courseId) || plan.level;
                  return (
                    <motion.button
                      key={plan.id}
                      type="button"
                      initial={{ y: 6 }}
                      animate={{ y: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => onOpenPlan(plan.id)}
                      className="group flex min-h-[144px] flex-col justify-between rounded-[22px] border border-[#E5E5E5] bg-white p-4 text-left shadow-[0_2px_10px_rgba(17,18,20,0.03)] transition-colors hover:border-[#0F0F0F]/25 hover:shadow-[0_6px_20px_rgba(17,18,20,0.06)]"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="inline-block max-w-[140px] truncate rounded-lg bg-[#2E2E2E] px-2 py-0.5 text-[11px] font-semibold text-white">
                            {cName}
                          </span>
                          <span className="font-mono text-[11px] text-[#525252] tabular-nums">
                            {plan.date ? plan.date.slice(5) : 'Sin fecha'}
                          </span>
                        </div>
                        <p className="mt-2.5 font-display text-sm font-bold text-[#0F0F0F] line-clamp-2 group-hover:underline decoration-[#0F0F0F]/40">
                          {plan.title || 'Planificación sin título'}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#525252] line-clamp-2">
                          {plan.objetivoClase || plan.desarrollo || 'Abre para editar el desarrollo de la clase.'}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[#F4F4F4] pt-2 text-[11px]">
                        <span className="font-mono font-medium text-[#525252] truncate">
                          {plan.oaCodes.join(', ') || 'Sin OA'}
                        </span>
                        <span className="font-mono font-bold text-[#0F0F0F] shrink-0 tabular-nums">
                          {plan.durationMinutes}m
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Subtle Student Mode Banner if active */}
          {roleMode === 'estudiante' && (
            <div className="flex items-center justify-between gap-3 rounded-3xl bg-[#F2FFCC] px-5 py-3.5 text-xs text-[#0F0F0F]">
              <div className="flex items-center gap-2.5">
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  <strong>Modo Estudiante activo:</strong> el Planificador incluye la guía pedagógica MINEDUC paso a paso.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartNewPlan()}
                className="rounded-full bg-[#0F0F0F] px-3 py-1.5 font-semibold text-white shrink-0"
              >
                Ir a guía
              </button>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};
