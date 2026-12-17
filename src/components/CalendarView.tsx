import React, { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilePlus2,
  FileText,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarEvent,
  CalendarEventType,
  Course,
  LessonPlan,
} from '../types';
import { DAY_NAMES_SHORT, getUpcomingExamReminders } from '../utils/curriculumLogic';
import { getTodayISO } from '../utils/storage';
import { getCourseTheme } from '../utils/themeTokens';

interface CalendarViewProps {
  events: CalendarEvent[];
  courses: Course[];
  plans: LessonPlan[];
  useCalendarDates: boolean;
  onToggleCalendarDates: (value: boolean) => void;
  onAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onToggleEventCompleted: (eventId: string) => void;
  onDeleteEvent: (eventId: string) => void;
  onOpenPlan: (planId: string) => void;
  onStartPlanForDate?: (isoDate: string) => void;
}

type CalendarMode = 'day' | 'week' | 'month';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const MONTH_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

const START_HOUR = 8;
const END_HOUR = 19;
const HOUR_HEIGHT = 64; // px per hour

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISO(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}

function getMondayOfWeek(iso: string): Date {
  const d = parseISO(iso);
  const diff = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
  d.setDate(d.getDate() - diff);
  return d;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h)) return START_HOUR * 60;
  return h * 60 + (Number.isNaN(m) ? 0 : m);
}

function getBlockPosition(startTime: string, endTime: string): { top: number; height: number } {
  const startMin = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60, timeToMinutes(startTime)));
  let endMin = timeToMinutes(endTime || startTime);
  if (endMin <= startMin) endMin = startMin + 60;
  endMin = Math.min((END_HOUR + 1) * 60, endMin);
  const top = ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT;
  const height = Math.max(48, ((endMin - startMin) / 60) * HOUR_HEIGHT);
  return { top, height };
}

function buildMonthGrid(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const startDate = new Date(year, monthIndex, 1 - startOffset);
  const cells: Array<{ iso: string; day: number; inMonth: boolean; dayOfWeek: number }> = [];

  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const dow = d.getDay() === 0 ? 7 : d.getDay();
    cells.push({
      iso: toISODate(d),
      day: d.getDate(),
      inMonth: d.getMonth() === monthIndex,
      dayOfWeek: dow,
    });
  }
  return cells;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  courses,
  plans,
  useCalendarDates,
  onToggleCalendarDates,
  onAddEvent,
  onToggleEventCompleted,
  onDeleteEvent,
  onOpenPlan,
  onStartPlanForDate,
}) => {
  const todayISO = getTodayISO();
  const [mode, setMode] = useState<CalendarMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week'
  );
  const [eventTypeFilter, setEventTypeFilter] = useState<'all' | CalendarEventType>('all');
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);

  // Add event modal form
  const [title, setTitle] = useState('');
  const [formDate, setFormDate] = useState(todayISO);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('10:00');
  const [type, setType] = useState<CalendarEventType>('clase');
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [planId, setPlanId] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderDays, setReminderDays] = useState(2);

  const selectedDateObj = useMemo(() => parseISO(selectedDate), [selectedDate]);
  const viewYear = selectedDateObj.getFullYear();
  const viewMonth = selectedDateObj.getMonth();

  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(selectedDate);
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return {
        iso: toISODate(d),
        dayNum: d.getDate(),
        monthShort: MONTH_SHORT[d.getMonth()],
        dow: (i + 1) as 1 | 2 | 3 | 4 | 5 | 6,
        label: DAY_NAMES_SHORT[i + 1],
      };
    });
  }, [selectedDate]);

  const monthCells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const courseIdxMap = useMemo(() => new Map(courses.map((c, i) => [c.id, i])), [courses]);
  const visibleEvents = useMemo(
    () =>
      eventTypeFilter === 'all'
        ? events
        : events.filter((ev) => ev.type === eventTypeFilter),
    [events, eventTypeFilter]
  );
  const reminders = useMemo(() => getUpcomingExamReminders(events, todayISO, 14), [events, todayISO]);
  const undatedPlans = useMemo(() => plans.filter((p) => !p.date.trim()), [plans]);

  const hours = useMemo(
    () => Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i),
    []
  );

  const rangeTitle = useMemo(() => {
    if (mode === 'week') {
      const first = weekDays[0];
      const last = weekDays[weekDays.length - 1];
      return `${first.monthShort} ${first.dayNum} – ${last.monthShort} ${last.dayNum}`;
    }
    if (mode === 'day') {
      const d = parseISO(selectedDate);
      return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    }
    return `${MONTH_NAMES[viewMonth]} ${viewYear}`;
  }, [mode, weekDays, selectedDate, viewMonth, viewYear]);

  const shiftRange = (delta: number) => {
    const d = parseISO(selectedDate);
    if (mode === 'week') d.setDate(d.getDate() + delta * 7);
    else if (mode === 'day') d.setDate(d.getDate() + delta);
    else d.setMonth(d.getMonth() + delta);
    setSelectedDate(toISODate(d));
  };

  const openCreateModal = (presetDate?: string) => {
    setFormDate(presetDate ?? selectedDate);
    setShowAddModal(true);
  };

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      title: title.trim(),
      date: formDate,
      startTime,
      endTime,
      type,
      courseId: courseId || undefined,
      planId: planId || undefined,
      notes: notes.trim(),
      reminderDaysBefore: reminderDays,
    });
    setTitle('');
    setNotes('');
    setPlanId('');
    setShowAddModal(false);
  };

  // Current time indicator position for today's column
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = nowMinutes >= START_HOUR * 60 && nowMinutes <= (END_HOUR + 1) * 60;
  const nowTop = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT;

  // Selected day data for Day & Month views
  const selectedDayOfWeek = selectedDateObj.getDay() === 0 ? 7 : selectedDateObj.getDay();
  const dayEvents = useMemo(
    () =>
      visibleEvents
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [visibleEvents, selectedDate]
  );
  const dayPlans = useMemo(
    () => plans.filter((p) => p.date === selectedDate),
    [plans, selectedDate]
  );
  const daySchedules = useMemo(() => {
    const slots: Array<{ course: Course; idx: number; startTime: string; endTime: string; location: string }> = [];
    courses.forEach((course, idx) => {
      course.schedule.forEach((s) => {
        if (s.dayOfWeek === selectedDayOfWeek) {
          slots.push({
            course,
            idx,
            startTime: s.startTime,
            endTime: s.endTime,
            location: s.location,
          });
        }
      });
    });
    return slots.sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [courses, selectedDayOfWeek]);

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Left: Day | Week | Month Segmented Toggle */}
        <div className="grid grid-cols-3 sm:inline-flex sm:w-fit items-center rounded-2xl bg-[#F4F5F7] p-1">
          {(
            [
              ['day', 'Día'],
              ['week', 'Semana'],
              ['month', 'Mes'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                mode === key
                  ? 'bg-[#111214] text-white shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111214]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Center: < Range > Navigator */}
        <div className="flex w-full md:w-auto items-center justify-between md:justify-center gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Periodo anterior"
              onClick={() => shiftRange(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#ECEEF2] bg-white text-[#4B5563] hover:bg-[#F4F5F7] hover:text-[#111214] shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[132px] text-center font-display text-sm font-semibold text-[#111214] tabular-nums">
              {rangeTitle}
            </span>
            <button
              type="button"
              aria-label="Periodo siguiente"
              onClick={() => shiftRange(1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#ECEEF2] bg-white text-[#4B5563] hover:bg-[#F4F5F7] hover:text-[#111214] shrink-0"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDate(todayISO)}
            className="min-h-[40px] rounded-xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap shrink-0"
          >
            Hoy
          </button>
        </div>

        {/* Right: Classroom Dates Toggle + Solid Black "+ Crear evento" */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-2xl bg-[#F6F7F9] px-3.5 py-2 text-xs font-medium text-[#4B5563] whitespace-nowrap">
            <input
              type="checkbox"
              checked={useCalendarDates}
              onChange={(e) => onToggleCalendarDates(e.target.checked)}
              className="h-4 w-4 rounded accent-[#111214]"
            />
            <span>Horarios de aula</span>
          </label>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Crear evento
          </button>
        </div>
      </div>

      {/* Event Type Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            ['all', `Todos (${events.length})`],
            ['clase', 'Clases'],
            ['examen', 'Evaluaciones'],
            ['entrenamiento', 'Entrenamientos'],
            ['recordatorio', 'Recordatorios'],
          ] as const
        ).map(([filterKey, label]) => (
          <button
            key={filterKey}
            type="button"
            onClick={() => setEventTypeFilter(filterKey)}
            className={`min-h-[34px] shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              eventTypeFilter === filterKey
                ? 'bg-[#111214] text-white'
                : 'bg-[#F4F5F7] text-[#525866] hover:bg-[#E8EAEE] hover:text-[#111214]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* MODE 1: WEEKLY TIME-GRID (Direct match to Reference Images 2 & 3) */}
      {mode === 'week' && (
        <section aria-label="Vista semanal de calendario" className="overflow-x-auto pb-2">
          <div className="min-w-[780px]">
            {/* Weekday Headers */}
            <div className="grid grid-cols-[56px_repeat(6,minmax(0,1fr))] pb-3">
              <div />
              {weekDays.map((wd) => {
                const isToday = wd.iso === todayISO;
                return (
                  <button
                    key={wd.iso}
                    type="button"
                    onClick={() => {
                      setSelectedDate(wd.iso);
                      setMode('day');
                    }}
                    className="flex flex-col items-center gap-1 rounded-xl py-1 hover:bg-[#F6F7F9] transition-colors"
                  >
                    <span className="text-xs font-medium text-[#4B5563]">{wd.label}</span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-semibold tabular-nums ${
                        isToday ? 'bg-[#111214] text-white' : 'text-[#8E929B]'
                      }`}
                    >
                      {wd.dayNum}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Hourly Time Grid */}
            <div className="relative grid grid-cols-[56px_repeat(6,minmax(0,1fr))]">
              {/* Left Hour Axis */}
              <div className="relative" style={{ height: `${hours.length * HOUR_HEIGHT}px` }}>
                {hours.map((h, i) => (
                  <div
                    key={h}
                    style={{ top: `${i * HOUR_HEIGHT}px` }}
                    className="absolute right-3 -translate-y-2 font-mono text-[11px] text-[#9CA3AF] tabular-nums"
                  >
                    {h}:00
                  </div>
                ))}
              </div>

              {/* 6 Day Columns */}
              {weekDays.map((wd) => {
                const colEvents = visibleEvents.filter((e) => e.date === wd.iso);
                const colPlans = plans.filter((p) => p.date === wd.iso);
                const colSlots = useCalendarDates
                  ? courses.flatMap((course, cIdx) =>
                      course.schedule
                        .filter((s) => s.dayOfWeek === wd.dow)
                        .map((slot) => ({ course, cIdx, slot }))
                    )
                  : [];

                return (
                  <div
                    key={wd.iso}
                    className="relative border-l border-dashed border-[#ECEEF2]"
                    style={{ height: `${hours.length * HOUR_HEIGHT}px` }}
                  >
                    {/* Horizontal dotted hour lines */}
                    {hours.map((h, i) => (
                      <div
                        key={h}
                        style={{ top: `${i * HOUR_HEIGHT}px` }}
                        className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#ECEEF2]"
                      />
                    ))}

                    {/* Current-time jet-black line on Today column (Image 3) */}
                    {wd.iso === todayISO && showNowLine && (
                      <div
                        style={{ top: `${nowTop}px` }}
                        className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                      >
                        <span className="-ml-1.5 h-2.5 w-2.5 rounded-full bg-[#111214]" />
                        <div className="h-[1.5px] flex-1 bg-[#111214]" />
                      </div>
                    )}

                    {/* Recurring Course Schedule Cards */}
                    {colSlots.map(({ course, cIdx, slot }) => {
                      const pos = getBlockPosition(slot.startTime, slot.endTime);
                      const theme = getCourseTheme(cIdx);
                      const coursePlanCount = plans.filter((p) => p.courseId === course.id).length;
                      return (
                        <button
                          key={`slot-${course.id}-${slot.id}`}
                          type="button"
                          onClick={() => openCreateModal(wd.iso)}
                          style={{ top: `${pos.top + 2}px`, height: `${pos.height - 4}px` }}
                          className="group absolute inset-x-1.5 z-10 flex overflow-hidden rounded-2xl bg-[#F6F7F9] p-2.5 text-left transition-all hover:bg-[#EEEFF3] hover:shadow-xs"
                        >
                          <span
                            className={`mr-2 w-1 shrink-0 rounded-full ${theme.accentBar}`}
                            aria-hidden="true"
                          />
                          <div className="flex min-w-0 flex-1 flex-col justify-between overflow-hidden">
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-[10px] text-[#8E929B] tabular-nums truncate">
                                  {slot.startTime}–{slot.endTime}
                                </span>
                                {coursePlanCount > 0 && (
                                  <span
                                    className={`flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold ${theme.softBg} ${theme.softText}`}
                                  >
                                    {coursePlanCount}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 font-display text-xs font-semibold text-[#111214] truncate">
                                {course.name}
                              </p>
                            </div>
                            {pos.height >= 64 && (
                              <div className="flex items-center gap-1.5 text-[10px] text-[#6B7280]">
                                <span className="truncate">{course.level}</span>
                                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[9px] text-[#4B5563] shrink-0">
                                  {slot.location}
                                </span>
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}

                    {/* Dated Calendar Events (Exams, Trainings, Classes) */}
                    {colEvents.map((ev) => {
                      const pos = getBlockPosition(ev.startTime, ev.endTime);
                      const cIdx = ev.courseId ? courseIdxMap.get(ev.courseId) ?? 0 : 2;
                      const theme = getCourseTheme(cIdx);
                      const cardStyle =
                        ev.type === 'examen'
                          ? 'bg-[#FCEEEC] text-[#111214]'
                          : ev.type === 'entrenamiento'
                          ? 'bg-[#E2F9EB] text-[#111214]'
                          : 'bg-[#E8F3FF] text-[#111214]';
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => setSelectedEvent(ev)}
                          style={{ top: `${pos.top + 2}px`, height: `${pos.height - 4}px` }}
                          className={`absolute inset-x-1.5 z-15 flex overflow-hidden rounded-2xl p-2.5 text-left transition-transform hover:scale-[1.01] ${cardStyle} ${
                            ev.completed ? 'opacity-55' : ''
                          }`}
                        >
                          <span
                            className={`mr-2 w-1 shrink-0 rounded-full ${
                              ev.type === 'examen' ? 'bg-[#F26666]' : theme.accentBar
                            }`}
                            aria-hidden="true"
                          />
                          <div className="flex min-w-0 flex-1 flex-col justify-between overflow-hidden">
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-mono text-[10px] text-[#4B5563] tabular-nums">
                                  {ev.startTime}
                                </span>
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#111214] text-[9px] font-bold text-white shrink-0">
                                  {ev.type === 'examen' ? '!' : '1'}
                                </span>
                              </div>
                              <p
                                className={`mt-0.5 font-display text-xs font-semibold truncate ${
                                  ev.completed ? 'line-through' : ''
                                }`}
                              >
                                {ev.title}
                              </p>
                            </div>
                            {pos.height >= 64 && ev.courseId && courseMap.get(ev.courseId) && (
                              <span className="w-fit rounded bg-white/80 px-1.5 py-0.5 text-[9px] font-medium text-[#4B5563] truncate max-w-full">
                                {courseMap.get(ev.courseId)?.name}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}

                    {/* Dated Lesson Plans Badge (if no explicit event covers it) */}
                    {colPlans.length > 0 && colEvents.length === 0 && (
                      <div className="absolute bottom-2 inset-x-1.5 z-10 space-y-1">
                        {colPlans.slice(0, 2).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => onOpenPlan(p.id)}
                            className="flex w-full items-center gap-1.5 rounded-xl bg-white/95 border border-[#ECEEF2] px-2 py-1.5 text-left text-[10px] font-medium text-[#111214] hover:border-[#111214]"
                          >
                            <FileText className="h-3 w-3 shrink-0 text-[#6B7280]" aria-hidden="true" />
                            <span className="truncate">{p.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* MODE 2: DAY DETAIL VIEW (Mobile-optimized with 6-day quick-tap week strip) */}
      {mode === 'day' && (
        <div className="space-y-4">
          {/* Quick-tap Weekly Date Scroller */}
          <div className="grid grid-cols-6 gap-1.5 rounded-[22px] bg-[#F4F5F7] p-1.5">
            {weekDays.map((wd) => {
              const isSelected = wd.iso === selectedDate;
              const isToday = wd.iso === todayISO;
              const hasActivity =
                visibleEvents.some((e) => e.date === wd.iso) ||
                plans.some((p) => p.date === wd.iso);
              return (
                <button
                  key={wd.iso}
                  type="button"
                  onClick={() => setSelectedDate(wd.iso)}
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition-all ${
                    isSelected
                      ? 'bg-[#111214] text-white shadow-xs'
                      : isToday
                      ? 'bg-white text-[#111214] ring-1 ring-[#111214]/20'
                      : 'text-[#525866] hover:bg-white/70 hover:text-[#111214]'
                  }`}
                >
                  <span className="text-[10px] font-medium uppercase">{wd.label}</span>
                  <span className="font-mono text-xs font-bold tabular-nums">{wd.dayNum}</span>
                  <span
                    className={`h-1 w-1 rounded-full ${
                      hasActivity
                        ? isSelected
                          ? 'bg-[#E8EE63]'
                          : 'bg-[#111214]'
                        : 'bg-transparent'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="rounded-[28px] bg-[#F6F7F9] p-5 sm:p-6 lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-[#111214]">
                  Jornada del <span className="font-mono">{selectedDate}</span>
                </h2>
                <div className="flex items-center gap-1.5">
                  {onStartPlanForDate && (
                    <button
                      type="button"
                      onClick={() => onStartPlanForDate(selectedDate)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white border border-[#E5E7EB] px-3 py-1.5 text-xs font-semibold text-[#111214] hover:border-[#111214]"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Planificar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openCreateModal(selectedDate)}
                    className="inline-flex min-h-[36px] items-center rounded-full bg-[#111214] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    + Evento
                  </button>
                </div>
              </div>

            {useCalendarDates && daySchedules.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#6B7280]">Horarios habituales</p>
                {daySchedules.map((slot, i) => {
                  const theme = getCourseTheme(slot.idx);
                  return (
                    <div
                      key={`${slot.course.id}-${i}`}
                      className="flex items-center justify-between rounded-2xl bg-white p-3.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`h-8 w-1 rounded-full ${theme.accentBar}`} />
                        <div>
                          <p className="font-display text-sm font-semibold text-[#111214]">
                            {slot.course.name}
                          </p>
                          <p className="text-xs text-[#6B7280]">
                            {slot.course.level} · {slot.location}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-medium text-[#111214] tabular-nums">
                        {slot.startTime}–{slot.endTime}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#6B7280]">Eventos y evaluaciones</p>
              {dayEvents.length === 0 ? (
                <p className="rounded-2xl bg-white p-5 text-center text-xs text-[#6B7280]">
                  No hay eventos registrados para esta fecha.
                </p>
              ) : (
                dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-3 rounded-2xl bg-white p-4"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        aria-label={`Marcar ${ev.title} como completado`}
                        onClick={() => onToggleEventCompleted(ev.id)}
                        className="mt-0.5 text-[#9CA3AF] hover:text-[#111214]"
                      >
                        <CheckCircle2
                          className={`h-4 w-4 ${ev.completed ? 'text-emerald-600' : ''}`}
                        />
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold ${
                            ev.completed ? 'line-through text-[#9CA3AF]' : 'text-[#111214]'
                          }`}
                        >
                          {ev.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B7280]">
                          <span className="capitalize">{ev.type}</span> ·{' '}
                          <span className="font-mono tabular-nums">{ev.startTime}</span>
                          {ev.courseId && courseMap.get(ev.courseId) && (
                            <> · {courseMap.get(ev.courseId)?.name}</>
                          )}
                        </p>
                        {ev.notes && <p className="mt-1 text-xs text-[#4B5563]">{ev.notes}</p>}
                        {ev.planId && (
                          <button
                            type="button"
                            onClick={() => onOpenPlan(ev.planId!)}
                            className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#F4F5F7] px-2.5 py-1 text-[11px] font-semibold text-[#111214] hover:bg-[#E5E7EB]"
                          >
                            <FileText className="h-3 w-3" aria-hidden="true" />
                            Abrir planificación
                          </button>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Eliminar evento ${ev.title}`}
                      onClick={() => onDeleteEvent(ev.id)}
                      className="rounded-lg p-1.5 text-[#9CA3AF] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 sm:p-6 lg:col-span-5 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#111214]">
              Planificaciones fechadas hoy ({dayPlans.length})
            </h3>
            {dayPlans.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                No hay planificaciones vinculadas a {selectedDate}.
              </p>
            ) : (
              <div className="space-y-2">
                {dayPlans.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onOpenPlan(p.id)}
                    className="flex w-full items-center justify-between rounded-2xl bg-[#F6F7F9] px-4 py-3 text-left text-xs hover:bg-[#ECEEF2]"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[#111214] truncate">{p.title}</p>
                      <p className="text-[11px] text-[#6B7280]">{p.level}</p>
                    </div>
                    <span className="font-semibold text-[#111214] shrink-0 ml-2">Abrir</span>
                  </button>
                ))}
              </div>
            )}
          </section>
          </div>
        </div>
      )}

      {/* MODE 3: MONTHLY GRID VIEW */}
      {mode === 'month' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-[28px] border border-[#ECEEF2] bg-white p-5 lg:col-span-7">
            <div className="grid grid-cols-7 pb-3 text-center text-xs font-semibold text-[#6B7280]">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <div key={d}>{DAY_NAMES_SHORT[d]}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {monthCells.map((cell) => {
                const cellEvents = visibleEvents.filter((e) => e.date === cell.iso);
                const hasExam = cellEvents.some((e) => e.type === 'examen');
                const hasPlans = plans.some((p) => p.date === cell.iso);
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayISO;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    className={`flex min-h-[58px] flex-col items-start justify-between rounded-2xl p-2 text-left transition-all ${
                      isSelected
                        ? 'bg-[#111214] text-white'
                        : isToday
                        ? 'bg-[#E8EE63] text-[#111214]'
                        : cell.inMonth
                        ? 'bg-[#F6F7F9] text-[#111214] hover:bg-[#ECEEF2]'
                        : 'bg-transparent text-[#C5C8D0]'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold tabular-nums">
                      {cell.day}
                    </span>
                    <div className="flex items-center gap-1 text-[9px] font-mono">
                      {hasExam && (
                        <span
                          className={`rounded px-1 font-bold ${
                            isSelected ? 'bg-[#F26666] text-white' : 'bg-[#FCEEEC] text-[#B84A47]'
                          }`}
                        >
                          EV
                        </span>
                      )}
                      {cellEvents.length > 0 && !hasExam && (
                        <span>{cellEvents.length}</span>
                      )}
                      {hasPlans && <span className="opacity-70">P</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-[28px] bg-[#F6F7F9] p-5 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#111214]">
                Detalle <span className="font-mono">{selectedDate}</span>
              </h3>
              <button
                type="button"
                onClick={() => setMode('day')}
                className="text-xs font-medium text-[#6B7280] hover:text-[#111214]"
              >
                Ver día completo
              </button>
            </div>
            {dayEvents.length === 0 && daySchedules.length === 0 ? (
              <p className="rounded-2xl bg-white p-5 text-center text-xs text-[#6B7280]">
                Sin actividades registradas para este día.
              </p>
            ) : (
              <div className="space-y-2">
                {daySchedules.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 text-xs">
                    <span className="font-semibold text-[#111214]">{s.course.name}</span>
                    <span className="font-mono text-[#6B7280]">{s.startTime}–{s.endTime}</span>
                  </div>
                ))}
                {dayEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEvent(ev)}
                    className="flex w-full items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 text-left text-xs hover:bg-[#EFEFF3]"
                  >
                    <span className="font-semibold text-[#111214] truncate">{ev.title}</span>
                    <span className="font-mono text-[#6B7280] shrink-0 ml-2">{ev.startTime}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Bottom Row: Upcoming Exam Reminders + Undated Plans (for Coaches / Academies) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Reminders Card */}
        <section
          aria-label="Notificaciones de exámenes y recordatorios"
          className="rounded-[26px] bg-[#F6F7F9] p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-[#111214]">
              <Bell className="h-4 w-4 text-[#B84A47]" aria-hidden="true" />
              Recordatorios de evaluaciones ({reminders.length})
            </h3>
          </div>
          {reminders.length === 0 ? (
            <p className="mt-3 text-xs text-[#6B7280]">
              Sin evaluaciones ni recordatorios en los próximos 14 días.
            </p>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {reminders.slice(0, 4).map(({ event, daysUntil }) => (
                <button
                  key={event.id}
                  type="button"
                  onClick={() => setSelectedEvent(event)}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-white px-3.5 py-2.5 text-left text-xs hover:shadow-xs transition-shadow"
                >
                  <span className="truncate font-semibold text-[#111214]">{event.title}</span>
                  <span className="rounded-lg bg-[#FCEEEC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#B84A47] tabular-nums shrink-0">
                    {daysUntil === 0 ? 'Hoy' : daysUntil === 1 ? '1d' : `${daysUntil}d`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Undated Plans Card (Coaches & Academies) */}
        <section className="rounded-[26px] bg-[#F6F7F9] p-5">
          <h3 className="font-display text-sm font-semibold text-[#111214]">
            Planificaciones sin fecha ({undatedPlans.length})
          </h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Sesiones reutilizables para entrenadores, academias o talleres libres.
          </p>
          {undatedPlans.length === 0 ? (
            <p className="mt-3 text-xs text-[#8E929B]">
              Todas tus planificaciones tienen fecha asignada.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {undatedPlans.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenPlan(p.id)}
                  className="flex w-full items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 text-left text-xs hover:shadow-xs transition-shadow"
                >
                  <span className="font-semibold text-[#111214] truncate">{p.title}</span>
                  <span className="rounded-lg bg-[#F4F5F7] px-2 py-0.5 text-[10px] font-medium text-[#4B5563] shrink-0 ml-2">
                    {p.level}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* EVENT DETAIL MODAL (Modeled after Image 5 bottom-right card) */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalle del evento"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-[0_24px_64px_rgba(17,18,20,0.2)] space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                    selectedEvent.type === 'examen'
                      ? 'bg-[#F26666] text-white'
                      : selectedEvent.type === 'entrenamiento'
                      ? 'bg-[#85E8A8] text-[#111214]'
                      : 'bg-[#7CD4FA] text-[#111214]'
                  }`}
                >
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#111214]">
                    {selectedEvent.title}
                  </h3>
                  <p className="text-xs text-[#6B7280] capitalize">
                    {selectedEvent.type}
                    {selectedEvent.courseId && courseMap.get(selectedEvent.courseId)
                      ? ` · ${courseMap.get(selectedEvent.courseId)?.name}`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() => setSelectedEvent(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5">
                <p className="text-[10px] font-medium text-[#8E929B]">Fecha</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-[#111214] tabular-nums">
                  {selectedEvent.date}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5">
                <p className="text-[10px] font-medium text-[#8E929B]">Horario</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-[#111214] tabular-nums">
                  {selectedEvent.startTime} – {selectedEvent.endTime}
                </p>
              </div>
            </div>

            {selectedEvent.notes && (
              <div className="rounded-2xl bg-[#F6F7F9] p-3.5">
                <p className="text-[10px] font-medium text-[#8E929B]">Descripción</p>
                <p className="mt-1 text-xs leading-relaxed text-[#111214]">
                  {selectedEvent.notes}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onToggleEventCompleted(selectedEvent.id);
                    setSelectedEvent((prev) =>
                      prev ? { ...prev, completed: !prev.completed } : null
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {selectedEvent.completed ? 'Reabrir' : 'Completar'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEvent(selectedEvent.id);
                    setSelectedEvent(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FCEEEC] px-3.5 py-2 text-xs font-semibold text-[#B84A47] hover:bg-[#FADFD9]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Eliminar
                </button>
              </div>

              {selectedEvent.planId && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPlan(selectedEvent.planId!);
                    setSelectedEvent(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir planif.
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CREATE EVENT MODAL (Modeled after Image 5 crisp rounded-3xl white sheet) */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Crear nuevo evento"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleSubmitEvent}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-[0_24px_64px_rgba(17,18,20,0.2)] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#111214]">
                Nuevo evento académico
              </h2>
              <button
                type="button"
                aria-label="Cerrar formulario"
                onClick={() => setShowAddModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label htmlFor="cal-title" className="block text-xs font-medium text-[#6B7280]">
                Título
              </label>
              <input
                id="cal-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Evaluación práctica vóleibol o entrenamiento Sub-15"
                className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5 text-sm text-[#111214] focus:outline-2 focus:outline-[#111214]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="cal-date" className="block text-xs font-medium text-[#6B7280]">
                  Fecha
                </label>
                <input
                  id="cal-date"
                  type="date"
                  required
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 font-mono text-xs text-[#111214]"
                />
              </div>
              <div>
                <label htmlFor="cal-start" className="block text-xs font-medium text-[#6B7280]">
                  Inicio
                </label>
                <input
                  id="cal-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 font-mono text-xs text-[#111214]"
                />
              </div>
              <div>
                <label htmlFor="cal-end" className="block text-xs font-medium text-[#6B7280]">
                  Término
                </label>
                <input
                  id="cal-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 font-mono text-xs text-[#111214]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="cal-type" className="block text-xs font-medium text-[#6B7280]">
                  Tipo
                </label>
                <select
                  id="cal-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as CalendarEventType)}
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs text-[#111214]"
                >
                  <option value="clase">Clase</option>
                  <option value="examen">Examen / Evaluación</option>
                  <option value="entrenamiento">Entrenamiento</option>
                  <option value="recordatorio">Recordatorio</option>
                </select>
              </div>
              <div>
                <label htmlFor="cal-course" className="block text-xs font-medium text-[#6B7280]">
                  Curso / Grupo
                </label>
                <select
                  id="cal-course"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs text-[#111214]"
                >
                  <option value="">Ninguno</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cal-rem" className="block text-xs font-medium text-[#6B7280]">
                  Aviso (días antes)
                </label>
                <input
                  id="cal-rem"
                  type="number"
                  min={0}
                  max={14}
                  value={reminderDays}
                  onChange={(e) => setReminderDays(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 font-mono text-xs tabular-nums text-[#111214]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cal-plan" className="block text-xs font-medium text-[#6B7280]">
                  Vincular planificación
                </label>
                <select
                  id="cal-plan"
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs text-[#111214]"
                >
                  <option value="">Sin vincular</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="cal-notes" className="block text-xs font-medium text-[#6B7280]">
                  Descripción / Materiales
                </label>
                <input
                  id="cal-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Conos, cronómetro, rúbrica..."
                  className="mt-1 w-full rounded-2xl bg-[#F6F7F9] px-3 py-2.5 text-xs text-[#111214]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-full px-4 py-2 text-xs font-medium text-[#6B7280] hover:bg-[#F4F5F7]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
              >
                Guardar en calendario
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
