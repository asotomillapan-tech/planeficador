import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Archive,
  BarChart3,
  Bell,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Download,
  FileSpreadsheet,
  FileText,
  HeartPulse,
  KeyRound,
  Lock,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { EDUCATION_LEVELS } from '../data/curriculum';
import {
  AppContextMode,
  CalendarEvent,
  Course,
  CourseScheduleSlot,
  EducationLevel,
  GradeEntry,
  InstitutionalBranding,
  Student,
  SubscriptionTier,
  UserRoleMode,
} from '../types';
import {
  calculateCourseAverage,
  calculateStudentAverage,
  DAY_NAMES_FULL,
} from '../utils/curriculumLogic';
import {
  computeCourseEvaluationIndicators,
  computeCrossCourseBenchmarks,
} from '../utils/evaluationIndicators';
import { getPlanCapabilities } from '../utils/subscriptionLogic';
import {
  exportCourseGradesToExcel,
  exportCourseGradesToPDF,
  exportPublicCodesKeyPDF,
} from '../utils/exporters';
import { exportIndividualStudentReportPDF } from '../utils/rosterImportExport';
import {
  anonymizeCourseForArchive,
  auditCourseDataPrivacy,
  detectClinicalTermsInNote,
  ensureCoursePublicCodes,
  generateStudentPublicCode,
  resolveStudentPublicCode,
} from '../utils/studentPrivacyLogic';
import { getTodayISO } from '../utils/storage';
import {
  formatChileanGrade,
  getCourseTheme,
  getGradeChipClasses,
} from '../utils/themeTokens';
import { CoachClientManagementPanel } from './CoachClientManagementPanel';
import { FitnessBatteryPanel } from './FitnessBatteryPanel';
import { ProgressPortalShareModal } from './ProgressPortalShareModal';
import { RosterImportModal } from './RosterImportModal';
import { UpgradeGate } from './UpgradeGate';

interface CoursesViewProps {
  courses: Course[];
  events: CalendarEvent[];
  selectedCourseId: string;
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  institutionalBranding?: InstitutionalBranding;
  onSelectCourse: (courseId: string) => void;
  onAddCourse: (course: Omit<Course, 'id'>) => void;
  onUpdateCourse: (course: Course) => void;
  onDeleteCourse: (courseId: string) => void;
  onScheduleExam: (event: Omit<CalendarEvent, 'id'>) => void;
  onOpenPricing?: () => void;
  initialInnerTab?: 'students' | 'coach_hub' | 'fitness' | 'indicators' | 'schedule' | 'exams';
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  courses,
  events,
  selectedCourseId,
  roleMode,
  subscriptionTier,
  institutionalBranding,
  onSelectCourse,
  onAddCourse,
  onUpdateCourse,
  onDeleteCourse,
  onScheduleExam,
  onOpenPricing,
  initialInnerTab,
}) => {
  const [innerTab, setInnerTab] = useState<'students' | 'coach_hub' | 'fitness' | 'indicators' | 'schedule' | 'exams'>(
    initialInnerTab ?? 'students'
  );
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportIncludeAttendance, setExportIncludeAttendance] = useState(true);
  const [exportIncludeGrades, setExportIncludeGrades] = useState(true);
  const [exportIncludeNotes, setExportIncludeNotes] = useState(false);
  const [exportRevealRut, setExportRevealRut] = useState(false);
  const [confirmAnonymizeCourse, setConfirmAnonymizeCourse] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [portalStudent, setPortalStudent] = useState<Student | null>(null);

  useEffect(() => {
    if (initialInnerTab) {
      setInnerTab(initialInnerTab);
    }
  }, [initialInnerTab]);

  const caps = useMemo(() => getPlanCapabilities(subscriptionTier), [subscriptionTier]);
  const isCoachMode = roleMode === 'entrenador' && caps.canUseCoachMode;

  // New Course form
  const [courseName, setCourseName] = useState('');
  const [courseLevel, setCourseLevel] = useState<EducationLevel>('5° Básico');
  const [courseContext, setCourseContext] = useState<AppContextMode>('escolar');
  const [courseInstitution, setCourseInstitution] = useState('');

  // New Student form
  const [studentName, setStudentName] = useState('');
  const [studentIdCode, setStudentIdCode] = useState('');
  const [studentNotes, setStudentNotes] = useState('');
  const [studentQuery, setStudentQuery] = useState('');
  const [studentFilter, setStudentFilter] = useState<'all' | 'low' | 'ungraded'>('all');

  // Add Grade inline state
  const [gradeStudentId, setGradeStudentId] = useState<string | null>(null);
  const [gradeTitle, setGradeTitle] = useState('');
  const [gradeScore, setGradeScore] = useState('6.0');
  const [gradeCategory, setGradeCategory] = useState<GradeEntry['category']>('Práctica');

  // Schedule form
  const [slotDay, setSlotDay] = useState<CourseScheduleSlot['dayOfWeek']>(1);
  const [slotStart, setSlotStart] = useState('08:30');
  const [slotEnd, setSlotEnd] = useState('10:00');
  const [slotLocation, setSlotLocation] = useState('Multicancha');

  // Exam form
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState(getTodayISO());
  const [examTime, setExamTime] = useState('09:00');
  const [examReminderDays, setExamReminderDays] = useState(3);
  const [examNotes, setExamNotes] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null,
    [courses, selectedCourseId]
  );

  const courseExams = useMemo(
    () =>
      activeCourse
        ? events
            .filter((e) => e.courseId === activeCourse.id && e.type === 'examen')
            .sort((a, b) => a.date.localeCompare(b.date))
        : [],
    [events, activeCourse]
  );

  const notify = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(''), 2800);
  };

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseName.trim()) return;
    onAddCourse({
      name: courseName.trim(),
      level: courseLevel,
      context: courseContext,
      institution: courseInstitution.trim() || 'Establecimiento / Club',
      students: [],
      schedule: [],
    });
    setCourseName('');
    setCourseInstitution('');
    setShowNewCourse(false);
    notify('Curso creado correctamente.');
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !studentName.trim()) return;
    const usedCodes = activeCourse.students.map((st) =>
      resolveStudentPublicCode(st, activeCourse.context)
    );
    const publicCode = generateStudentPublicCode(usedCodes, activeCourse.context);
    const newStudent: Student = {
      id: `st-${Date.now()}`,
      name: studentName.trim(),
      identifier: studentIdCode.trim() || `N°${activeCourse.students.length + 1}`,
      publicCode,
      notes: studentNotes.trim(),
      attendancePct: 100,
      grades: [],
    };
    onUpdateCourse({
      ...activeCourse,
      students: [...activeCourse.students, newStudent],
    });
    setStudentName('');
    setStudentIdCode('');
    setStudentNotes('');
    notify(`Integrante ${newStudent.name} agregado con código público ${publicCode}.`);
  };

  const ensureStableCourseForExport = (): Course | null => {
    if (!activeCourse) return null;
    const { course: updated, changed } = ensureCoursePublicCodes(activeCourse);
    if (changed) {
      onUpdateCourse(updated);
    }
    return updated;
  };

  const handleCopyPublicCode = async (studentId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(studentId);
      window.setTimeout(() => setCopiedCodeId(null), 1800);
      notify(`Código personal ${code} copiado al portapapeles.`);
    } catch {
      notify(`Código personal: ${code}`);
    }
  };

  const handleImportStudents = (newStudents: Student[]) => {
    if (!activeCourse || newStudents.length === 0) return;
    const merged: Course = {
      ...activeCourse,
      students: [...activeCourse.students, ...newStudents],
    };
    const { course: withCodes } = ensureCoursePublicCodes(merged);
    onUpdateCourse(withCodes);
    notify(
      `${newStudents.length} ${newStudents.length === 1 ? 'estudiante importado' : 'estudiantes importados'} con código personal en ${activeCourse.name}.`
    );
  };

  const handleExportStudentReport = async (student: Student) => {
    const courseReady = ensureStableCourseForExport();
    if (!courseReady) return;
    const readyStudent =
      courseReady.students.find((s) => s.id === student.id) ?? student;
    await exportIndividualStudentReportPDF({
      course: courseReady,
      student: readyStudent,
      branding: institutionalBranding,
    });
    notify(`Informe individual PDF de ${student.name} descargado (sin ficha médica).`);
  };

  const handleRemoveStudent = (studentId: string) => {
    if (!activeCourse) return;
    onUpdateCourse({
      ...activeCourse,
      students: activeCourse.students.filter((s) => s.id !== studentId),
    });
  };

  const handleAddGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !gradeStudentId || !gradeTitle.trim()) return;
    const numeric = Math.max(1.0, Math.min(7.0, Number(gradeScore)));
    if (Number.isNaN(numeric)) return;
    const entry: GradeEntry = {
      id: `gr-${Date.now()}`,
      title: gradeTitle.trim(),
      score: Math.round(numeric * 10) / 10,
      date: getTodayISO(),
      category: gradeCategory,
    };
    onUpdateCourse({
      ...activeCourse,
      students: activeCourse.students.map((st) =>
        st.id === gradeStudentId ? { ...st, grades: [...st.grades, entry] } : st
      ),
    });
    setGradeTitle('');
    setGradeScore('6.0');
    setGradeStudentId(null);
    notify('Calificación registrada y promedio actualizado.');
  };

  const handleAddScheduleSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse) return;
    const slot: CourseScheduleSlot = {
      id: `sch-${Date.now()}`,
      dayOfWeek: slotDay,
      startTime: slotStart,
      endTime: slotEnd,
      location: slotLocation.trim() || 'Cancha',
    };
    onUpdateCourse({
      ...activeCourse,
      schedule: [...activeCourse.schedule, slot],
    });
    notify('Horario agregado y sincronizado con el calendario.');
  };

  const handleRemoveScheduleSlot = (slotId: string) => {
    if (!activeCourse) return;
    onUpdateCourse({
      ...activeCourse,
      schedule: activeCourse.schedule.filter((s) => s.id !== slotId),
    });
  };

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !examTitle.trim() || !examDate) return;
    onScheduleExam({
      title: `${examTitle.trim()} (${activeCourse.name})`,
      date: examDate,
      startTime: examTime,
      endTime: examTime,
      type: 'examen',
      courseId: activeCourse.id,
      notes: examNotes.trim() || `Evaluación programada para ${activeCourse.name}.`,
      reminderDaysBefore: examReminderDays,
    });
    setExamTitle('');
    setExamNotes('');
    notify('Evaluación guardada con recordatorio en el Calendario Académico.');
  };

  const courseAvg = activeCourse ? calculateCourseAverage(activeCourse.students) : null;
  const courseIndicators = useMemo(
    () => (activeCourse ? computeCourseEvaluationIndicators(activeCourse) : null),
    [activeCourse]
  );
  const privacyAudit = useMemo(
    () => (activeCourse ? auditCourseDataPrivacy(activeCourse) : null),
    [activeCourse]
  );
  const draftClinicalTerms = useMemo(
    () => detectClinicalTermsInNote(studentNotes),
    [studentNotes]
  );
  const crossBenchmarks = useMemo(() => computeCrossCourseBenchmarks(courses), [courses]);

  const filteredStudents = useMemo(() => {
    if (!activeCourse) return [];
    const norm = studentQuery.trim().toLowerCase();
    return activeCourse.students.filter((st) => {
      if (norm) {
        const publicCode = resolveStudentPublicCode(st, activeCourse.context);
        const hay = `${st.name} ${st.identifier} ${publicCode} ${st.notes}`.toLowerCase();
        if (!hay.includes(norm)) return false;
      }
      if (studentFilter === 'ungraded') return st.grades.length === 0;
      if (studentFilter === 'low') {
        const avg = calculateStudentAverage(st.grades);
        return avg !== null && avg < 4.0;
      }
      return true;
    });
  }, [activeCourse, studentQuery, studentFilter]);

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* Segmented Control (horizontally scrollable on mobile, adapted to Coach vs School profile) */}
        <div className="flex w-full md:w-fit flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar rounded-2xl bg-[#F4F5F7] p-1">
          {(isCoachMode
            ? ([
                ['students', 'Atletas y Nómina', false],
                ['coach_hub', 'Pagos, Ficha y RPE', !caps.canUseClientBillingAndHealth],
                ['fitness', 'Pruebas Físicas', !caps.canUseFitnessBattery],
                ['schedule', 'Entrenamientos', !caps.canUseCoursesAndGrades],
                ['exams', 'Tests y Partidos', !caps.canUseCoursesAndGrades],
                ['indicators', 'Indicadores', !caps.canUseCoursesAndGrades],
              ] as const)
            : ([
                ['students', 'Nómina y Notas', false],
                ['indicators', 'Indicadores', !caps.canUseCoursesAndGrades],
                ['schedule', 'Horarios', !caps.canUseCoursesAndGrades],
                ['exams', 'Evaluaciones', !caps.canUseCoursesAndGrades],
                ['fitness', 'Pruebas Físicas', !caps.canUseFitnessBattery],
                ['coach_hub', 'Pagos, Ficha y RPE', !caps.canUseClientBillingAndHealth],
              ] as const)
          ).map(([tabKey, label, isLocked]) => (
            <button
              key={tabKey}
              type="button"
              data-testid={`courses-tab-${tabKey}`}
              onClick={() => setInnerTab(tabKey)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                innerTab === tabKey
                  ? 'bg-[#111214] text-white shadow-xs'
                  : 'text-[#6B7280] hover:text-[#111214]'
              }`}
            >
              {tabKey === 'fitness' && <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              {tabKey === 'coach_hub' && <HeartPulse className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span>{label}</span>
              {isLocked && (
                <Lock className="h-3 w-3 opacity-65 shrink-0" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>

        {/* Right Actions: Import Excel/CSV + Export PDF / Excel + New Course */}
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {activeCourse && (
            <>
              <button
                type="button"
                data-testid="open-roster-import-btn"
                onClick={() => setShowImportModal(true)}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#E8EE63] px-3.5 py-2 text-xs font-bold text-[#111214] hover:brightness-95 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Importar Excel/CSV
              </button>
              <button
                type="button"
                data-testid="open-protected-export-btn"
                onClick={() => setShowExportModal(true)}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                Exportar listas
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowNewCourse((prev) => !prev)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {isCoachMode ? 'Nuevo plantel' : 'Nuevo curso'}
          </button>
        </div>
      </div>

      {feedbackMsg && (
        <div
          role="status"
          className="rounded-2xl bg-[#D7F5E3] px-4 py-2.5 text-xs font-semibold text-[#14532D]"
        >
          {feedbackMsg}
        </div>
      )}

      {/* Horizontal Course Switcher Pills */}
      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
        {courses.map((course, idx) => {
          const avg = calculateCourseAverage(course.students);
          const active = activeCourse?.id === course.id;
          const theme = getCourseTheme(idx);
          return (
            <button
              key={course.id}
              type="button"
              onClick={() => onSelectCourse(course.id)}
              className={`group inline-flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-2xl px-4 py-2 text-left transition-all ${
                active
                  ? 'bg-[#111214] text-white shadow-xs'
                  : 'bg-[#F6F7F9] text-[#111214] hover:bg-[#ECEEF2]'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${theme.accentBar}`} />
              <div>
                <p className="font-display text-xs font-semibold leading-tight whitespace-nowrap">
                  {course.name}
                </p>
                <p className={`text-[10px] ${active ? 'text-white/70' : 'text-[#6B7280]'}`}>
                  {course.level} · {course.students.length} est.
                </p>
              </div>
              {avg !== null && (
                <span
                  className={`ml-1 rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                    active ? 'bg-white/15 text-white' : getGradeChipClasses(avg)
                  }`}
                >
                  {formatChileanGrade(avg)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Create New Course Form */}
      {showNewCourse && (
        <form
          onSubmit={handleCreateCourse}
          className="rounded-[26px] bg-[#F6F7F9] p-5 space-y-4"
        >
          <h2 className="font-display text-sm font-semibold text-[#111214]">
            Crear nuevo curso o categoría deportiva
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="new-course-name" className="block text-xs font-medium text-[#6B7280]">
                Nombre del curso o grupo
              </label>
              <input
                id="new-course-name"
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Ej. 6° Básico B o Sub-16 Vóleibol"
                className="mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-sm text-[#111214]"
              />
            </div>
            <div>
              <label htmlFor="new-course-level" className="block text-xs font-medium text-[#6B7280]">
                Nivel curricular
              </label>
              <select
                id="new-course-level"
                value={courseLevel}
                onChange={(e) => setCourseLevel(e.target.value as EducationLevel)}
                className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-sm text-[#111214]"
              >
                {EDUCATION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new-course-context" className="block text-xs font-medium text-[#6B7280]">
                Contexto
              </label>
              <select
                id="new-course-context"
                value={courseContext}
                onChange={(e) => setCourseContext(e.target.value as AppContextMode)}
                className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-sm text-[#111214]"
              >
                <option value="escolar">Establecimiento Educacional</option>
                <option value="academia">Academia / Club Deportivo</option>
              </select>
            </div>
            <div>
              <label htmlFor="new-course-inst" className="block text-xs font-medium text-[#6B7280]">
                Colegio o Academia
              </label>
              <input
                id="new-course-inst"
                type="text"
                value={courseInstitution}
                onChange={(e) => setCourseInstitution(e.target.value)}
                placeholder="Nombre institución"
                className="mt-1 w-full rounded-2xl bg-white px-3.5 py-2.5 text-sm text-[#111214]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewCourse(false)}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#6B7280] hover:bg-black/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
            >
              Guardar curso
            </button>
          </div>
        </form>
      )}

      {/* Selected Course Workspace */}
      {!activeCourse ? (
        <div className="rounded-[28px] border border-dashed border-[#E5E7EB] bg-[#F6F7F9] p-10 text-center text-sm text-[#6B7280]">
          Crea un curso para gestionar estudiantes, notas y horarios.
        </div>
      ) : (
        <div className="space-y-5">
          {/* Selected Course Summary Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-[#F6F7F9] px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111214]">
                {activeCourse.name}
              </h2>
              <p className="text-xs text-[#6B7280]">
                {activeCourse.level} · {activeCourse.institution}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2">
                <span className="text-xs text-[#6B7280]">Promedio curso</span>
                <span
                  className={`rounded-lg px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                    courseAvg !== null ? getGradeChipClasses(courseAvg) : 'bg-[#EEF0F3] text-[#6B7280]'
                  }`}
                >
                  {courseAvg !== null ? formatChileanGrade(courseAvg) : 'S/N'}
                </span>
              </div>
              {courses.length > 1 && (
                <button
                  type="button"
                  aria-label={`Eliminar curso ${activeCourse.name}`}
                  onClick={() => onDeleteCourse(activeCourse.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#9CA3AF] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* TAB 1: GRADES TABLE (Desktop table + Mobile cards + live search) */}
          {innerTab === 'students' && (
            <div className="space-y-4">
              {/* Live Student / Athlete Search & Quick Filters */}
              {activeCourse.students.length > 0 && (
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={studentQuery}
                      onChange={(e) => setStudentQuery(e.target.value)}
                      placeholder={
                        isCoachMode
                          ? 'Buscar atleta por nombre, código personal o nota...'
                          : 'Buscar estudiante por nombre, código personal o nota...'
                      }
                      aria-label="Buscar en la nómina"
                      className="w-full rounded-2xl border border-[#E5E7EB] bg-white py-2.5 pl-10 pr-9 text-xs text-[#111214] focus:border-[#111214]"
                    />
                    {studentQuery && (
                      <button
                        type="button"
                        onClick={() => setStudentQuery('')}
                        aria-label="Limpiar búsqueda de nómina"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6B7280] hover:text-[#111214]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(
                      [
                        ['all', `Todos (${activeCourse.students.length})`],
                        ['low', 'Bajo 4,0'],
                        ['ungraded', 'Sin notas'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setStudentFilter(key)}
                        className={`min-h-[34px] shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          studentFilter === key
                            ? 'bg-[#111214] text-white'
                            : 'bg-[#F4F5F7] text-[#525866] hover:bg-[#E8EAEE] hover:text-[#111214]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mobile-Friendly Roster Cards (< md) */}
              <div className="space-y-2.5 md:hidden">
                {filteredStudents.length === 0 ? (
                  <div className="rounded-[24px] border border-dashed border-[#E5E7EB] bg-[#F6F7F9] p-6 text-center text-xs text-[#6B7280]">
                    {activeCourse.students.length === 0
                      ? 'Agrega tu primer estudiante o importa una nómina Excel/CSV.'
                      : 'No hay coincidencias con este filtro.'}
                  </div>
                ) : (
                  filteredStudents.map((st) => {
                    const avg = calculateStudentAverage(st.grades);
                    const isAddingHere = gradeStudentId === st.id;
                    const publicCode = resolveStudentPublicCode(st, activeCourse.context);
                    return (
                      <article
                        key={st.id}
                        className="rounded-[22px] border border-[#ECEEF2] bg-white p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#111214] truncate">
                              {st.name}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B7280] tabular-nums">
                              <button
                                type="button"
                                onClick={() => void handleCopyPublicCode(st.id, publicCode)}
                                title="Copiar código personal para listas públicas (Ley 21.719)"
                                className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#166534] hover:bg-[#D7F5E3]"
                              >
                                <span>{publicCode}</span>
                                {copiedCodeId === st.id ? (
                                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                ) : (
                                  <Copy className="h-2.5 w-2.5 opacity-70" aria-hidden="true" />
                                )}
                              </button>
                              <span className="font-mono">{st.identifier}</span>
                              <span>· Asist. {st.attendancePct}%</span>
                            </div>
                          </div>
                          {avg !== null ? (
                            <span
                              className={`inline-flex h-8 min-w-[44px] shrink-0 items-center justify-center rounded-lg px-2.5 font-mono text-xs font-bold tabular-nums ${getGradeChipClasses(
                                avg
                              )}`}
                            >
                              {formatChileanGrade(avg)}
                            </span>
                          ) : (
                            <span className="rounded-lg bg-[#F4F5F7] px-2.5 py-1 font-mono text-[11px] text-[#6B7280]">
                              S/N
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {st.grades.length === 0 ? (
                            <span className="text-xs text-[#9CA3AF]">Sin notas aún</span>
                          ) : (
                            st.grades.map((g) => (
                              <span
                                key={g.id}
                                title={`${g.title} (${g.category}) · ${g.date}`}
                                className={`inline-flex h-7 min-w-[34px] items-center justify-center rounded-lg px-2 font-mono text-xs font-semibold tabular-nums ${getGradeChipClasses(
                                  g.score
                                )}`}
                              >
                                {formatChileanGrade(g.score)}
                              </span>
                            ))
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F1F2F5] pt-2.5">
                          {caps.canUseCoursesAndGrades ? (
                            <button
                              type="button"
                              onClick={() => setGradeStudentId(isAddingHere ? null : st.id)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#111214] px-3.5 py-1.5 text-xs font-semibold text-white"
                            >
                              + Nota
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenPricing?.()}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#F4F5F7] px-3 py-1.5 text-xs font-semibold text-[#525866]"
                            >
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Libro Plus
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPortalStudent(st)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#E5E7EB] bg-[#FAFBFD] px-3 py-1.5 text-xs font-semibold text-[#111214]"
                          >
                            <Share2 className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                            Portal
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExportStudentReport(st)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111214]"
                          >
                            <FileText className="h-3.5 w-3.5 text-[#503BB0]" aria-hidden="true" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveStudent(st.id)}
                            className="ml-auto px-2 py-1 text-xs font-medium text-[#9CA3AF] hover:text-[#B84A47]"
                          >
                            Quitar
                          </button>
                        </div>

                        {isAddingHere && (
                          <form
                            onSubmit={handleAddGrade}
                            className="space-y-2 rounded-2xl bg-[#F6F7F9] p-3"
                          >
                            <input
                              type="text"
                              required
                              value={gradeTitle}
                              onChange={(e) => setGradeTitle(e.target.value)}
                              placeholder="Evaluación (ej. Test de Navette)"
                              className="w-full rounded-xl bg-white px-3 py-2 text-xs text-[#111214]"
                            />
                            <div className="flex items-center gap-2">
                              <select
                                value={gradeCategory}
                                onChange={(e) =>
                                  setGradeCategory(e.target.value as GradeEntry['category'])
                                }
                                className="flex-1 rounded-xl bg-white px-2.5 py-2 text-xs text-[#111214]"
                              >
                                <option value="Práctica">Práctica</option>
                                <option value="Test Físico">Test Físico</option>
                                <option value="Actitudinal">Actitudinal</option>
                                <option value="Teórica">Teórica</option>
                              </select>
                              <input
                                type="number"
                                min={1.0}
                                max={7.0}
                                step={0.1}
                                required
                                value={gradeScore}
                                onChange={(e) => setGradeScore(e.target.value)}
                                className="w-20 rounded-xl bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#111214]"
                              />
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setGradeStudentId(null)}
                                className="px-3 py-1.5 text-xs text-[#6B7280]"
                              >
                                Cancelar
                              </button>
                              <button
                                type="submit"
                                className="rounded-full bg-[#111214] px-4 py-1.5 text-xs font-semibold text-white"
                              >
                                Guardar nota
                              </button>
                            </div>
                          </form>
                        )}
                      </article>
                    );
                  })
                )}
              </div>

              {/* Clean Full-Width Desktop Table (md+) */}
              <div className="hidden md:block overflow-hidden rounded-[26px] border border-[#ECEEF2] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-[#F6F7F9] text-[#6B7280]">
                        <th className="py-3.5 pl-5 pr-3 font-medium">
                          {isCoachMode ? 'Atleta' : 'Estudiante'}
                        </th>
                        <th className="py-3.5 px-3 font-medium">Calificaciones (1,0 – 7,0)</th>
                        <th className="py-3.5 px-4 font-medium text-center">Promedio</th>
                        <th className="py-3.5 pl-3 pr-5 font-medium text-right">Asist. / Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F2F5]">
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-xs text-[#6B7280]">
                            {activeCourse.students.length === 0
                              ? 'Aún no hay estudiantes en este curso. Agrégalos abajo o importa desde Excel/CSV.'
                              : 'No hay estudiantes que coincidan con tu búsqueda o filtro.'}
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((st) => {
                        const avg = calculateStudentAverage(st.grades);
                        const isAddingHere = gradeStudentId === st.id;
                        const publicCode = resolveStudentPublicCode(st, activeCourse.context);
                        return (
                          <React.Fragment key={st.id}>
                            <tr className="hover:bg-[#FAFAFB] transition-colors">
                              <td className="py-4 pl-5 pr-3 align-middle min-w-[200px]">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-display text-[13px] font-semibold text-[#111214]">
                                    {st.name}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyPublicCode(st.id, publicCode)}
                                    title="Copiar código personal seudonimizado para listas públicas (Ley 21.719)"
                                    className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#166534] hover:bg-[#D7F5E3] transition-colors"
                                  >
                                    <span>{publicCode}</span>
                                    {copiedCodeId === st.id ? (
                                      <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                    ) : (
                                      <Copy className="h-2.5 w-2.5 opacity-70" aria-hidden="true" />
                                    )}
                                  </button>
                                </div>
                                <p className="mt-0.5 text-[11px] text-[#8E929B]">
                                  <span className="font-mono">{st.identifier}</span>
                                  {st.notes && ` · ${st.notes}`}
                                </p>
                              </td>

                              <td className="py-4 px-3 align-middle">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {st.grades.length === 0 ? (
                                    <span className="text-[#9CA3AF]">Sin notas aún</span>
                                  ) : (
                                    st.grades.map((g) => (
                                      <span
                                        key={g.id}
                                        title={`${g.title} (${g.category}) · ${g.date}`}
                                        className={`inline-flex h-8 min-w-[36px] items-center justify-center rounded-lg px-2 font-mono text-xs font-semibold tabular-nums ${getGradeChipClasses(
                                          g.score
                                        )}`}
                                      >
                                        {formatChileanGrade(g.score)}
                                      </span>
                                    ))
                                  )}
                                  {caps.canUseCoursesAndGrades ? (
                                    <button
                                      type="button"
                                      onClick={() => setGradeStudentId(isAddingHere ? null : st.id)}
                                      title={`Agregar calificación a ${st.name}`}
                                      aria-label={`Agregar nota a ${st.name}`}
                                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 text-[11px] font-semibold text-[#111214] hover:border-[#111214] transition-colors"
                                    >
                                      <span>+ Nota</span>
                                      <ChevronRight className="h-3 w-3 text-[#6B7280]" aria-hidden="true" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onOpenPricing?.()}
                                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F4F5F7] px-2.5 text-[11px] font-semibold text-[#525866] hover:bg-[#E8EAEE]"
                                    >
                                      <Lock className="h-3 w-3" aria-hidden="true" />
                                      <span>Libro Plus</span>
                                    </button>
                                  )}
                                </div>
                              </td>

                              <td className="py-4 px-4 align-middle text-center">
                                {avg !== null ? (
                                  <span
                                    className={`inline-flex h-8 min-w-[44px] items-center justify-center rounded-lg px-2.5 font-mono text-xs font-bold tabular-nums ${getGradeChipClasses(
                                      avg
                                    )}`}
                                  >
                                    {formatChileanGrade(avg)}
                                  </span>
                                ) : (
                                  <span className="font-mono text-[#9CA3AF]">—</span>
                                )}
                              </td>

                              <td className="py-4 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                                    {st.attendancePct}%
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setPortalStudent(st)}
                                    title={`Compartir portal privado de progreso de ${st.name}`}
                                    aria-label={`Portal privado de ${st.name}`}
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#111214] hover:border-[#111214] transition-colors whitespace-nowrap"
                                  >
                                    <Share2 className="h-3 w-3 text-[#16A34A]" aria-hidden="true" />
                                    <span>Portal / WA</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleExportStudentReport(st)}
                                    title={`Descargar informe PDF individual de ${st.name}`}
                                    aria-label={`Informe PDF de ${st.name}`}
                                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111214] hover:border-[#111214] transition-colors whitespace-nowrap"
                                  >
                                    <FileText className="h-3 w-3 text-[#503BB0]" aria-hidden="true" />
                                    <span>Informe PDF</span>
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Eliminar estudiante ${st.name}`}
                                    onClick={() => handleRemoveStudent(st.id)}
                                    className="text-[#9CA3AF] hover:text-[#B84A47] font-medium"
                                  >
                                    Quitar
                                  </button>
                                </div>
                              </td>
                            </tr>

                            {isAddingHere && (
                              <tr className="bg-[#F6F7F9]">
                                <td colSpan={4} className="px-5 py-3.5">
                                  <form
                                    onSubmit={handleAddGrade}
                                    className="flex flex-wrap items-center gap-2.5"
                                  >
                                    <input
                                      type="text"
                                      required
                                      value={gradeTitle}
                                      onChange={(e) => setGradeTitle(e.target.value)}
                                      placeholder="Evaluación (ej. Test de Navette)"
                                      aria-label="Nombre de evaluación"
                                      className="flex-1 min-w-[180px] rounded-xl bg-white px-3 py-2 text-xs text-[#111214]"
                                    />
                                    <select
                                      value={gradeCategory}
                                      onChange={(e) =>
                                        setGradeCategory(e.target.value as GradeEntry['category'])
                                      }
                                      aria-label="Tipo de calificación"
                                      className="rounded-xl bg-white px-3 py-2 text-xs text-[#111214]"
                                    >
                                      <option value="Práctica">Práctica</option>
                                      <option value="Test Físico">Test Físico</option>
                                      <option value="Actitudinal">Actitudinal</option>
                                      <option value="Teórica">Teórica</option>
                                    </select>
                                    <input
                                      type="number"
                                      min={1.0}
                                      max={7.0}
                                      step={0.1}
                                      required
                                      value={gradeScore}
                                      onChange={(e) => setGradeScore(e.target.value)}
                                      aria-label="Nota escala 1.0 a 7.0"
                                      className="w-20 rounded-xl bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#111214]"
                                    />
                                    <button
                                      type="submit"
                                      className="rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
                                    >
                                      Guardar nota
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setGradeStudentId(null)}
                                      className="px-2 py-1.5 text-xs text-[#6B7280]"
                                    >
                                      Cancelar
                                    </button>
                                  </form>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Add Student Inline Bar */}
              <form
                onSubmit={handleAddStudent}
                className="grid grid-cols-1 gap-2.5 rounded-[24px] bg-[#F6F7F9] p-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <label htmlFor="st-name" className="sr-only">Nombre estudiante</label>
                  <input
                    id="st-name"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Agregar estudiante (nombre completo)"
                    className="w-full rounded-2xl bg-white px-3.5 py-2.5 text-xs text-[#111214]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="st-id" className="sr-only">Código interno o número de lista</label>
                  <input
                    id="st-id"
                    type="text"
                    value={studentIdCode}
                    onChange={(e) => setStudentIdCode(e.target.value)}
                    placeholder="N° lista / Cód. interno (evitar RUT)"
                    className="w-full rounded-2xl bg-white px-3.5 py-2.5 font-mono text-xs text-[#111214]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="st-notes" className="sr-only">Observaciones pedagógicas</label>
                  <input
                    id="st-notes"
                    type="text"
                    value={studentNotes}
                    onChange={(e) => setStudentNotes(e.target.value)}
                    placeholder="Obs. pedagógicas / DUA (privado)"
                    className="w-full rounded-2xl bg-white px-3.5 py-2.5 text-xs text-[#111214]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-2xl bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] sm:col-span-2 whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Agregar
                </button>
                {draftClinicalTerms.length > 0 && (
                  <p className="sm:col-span-12 flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Detectamos posibles datos de salud o PIE ({draftClinicalTerms.join(', ')}). Por Ley 21.719, registra antecedentes médicos únicamente en la pestaña privada <strong>Pagos, Ficha y RPE</strong> con consentimiento del apoderado/titular y deja este campo solo para apoyos pedagógicos generales.
                    </span>
                  </p>
                )}
              </form>
            </div>
          )}

          {/* TAB 1.25: COACH HUB — PAYMENTS, HEALTH/BMI & RPE MESOCYCLES (COACH & PRO) */}
          {innerTab === 'coach_hub' && (
            caps.canUseClientBillingAndHealth ? (
              <CoachClientManagementPanel
                course={activeCourse}
                canUseOverloadAlerts={caps.canUseMesocycleOverloadAlerts}
                onUpdateCourse={onUpdateCourse}
                onOpenPricing={() => onOpenPricing?.()}
              />
            ) : (
              <UpgradeGate
                featureTitle="Pagos, Ficha Física e IMC y Carga sRPE"
                description="Controla mensualidades de clientes, registra peso, talla, IMC automático y lesiones activas, y monitorea la carga semanal por sesión (sRPE)."
                requiredTier="coach"
                highlights={[
                  'Control de mensualidades (Al día / Pendiente / Vencido) y recaudación mensual',
                  'Ficha física y médica con cálculo automático de IMC y alertas de lesiones',
                  'Mesociclos y carga semanal (RPE × minutos) con alertas de sobrecarga en Pro',
                ]}
                onOpenPricing={() => onOpenPricing?.()}
              />
            )
          )}

          {/* TAB 1.5: PHYSICAL FITNESS BATTERY (COACH & PRO) */}
          {innerTab === 'fitness' && (
            <FitnessBatteryPanel
              course={activeCourse}
              canUseFitnessBattery={caps.canUseFitnessBattery}
              onUpdateCourse={onUpdateCourse}
              onOpenPricing={() => onOpenPricing?.()}
              onNotify={notify}
            />
          )}

          {/* TAB 2: AUTOMATIC EVALUATION INDICATORS (PLUS & PRO) */}
          {innerTab === 'indicators' && !caps.canUseCoursesAndGrades && (
            <div className="rounded-[26px] border border-[#E5E7EB] bg-[#FAFBFD] p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
                <Crown className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#111214]">
                Indicadores automáticos disponibles desde Plan Plus
              </h3>
              <p className="mx-auto max-w-md text-xs text-[#6B7280]">
                En Plan Base Gratis ya puedes importar tus listas desde Excel/CSV y descargar informes individuales PDF. Activa Plus o PRO para llevar notas 1,0–7,0 y analítica por curso.
              </p>
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-bold text-[#E8EE63] hover:opacity-90"
                >
                  Ver planes Plus y PRO
                </button>
              )}
            </div>
          )}
          {innerTab === 'indicators' && caps.canUseCoursesAndGrades && courseIndicators && (
            <div data-testid="evaluation-indicators-panel" className="space-y-5">
              {/* 4 Clean Unboxed KPI Metrics */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-[24px] bg-[#F6F7F9] p-5">
                  <p className="text-xs text-[#6B7280]">
                    {isCoachMode ? 'Promedio plantel' : 'Promedio curso'}
                  </p>
                  <p className="mt-2 font-display text-3xl font-bold text-[#111214] tabular-nums">
                    {courseIndicators.courseAverage !== null
                      ? formatChileanGrade(courseIndicators.courseAverage)
                      : 'S/N'}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8E929B] tabular-nums">
                    {courseIndicators.totalGrades} evaluaciones registradas
                  </p>
                </div>

                <div className="rounded-[24px] bg-[#E2F9EB] p-5">
                  <p className="text-xs text-[#14532D]">Tasa de aprobación</p>
                  <p className="mt-2 font-display text-3xl font-bold text-[#14532D] tabular-nums">
                    {courseIndicators.approvalRatePct}%
                  </p>
                  <p className="mt-1 text-[11px] text-[#14532D]/80 tabular-nums">
                    Nota igual o superior a 4,0
                  </p>
                </div>

                <div className="rounded-[24px] bg-[#EFEBFD] p-5">
                  <p className="text-xs text-[#503BB0]">Logro destacado</p>
                  <p className="mt-2 font-display text-3xl font-bold text-[#503BB0] tabular-nums">
                    {courseIndicators.distinctionRatePct}%
                  </p>
                  <p className="mt-1 text-[11px] text-[#503BB0]/80 tabular-nums">
                    Promedio entre 6,0 y 7,0
                  </p>
                </div>

                <div className="rounded-[24px] bg-[#E5F6FE] p-5">
                  <p className="text-xs text-[#0E5B7D]">Asistencia promedio</p>
                  <p className="mt-2 font-display text-3xl font-bold text-[#0E5B7D] tabular-nums">
                    {courseIndicators.averageAttendancePct}%
                  </p>
                  <p className="mt-1 text-[11px] text-[#0E5B7D]/80 tabular-nums">
                    {courseIndicators.evaluatedStudents} de {courseIndicators.totalStudents} evaluados
                  </p>
                </div>
              </div>

              {/* Category Breakdown + Score Distribution */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#111214]">
                      <BarChart3 className="h-4 w-4 text-[#503BB0]" aria-hidden="true" />
                      Indicadores por tipo de evaluación
                    </h3>
                    <span className="font-mono text-[11px] text-[#8E929B]">Escala 1,0–7,0</span>
                  </div>

                  {courseIndicators.byCategory.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6B7280]">
                      Registra al menos una evaluación para generar indicadores automáticos por área.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {courseIndicators.byCategory.map((cat) => {
                        const widthPct = Math.round((cat.average / 7.0) * 100);
                        return (
                          <div key={cat.category} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-[#111214]">
                                {cat.category}{' '}
                                <span className="font-normal text-[#8E929B] tabular-nums">
                                  ({cat.count})
                                </span>
                              </span>
                              <span className="font-mono font-bold text-[#111214] tabular-nums">
                                {formatChileanGrade(cat.average)}
                              </span>
                            </div>
                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F2F5]">
                              <div
                                style={{ width: `${widthPct}%` }}
                                className="h-full rounded-full bg-[#111214]"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-4">
                  <h3 className="font-display text-sm font-bold text-[#111214]">
                    Distribución de logro
                  </h3>
                  <div className="space-y-3">
                    {courseIndicators.distribution.map((bucket) => {
                      const barColor =
                        bucket.key === 'destacado'
                          ? 'bg-[#85E8A8]'
                          : bucket.key === 'logrado'
                          ? 'bg-[#7CD4FA]'
                          : bucket.key === 'desarrollo'
                          ? 'bg-[#E8EE63]'
                          : 'bg-[#F26666]';
                      return (
                        <div key={bucket.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#111214]">
                              {bucket.label}{' '}
                              <span className="font-mono text-[11px] text-[#8E929B]">
                                {bucket.rangeLabel}
                              </span>
                            </span>
                            <span className="font-mono font-semibold text-[#111214] tabular-nums">
                              {bucket.count} ({bucket.pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F1F2F5]">
                            <div
                              style={{ width: `${Math.max(bucket.pct, bucket.count > 0 ? 8 : 0)}%` }}
                              className={`h-full rounded-full ${barColor}`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Support / Follow-up Alerts */}
              <section className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#111214]">
                    <AlertTriangle className="h-4 w-4 text-[#B84A47]" aria-hidden="true" />
                    {isCoachMode ? 'Atletas en seguimiento' : 'Estudiantes en seguimiento'}
                  </h3>
                  <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                    {courseIndicators.attentionList.length} alertas
                  </span>
                </div>

                {courseIndicators.attentionList.length === 0 ? (
                  <p className="rounded-2xl bg-[#E2F9EB] px-4 py-3 text-xs font-medium text-[#14532D]">
                    Todo el grupo mantiene promedio sobre 5,0 y asistencia igual o superior al 90%.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {courseIndicators.attentionList.map((item) => (
                      <div
                        key={item.studentId}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-[#FCEEEC] px-4 py-3 text-xs"
                      >
                        <span className="font-semibold text-[#111214]">{item.studentName}</span>
                        <span className="font-mono font-semibold text-[#B84A47] tabular-nums">
                          {item.reason}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Cross-Course / Squad Benchmark (PRO Advanced Analytics) */}
              {caps.canUseAdvancedIndicators ? (
                <section
                  data-testid="pro-cross-course-benchmarks"
                  className="rounded-[26px] bg-[#111214] p-5 text-white space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold">
                      Comparativa global de {isCoachMode ? 'planteles' : 'cursos'} (PRO)
                    </h3>
                    <span className="font-mono text-[11px] text-[#E8EE63]">
                      {crossBenchmarks.length} grupos
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {crossBenchmarks.map((b) => (
                      <button
                        key={b.courseId}
                        type="button"
                        onClick={() => onSelectCourse(b.courseId)}
                        className="rounded-2xl bg-white/10 p-4 text-left hover:bg-white/15 transition-colors"
                      >
                        <p className="font-display text-xs font-bold text-white truncate">
                          {b.courseName}
                        </p>
                        <div className="mt-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
                          <span className="text-[#E8EE63] font-bold">
                            {b.average !== null ? formatChileanGrade(b.average) : 'S/N'}
                          </span>
                          <span className="text-white/70">
                            {b.approvalRatePct}% apr. · {b.attendancePct}% asist.
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-[#F6F7F9] px-5 py-4 text-xs">
                  <span className="text-[#525866]">
                    <strong className="text-[#111214]">Comparativa global entre cursos y planteles</strong> disponible en Plan PRO (activación por administración).
                  </span>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: COURSE SCHEDULE */}
          {innerTab === 'schedule' && !caps.canUseCoursesAndGrades && (
            <div className="rounded-[26px] border border-[#E5E7EB] bg-[#FAFBFD] p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
                <Crown className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#111214]">
                Horarios recurrentes disponibles desde Plan Plus
              </h3>
              <p className="mx-auto max-w-md text-xs text-[#6B7280]">
                Vincula bloques semanales de cada curso con tu calendario docente al activar Plan Plus o PRO.
              </p>
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-bold text-[#E8EE63] hover:opacity-90"
                >
                  Ver planes Plus y PRO
                </button>
              )}
            </div>
          )}
          {innerTab === 'schedule' && caps.canUseCoursesAndGrades && (
            <div className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-5">
              <form
                onSubmit={handleAddScheduleSlot}
                className="grid grid-cols-1 gap-2.5 rounded-2xl bg-[#F6F7F9] p-4 sm:grid-cols-12"
              >
                <div className="sm:col-span-3">
                  <label htmlFor="sch-day" className="block text-xs font-medium text-[#6B7280]">Día</label>
                  <select
                    id="sch-day"
                    value={slotDay}
                    onChange={(e) => setSlotDay(Number(e.target.value) as CourseScheduleSlot['dayOfWeek'])}
                    className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-xs text-[#111214]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>{DAY_NAMES_FULL[d]}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="sch-start" className="block text-xs font-medium text-[#6B7280]">Inicio</label>
                  <input
                    id="sch-start"
                    type="time"
                    value={slotStart}
                    onChange={(e) => setSlotStart(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-white px-2.5 py-2 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="sch-end" className="block text-xs font-medium text-[#6B7280]">Término</label>
                  <input
                    id="sch-end"
                    type="time"
                    value={slotEnd}
                    onChange={(e) => setSlotEnd(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-white px-2.5 py-2 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="sch-loc" className="block text-xs font-medium text-[#6B7280]">Espacio</label>
                  <input
                    id="sch-loc"
                    type="text"
                    value={slotLocation}
                    onChange={(e) => setSlotLocation(e.target.value)}
                    placeholder="Gimnasio / Cancha"
                    className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 flex items-end">
                  <button
                    type="submit"
                    className="w-full min-h-[36px] rounded-xl bg-[#111214] px-3 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
                  >
                    Agregar
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {activeCourse.schedule.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6B7280]">
                    Sin horarios asignados aún.
                  </p>
                ) : (
                  activeCourse.schedule.map((slot) => (
                    <div
                      key={slot.id}
                      className="flex items-center justify-between rounded-2xl bg-[#F6F7F9] px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <Clock className="h-4 w-4 text-[#111214] shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-[#111214]">
                            {DAY_NAMES_FULL[slot.dayOfWeek]} ·{' '}
                            <span className="font-mono tabular-nums">
                              {slot.startTime} – {slot.endTime}
                            </span>
                          </p>
                          <p className="text-[#6B7280]">{slot.location}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveScheduleSlot(slot.id)}
                        className="text-[#6B7280] hover:text-[#B84A47] font-medium"
                      >
                        Quitar
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB 4: EXAMS & CALENDAR REMINDERS */}
          {innerTab === 'exams' && !caps.canUseCoursesAndGrades && (
            <div className="rounded-[26px] border border-[#E5E7EB] bg-[#FAFBFD] p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
                <Crown className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#111214]">
                Programación de evaluaciones disponible desde Plan Plus
              </h3>
              <p className="mx-auto max-w-md text-xs text-[#6B7280]">
                Agenda pruebas prácticas con recordatorios automáticos en tu calendario al activar Plan Plus o PRO.
              </p>
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="inline-flex items-center gap-2 rounded-full bg-[#111214] px-5 py-2.5 text-xs font-bold text-[#E8EE63] hover:opacity-90"
                >
                  Ver planes Plus y PRO
                </button>
              )}
            </div>
          )}
          {innerTab === 'exams' && caps.canUseCoursesAndGrades && (
            <div className="rounded-[26px] border border-[#ECEEF2] bg-white p-5 space-y-5">
              <form
                onSubmit={handleCreateExam}
                className="space-y-3 rounded-2xl bg-[#F6F7F9] p-4"
              >
                <p className="font-display text-xs font-semibold text-[#111214]">
                  Programar evaluación con recordatorio automático al calendario
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label htmlFor="ex-title" className="block text-xs font-medium text-[#6B7280]">
                      Título de evaluación / examen
                    </label>
                    <input
                      id="ex-title"
                      type="text"
                      required
                      value={examTitle}
                      onChange={(e) => setExamTitle(e.target.value)}
                      placeholder="Ej. Rúbrica circuito gimnástico"
                      className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="ex-date" className="block text-xs font-medium text-[#6B7280]">Fecha</label>
                    <input
                      id="ex-date"
                      type="date"
                      required
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-white px-2.5 py-2 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="ex-time" className="block text-xs font-medium text-[#6B7280]">Hora</label>
                    <input
                      id="ex-time"
                      type="time"
                      value={examTime}
                      onChange={(e) => setExamTime(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-white px-2.5 py-2 font-mono text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="ex-rem" className="block text-xs font-medium text-[#6B7280]">Aviso (días)</label>
                    <input
                      id="ex-rem"
                      type="number"
                      min={1}
                      max={14}
                      value={examReminderDays}
                      onChange={(e) => setExamReminderDays(Number(e.target.value) || 3)}
                      className="mt-1 w-full rounded-xl bg-white px-2.5 py-2 font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={examNotes}
                    onChange={(e) => setExamNotes(e.target.value)}
                    placeholder="Indicaciones, materiales o criterios a evaluar..."
                    aria-label="Notas de la evaluación"
                    className="flex-1 rounded-xl bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    Guardar en Calendario
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {courseExams.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6B7280]">
                    No hay evaluaciones programadas para este curso.
                  </p>
                ) : (
                  courseExams.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex items-start justify-between gap-3 rounded-2xl bg-[#F6F7F9] px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[#111214]">{ex.title}</p>
                        <p className="mt-0.5 text-[#6B7280]">{ex.notes}</p>
                        <span className="mt-1.5 inline-block rounded-lg bg-[#FCEEEC] px-2 py-0.5 text-[10px] font-semibold text-[#B84A47]">
                          Aviso {ex.reminderDaysBefore} días antes
                        </span>
                      </div>
                      <div className="text-right font-mono text-[#111214] tabular-nums shrink-0">
                        <p className="font-semibold">{ex.date}</p>
                        <p className="text-[11px] text-[#6B7280]">{ex.startTime}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {activeCourse && showExportModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Exportar listas con protección de datos"
          data-testid="protected-export-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#111214]/50 backdrop-blur-[2px] p-0 sm:p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowExportModal(false);
              setConfirmAnonymizeCourse(false);
            }
          }}
        >
          <div className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] bg-white p-5 sm:p-6 shadow-[0_24px_64px_rgba(17,18,20,0.22)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#166534]">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Protección de Datos · Ley 19.628 / 21.719
                </span>
                <h3 className="mt-1.5 font-display text-lg font-bold text-[#111214]">
                  Exportar y resguardar · {activeCourse.name}
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Elige si el archivo es para publicación grupal (seudonimizado) o para respaldo interno confidencial.
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar ventana de exportación"
                onClick={() => {
                  setShowExportModal(false);
                  setConfirmAnonymizeCourse(false);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E8EAEE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {privacyAudit &&
              (privacyAudit.withRutIdentifier > 0 ||
                privacyAudit.withHealthProfile > 0 ||
                privacyAudit.withClinicalTermsInNotes > 0 ||
                privacyAudit.missingPublicCode > 0) && (
              <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-[11px] text-[#92400E] space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Resumen de privacidad detectado en este grupo</span>
                </p>
                <p className="leading-relaxed">
                  {privacyAudit.withRutIdentifier > 0 && (
                    <>Se detectaron <strong>{privacyAudit.withRutIdentifier}</strong> RUT(s) en la nómina (se omiten en listas públicas y se enmascaran por defecto en libros internos). </>
                  )}
                  {privacyAudit.withClinicalTermsInNotes > 0 && (
                    <><strong>{privacyAudit.withClinicalTermsInNotes}</strong> observación(es) contienen términos clínicos o PIE (nunca se exportan en listas públicas; muévelas a la Ficha de Salud privada). </>
                  )}
                  {privacyAudit.withHealthProfile > 0 && (
                    <><strong>{privacyAudit.withHealthProfile}</strong> perfil(es) tienen ficha física/salud{privacyAudit.healthWithoutConsent > 0 ? ` (${privacyAudit.healthWithoutConsent} sin consentimiento registrado aún)` : ''}. </>
                  )}
                  {privacyAudit.missingPublicCode > 0 && (
                    <>Al exportar se asignará automáticamente un Código Personal estable a <strong>{privacyAudit.missingPublicCode}</strong> integrante(s).</>
                  )}
                </p>
              </div>
            )}

            {/* Option 1: Public Pseudonymized List (Recommended by Default) */}
            <section className="rounded-[24px] border-2 border-[#16A34A]/35 bg-[#F4FBF6] p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-md bg-[#166534] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    Recomendada para publicar / WhatsApp
                  </span>
                  <h4 className="mt-1 font-display text-sm font-bold text-[#111214]">
                    Lista Pública Seudonimizada (por Código Personal)
                  </h4>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#4B5563]">
                    Expone <strong>únicamente</strong> el Código Personal (<span className="font-mono font-semibold">{activeCourse.context === 'academia' ? 'CL-XXXX' : 'EF-XXXX'}</span>) ordenado aleatoriamente. Oculta nombres, RUT, datos médicos/DUA, IMC y pagos.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-[#111214] border border-[#DCEEE2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportIncludeAttendance}
                    onChange={(e) => setExportIncludeAttendance(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#166534]"
                  />
                  Incluir asistencia (%)
                </label>
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-[#111214] border border-[#DCEEE2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportIncludeGrades}
                    onChange={(e) => setExportIncludeGrades(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#166534]"
                  />
                  Incluir calificaciones y promedio
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ready = ensureStableCourseForExport();
                    if (!ready) return;
                    await exportCourseGradesToPDF(ready, institutionalBranding, {
                      visibility: 'public',
                      includeAttendance: exportIncludeAttendance,
                      includeGrades: exportIncludeGrades,
                    });
                    notify('Lista pública seudonimizada PDF descargada.');
                  }}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#111214] px-3.5 py-2 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Descargar PDF Público
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ready = ensureStableCourseForExport();
                    if (!ready) return;
                    await exportCourseGradesToExcel(ready, {
                      visibility: 'public',
                      includeAttendance: exportIncludeAttendance,
                      includeGrades: exportIncludeGrades,
                    });
                    notify('Lista pública seudonimizada Excel descargada.');
                  }}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#166534]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#166534] hover:bg-[#ECFDF5] whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  Descargar Excel Público
                </button>
              </div>
            </section>

            {/* Option 2: Private Personal Codes Key Sheet */}
            <section className="rounded-[22px] border border-[#ECEEF2] bg-[#FAFBFD] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#111214]">
                  <KeyRound className="h-3.5 w-3.5 text-[#503BB0]" aria-hidden="true" />
                  Hoja Privada de Códigos Personales (PDF)
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7280]">
                  Tabla privada con Nombre ↔ Código Personal y espacio de firma para entregar a cada apoderado o cliente de forma individual.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ready = ensureStableCourseForExport();
                  if (!ready) return;
                  await exportPublicCodesKeyPDF(ready, institutionalBranding);
                  notify('Hoja privada de códigos personales PDF descargada.');
                }}
                className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111214] hover:border-[#111214] whitespace-nowrap"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#503BB0]" aria-hidden="true" />
                Descargar Clave PDF
              </button>
            </section>

            {/* Option 3: Confidential Internal Book (UTP / Teacher / Coach) */}
            <section className="rounded-[22px] border border-[#ECEEF2] bg-white p-4 space-y-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#111214]">
                  <Lock className="h-3.5 w-3.5 text-[#B84A47]" aria-hidden="true" />
                  Libro Interno Confidencial (solo Docente / UTP / Dirección)
                </p>
                <p className="mt-0.5 text-[11px] text-[#6B7280]">
                  Incluye nombres completos y sello de documento confidencial. No publicar en diarios murales ni grupos de WhatsApp.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="inline-flex items-center gap-2 text-xs text-[#374151] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportIncludeNotes}
                    onChange={(e) => setExportIncludeNotes(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#111214]"
                  />
                  Incluir observaciones internas / DUA (omitidas por defecto)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#374151] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportRevealRut}
                    onChange={(e) => setExportRevealRut(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#111214]"
                  />
                  Mostrar RUT completo sin enmascarar (por defecto **.***.*XX-X)
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const ready = ensureStableCourseForExport();
                    if (!ready) return;
                    await exportCourseGradesToPDF(ready, institutionalBranding, {
                      visibility: 'internal',
                      includeNotes: exportIncludeNotes,
                      revealFullRut: exportRevealRut,
                    });
                    notify('Libro interno confidencial PDF descargado.');
                  }}
                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                  PDF Interno
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ready = ensureStableCourseForExport();
                    if (!ready) return;
                    await exportCourseGradesToExcel(ready, {
                      visibility: 'internal',
                      includeNotes: exportIncludeNotes,
                      revealFullRut: exportRevealRut,
                    });
                    notify('Libro interno confidencial Excel descargado.');
                  }}
                  className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-semibold text-[#111214] hover:bg-[#E8EAEE] whitespace-nowrap"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
                  Excel Interno
                </button>
              </div>
            </section>

            {/* Option 4: End-of-Year Anonymization & Archival (Ley 21.719 Retention Limit) */}
            {activeCourse.students.length > 0 && (
              <section className="rounded-[22px] border border-[#F3D8D6] bg-[#FFF8F8] p-4 space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#9A3431]">
                      <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Cierre de año / Anonimizar nómina (Ley 21.719)
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-[#6B4A48]">
                      Conserva promedios, notas y asistencia bajo cada Código Personal, pero elimina permanentemente nombres, RUTs, observaciones, ficha de salud y pagos.
                    </p>
                  </div>
                  {!confirmAnonymizeCourse && (
                    <button
                      type="button"
                      onClick={() => setConfirmAnonymizeCourse(true)}
                      className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E7B5B2] bg-white px-3 py-1.5 text-xs font-semibold text-[#B84A47] hover:bg-[#FCEEEC] whitespace-nowrap"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      Anonimizar grupo
                    </button>
                  )}
                </div>

                {confirmAnonymizeCourse && (
                  <div className="rounded-xl bg-white border border-[#E7B5B2] p-3 space-y-2">
                    <p className="text-[11px] font-semibold text-[#9A3431]">
                      Esta acción no se puede deshacer. Descarga antes tu Libro Interno si necesitas respaldo oficial.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const archived = anonymizeCourseForArchive(activeCourse);
                          onUpdateCourse(archived);
                          setConfirmAnonymizeCourse(false);
                          setShowExportModal(false);
                          notify(
                            `Grupo archivado y anonimizado: se conservaron métricas por Código Personal sin datos personales.`
                          );
                        }}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-xl bg-[#B84A47] px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-95"
                      >
                        Confirmar anonimización permanente
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmAnonymizeCourse(false)}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-xl bg-[#F4F5F7] px-3.5 py-1.5 text-xs font-semibold text-[#4B5563]"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {activeCourse && (
        <RosterImportModal
          open={showImportModal}
          courseName={activeCourse.name}
          existingStudents={activeCourse.students}
          onClose={() => setShowImportModal(false)}
          onImportStudents={handleImportStudents}
        />
      )}

      {activeCourse && portalStudent && (
        <ProgressPortalShareModal
          course={activeCourse}
          student={portalStudent}
          canUseClientPortal={caps.canUseClientPortal}
          maxClientPortals={caps.maxClientPortals}
          onOpenPricing={() => onOpenPricing?.()}
          onClose={() => setPortalStudent(null)}
          onNotify={notify}
        />
      )}
    </div>
  );
};
