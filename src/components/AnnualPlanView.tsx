import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnnualUnit,
  Course,
  CurriculumOA,
  EducationLevel,
  InstitutionalBranding,
  LessonPlan,
  SubscriptionTier,
} from '../types';
import { CURRICULUM_OAS, EDUCATION_LEVELS } from '../data/curriculum';
import { getSubjectsForLevel, getUnitsForLevel } from '../utils/curriculumLogic';
import { exportAnnualPlanToExcel, exportAnnualPlanToPDF } from '../utils/exporters';
import { getPlanCapabilities } from '../utils/subscriptionLogic';
import { CurriculumCoveragePanel } from './CurriculumCoveragePanel';

interface AnnualPlanViewProps {
  units: AnnualUnit[];
  plans: LessonPlan[];
  courses: Course[];
  branding?: InstitutionalBranding;
  subscriptionTier?: SubscriptionTier;
  onSaveUnit: (unit: AnnualUnit) => void;
  onDeleteUnit: (unitId: string) => void;
  onOpenPlan: (planId: string) => void;
  onCreatePlanForOA?: (oa: CurriculumOA) => void;
  onOpenPricing?: () => void;
  onNotify?: (message: string) => void;
}

const SCHOOL_MONTHS = [
  { num: 3, label: 'Mar' },
  { num: 4, label: 'Abr' },
  { num: 5, label: 'May' },
  { num: 6, label: 'Jun' },
  { num: 7, label: 'Jul' },
  { num: 8, label: 'Ago' },
  { num: 9, label: 'Sep' },
  { num: 10, label: 'Oct' },
  { num: 11, label: 'Nov' },
  { num: 12, label: 'Dic' },
];

const UNIT_COLORS = ['#E8EE63', '#7CD4FA', '#9884F4', '#85E8A8', '#F26666'];

function buildEmptyUnit(year: number): AnnualUnit {
  const now = new Date().toISOString();
  return {
    id: `unit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    year,
    semester: 1,
    title: '',
    level: '5° Básico',
    subject: 'Educación Física y Salud',
    courseId: '',
    startMonth: 3,
    endMonth: 5,
    oaCodes: [],
    objectivesSummary: '',
    assessmentStrategy: '',
    plannedSessions: 8,
    linkedPlanIds: [],
    color: '#E8EE63',
    updatedAt: now,
  };
}

export const AnnualPlanView: React.FC<AnnualPlanViewProps> = ({
  units,
  plans,
  courses,
  branding,
  subscriptionTier = 'free',
  onSaveUnit,
  onDeleteUnit,
  onOpenPlan,
  onCreatePlanForOA,
  onOpenPricing,
  onNotify,
}) => {
  const caps = useMemo(() => getPlanCapabilities(subscriptionTier), [subscriptionTier]);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [semesterFilter, setSemesterFilter] = useState<'all' | 1 | 2>('all');
  const [editingUnit, setEditingUnit] = useState<AnnualUnit | null>(null);

  const visibleUnits = useMemo(() => {
    return units
      .filter((u) => u.year === selectedYear && (semesterFilter === 'all' || u.semester === semesterFilter))
      .sort((a, b) => a.semester - b.semester || a.startMonth - b.startMonth);
  }, [units, selectedYear, semesterFilter]);

  const availableOAsForEditing = useMemo(() => {
    if (!editingUnit) return [];
    return CURRICULUM_OAS.filter((oa) => oa.level === editingUnit.level);
  }, [editingUnit]);

  const suggestedUnitsForEditingLevel = useMemo(() => {
    if (!editingUnit) return [];
    return getUnitsForLevel(editingUnit.level, CURRICULUM_OAS, []);
  }, [editingUnit]);

  const coursesForEditingLevel = useMemo(() => {
    if (!editingUnit) return courses;
    return courses.filter((c) => c.level === editingUnit.level);
  }, [editingUnit, courses]);

  const totalCoveredOAs = useMemo(() => {
    const set = new Set<string>();
    visibleUnits.forEach((u) => u.oaCodes.forEach((c) => set.add(c)));
    return set.size;
  }, [visibleUnits]);

  const totalSessions = useMemo(
    () => visibleUnits.reduce((acc, u) => acc + u.plannedSessions, 0),
    [visibleUnits]
  );

  const handleCreateSuggestedYear = () => {
    const templates: Array<Partial<AnnualUnit>> = [
      {
        semester: 1,
        title: 'Unidad 1 · Habilidades Motrices y Condición Física Base',
        startMonth: 3,
        endMonth: 5,
        oaCodes: ['OA 1', 'OA 6', 'OA 9'],
        objectivesSummary: 'Diagnóstico motriz, patrones combinados de locomoción/manipulación y hábitos de vida activa.',
        assessmentStrategy: 'Lista de cotejo motriz + Circuito diagnóstico',
        plannedSessions: 10,
        color: '#E8EE63',
      },
      {
        semester: 1,
        title: 'Unidad 2 · Juegos Colectivos, Cooperación y Fair Play',
        startMonth: 5,
        endMonth: 7,
        oaCodes: ['OA 2', 'OA 4', 'OA 11'],
        objectivesSummary: 'Resolución táctica en juegos modificados, trabajo en equipo y respeto de reglas.',
        assessmentStrategy: 'Rúbrica de desempeño táctico y actitudinal',
        plannedSessions: 8,
        color: '#7CD4FA',
      },
      {
        semester: 2,
        title: 'Unidad 3 · Expresión Corporal, Ritmo y Folclore Chileno',
        startMonth: 8,
        endMonth: 9,
        oaCodes: ['OA 3', 'OA 5'],
        objectivesSummary: 'Secuencias rítmicas, coordinación grupal y danzas tradicionales.',
        assessmentStrategy: 'Rúbrica de secuencia coreográfica grupal',
        plannedSessions: 8,
        color: '#9884F4',
      },
      {
        semester: 2,
        title: 'Unidad 4 · Deportes Alternativos, Autocuidado y Vida Activa',
        startMonth: 10,
        endMonth: 12,
        oaCodes: ['OA 6', 'OA 8', 'OA 11'],
        objectivesSummary: 'Consolidación de condición física saludable, liderazgo estudiantil y muestra final.',
        assessmentStrategy: 'Portafolio de progreso personal + Rúbrica final',
        plannedSessions: 10,
        color: '#85E8A8',
      },
    ];

    const now = new Date().toISOString();
    templates.forEach((tpl, idx) => {
      onSaveUnit({
        ...buildEmptyUnit(selectedYear),
        ...tpl,
        id: `unit-${selectedYear}-${idx + 1}-${Date.now().toString(36)}`,
        year: selectedYear,
        updatedAt: now,
      } as AnnualUnit);
    });
    onNotify?.(`Se cargó una estructura anual base de 4 unidades para ${selectedYear}.`);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit || !editingUnit.title.trim()) return;
    const normalized: AnnualUnit = {
      ...editingUnit,
      title: editingUnit.title.trim(),
      endMonth: Math.max(editingUnit.startMonth, editingUnit.endMonth),
      updatedAt: new Date().toISOString(),
    };
    onSaveUnit(normalized);
    setEditingUnit(null);
  };

  const toggleOA = (code: string) => {
    if (!editingUnit) return;
    setEditingUnit((prev) => {
      if (!prev) return prev;
      const exists = prev.oaCodes.includes(code);
      return {
        ...prev,
        oaCodes: exists ? prev.oaCodes.filter((c) => c !== code) : [...prev.oaCodes, code],
      };
    });
  };

  const toggleLinkedPlan = (planId: string) => {
    if (!editingUnit) return;
    setEditingUnit((prev) => {
      if (!prev) return prev;
      const exists = prev.linkedPlanIds.includes(planId);
      return {
        ...prev,
        linkedPlanIds: exists
          ? prev.linkedPlanIds.filter((id) => id !== planId)
          : [...prev.linkedPlanIds, planId],
      };
    });
  };

  const handleExportPdf = () => {
    exportAnnualPlanToPDF(visibleUnits, plans, courses, branding);
    onNotify?.('Carta Gantt anual descargada en PDF.');
  };

  const handleExportExcel = async () => {
    await exportAnnualPlanToExcel(visibleUnits, plans, courses);
    onNotify?.('Planificación anual descargada en Excel.');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white rounded-[28px] border border-[#E8EAF0] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#6B7280]">
            <CalendarRange className="w-4 h-4 text-[#111214]" />
            Planificación Anual y Carta Gantt MINEDUC
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111214] mt-1 tracking-tight">
            Mapa de Unidades {selectedYear}
          </h1>
          <p className="text-sm text-[#6B7280] mt-1 max-w-2xl">
            Organiza tus unidades por semestre, distribuye los OA curriculares de marzo a diciembre y vincula tus clases clase a clase.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="Seleccionar año escolar"
            className="px-3.5 py-2.5 rounded-full border border-[#E8EAF0] bg-[#F6F7F9] text-xs font-bold text-[#111214]"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
              <option key={yr} value={yr}>
                Año {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={visibleUnits.length === 0}
            className="px-4 py-2.5 rounded-full border border-[#E8EAF0] bg-white text-xs font-bold text-[#111214] hover:bg-[#F6F7F9] disabled:opacity-40 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            PDF Gantt
          </button>

          <button
            type="button"
            onClick={() => void handleExportExcel()}
            disabled={visibleUnits.length === 0}
            className="px-4 py-2.5 rounded-full border border-[#E8EAF0] bg-white text-xs font-bold text-[#111214] hover:bg-[#F6F7F9] disabled:opacity-40 flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel
          </button>

          <button
            type="button"
            onClick={() => setEditingUnit(buildEmptyUnit(selectedYear))}
            className="px-5 py-2.5 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold hover:opacity-90 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Nueva unidad
          </button>
        </div>
      </div>

      {/* KPI & Semester Filter Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#FAFBFD] border border-[#E8EAF0] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#6B7280]">Unidades registradas</div>
          <div className="font-display text-2xl font-extrabold text-[#111214] mt-1">
            {visibleUnits.length}
          </div>
        </div>
        <div className="bg-[#FAFBFD] border border-[#E8EAF0] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#6B7280]">Cobertura OA distintos</div>
          <div className="font-display text-2xl font-extrabold text-[#111214] mt-1">
            {totalCoveredOAs} OA
          </div>
        </div>
        <div className="bg-[#FAFBFD] border border-[#E8EAF0] rounded-2xl p-4">
          <div className="text-xs font-semibold text-[#6B7280]">Sesiones proyectadas</div>
          <div className="font-display text-2xl font-extrabold text-[#111214] mt-1">
            {totalSessions} clases
          </div>
        </div>
        <div className="bg-[#FAFBFD] border border-[#E8EAF0] rounded-2xl p-3 flex items-center justify-center gap-1.5">
          {(
            [
              ['all', 'Todo el año'],
              [1, 'Semestre 1'],
              [2, 'Semestre 2'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={String(val)}
              type="button"
              onClick={() => setSemesterFilter(val)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                semesterFilter === val
                  ? 'bg-[#111214] text-white'
                  : 'text-[#6B7280] hover:bg-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Automatic MINEDUC OA Coverage Map (PRO Exclusive) */}
      <CurriculumCoveragePanel
        plans={plans}
        units={units}
        canUseCoverageMap={caps.canUseCoverageMap}
        onCreatePlanForOA={(oa) => onCreatePlanForOA?.(oa)}
        onOpenPricing={() => onOpenPricing?.()}
      />

      {/* Gantt Timeline */}
      {visibleUnits.length === 0 ? (
        <div className="bg-white rounded-[28px] border border-[#E8EAF0] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E8EE63] text-[#111214] mx-auto flex items-center justify-center">
            <CalendarRange className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#111214]">
            Aún no tienes unidades anuales para {selectedYear}
          </h2>
          <p className="text-sm text-[#6B7280] max-w-md mx-auto">
            Crea tu primera unidad desde cero o carga una estructura sugerida de 4 unidades MINEDUC (marzo a diciembre) para editarla a tu medida.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleCreateSuggestedYear}
              className="px-5 py-2.5 rounded-full bg-[#E8EE63] text-[#111214] text-xs font-bold hover:brightness-95"
            >
              Cargar estructura sugerida (4 unidades)
            </button>
            <button
              type="button"
              onClick={() => setEditingUnit(buildEmptyUnit(selectedYear))}
              className="px-5 py-2.5 rounded-full bg-[#111214] text-white text-xs font-bold hover:opacity-90"
            >
              Crear unidad manual
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-[28px] border border-[#E8EAF0] p-5 sm:p-6 overflow-x-auto">
          <div className="min-w-[740px]">
            {/* Months Header */}
            <div className="grid grid-cols-12 gap-2 pb-3 border-b border-[#E8EAF0] text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
              <div className="col-span-3">Unidad / Curso</div>
              <div className="col-span-9 grid grid-cols-10 gap-1 text-center">
                {SCHOOL_MONTHS.map((m) => (
                  <div key={m.num} className="py-1 rounded-lg bg-[#F6F7F9]">
                    {m.label}
                  </div>
                ))}
              </div>
            </div>

            {/* Unit Rows */}
            <div className="divide-y divide-[#F0F2F5]">
              {visibleUnits.map((unit) => {
                const startCol = Math.max(1, Math.min(10, unit.startMonth - 2));
                const endCol = Math.max(startCol, Math.min(10, unit.endMonth - 2));
                const spanCols = endCol - startCol + 1;
                const linkedPlans = plans.filter((p) => unit.linkedPlanIds.includes(p.id));
                const course = courses.find((c) => c.id === unit.courseId);

                return (
                  <div key={unit.id} className="py-4 space-y-3">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-3 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-[#111214] text-white">
                            S{unit.semester}
                          </span>
                          <span className="text-[11px] font-semibold text-[#6B7280]">
                            {unit.level}
                          </span>
                        </div>
                        <h3 className="font-display font-bold text-sm text-[#111214] mt-1 leading-snug">
                          {unit.title}
                        </h3>
                        {course && (
                          <div className="text-[11px] text-[#6B7280] mt-0.5">{course.name}</div>
                        )}
                      </div>

                      <div className="col-span-9 grid grid-cols-10 gap-1 items-center">
                        {startCol > 1 && <div style={{ gridColumn: `span ${startCol - 1}` }} />}
                        <div
                          style={{
                            gridColumn: `span ${spanCols}`,
                            backgroundColor: unit.color || '#E8EE63',
                          }}
                          className="rounded-xl px-3 py-2.5 text-[#111214] shadow-xs flex items-center justify-between gap-2"
                        >
                          <span className="text-xs font-extrabold truncate">
                            {unit.oaCodes.length > 0 ? unit.oaCodes.join(', ') : 'Sin OA'}
                          </span>
                          <span className="text-[11px] font-bold opacity-80 shrink-0">
                            {linkedPlans.length}/{unit.plannedSessions} clases
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Details + Linked Plans + Actions */}
                    <div className="pl-1 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
                      <div className="space-y-1 max-w-2xl">
                        {unit.objectivesSummary && <p className="text-[#374151]">{unit.objectivesSummary}</p>}
                        {unit.assessmentStrategy && (
                          <p className="text-[11px]">
                            <strong className="text-[#111214]">Evaluación:</strong> {unit.assessmentStrategy}
                          </p>
                        )}
                        {linkedPlans.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {linkedPlans.map((lp) => (
                              <button
                                key={lp.id}
                                type="button"
                                onClick={() => onOpenPlan(lp.id)}
                                className="px-2.5 py-1 rounded-lg bg-[#F6F7F9] hover:bg-[#111214] hover:text-white text-[11px] font-semibold text-[#111214] transition-colors"
                              >
                                {lp.title}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingUnit(unit)}
                          className="px-3 py-1.5 rounded-full border border-[#E8EAF0] text-xs font-semibold text-[#111214] hover:bg-[#F6F7F9] flex items-center gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteUnit(unit.id)}
                          className="p-1.5 rounded-full border border-[#E8EAF0] text-[#6B7280] hover:text-[#DC2626] hover:border-[#F8C4C4]"
                          aria-label="Eliminar unidad"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Unit Modal */}
      {editingUnit && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Editar unidad anual"
        >
          <form
            onSubmit={handleSaveModal}
            className="bg-white rounded-[28px] border border-[#E8EAF0] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-6 py-4 bg-[#F6F7F9] border-b border-[#E8EAF0] flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-[#111214]">
                {units.some((u) => u.id === editingUnit.id) ? 'Editar unidad anual' : 'Nueva unidad anual'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="w-8 h-8 rounded-full bg-white border border-[#E8EAF0] flex items-center justify-center"
                aria-label="Cerrar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111214] mb-1">
                  Nombre de la unidad *
                </label>
                <input
                  type="text"
                  required
                  value={editingUnit.title}
                  onChange={(e) => setEditingUnit({ ...editingUnit, title: e.target.value })}
                  placeholder="Ej. Unidad 1: Habilidades motrices combinadas"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E8EAF0] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111214] mb-1">Semestre</label>
                  <select
                    value={editingUnit.semester}
                    onChange={(e) =>
                      setEditingUnit({ ...editingUnit, semester: Number(e.target.value) === 2 ? 2 : 1 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E8EAF0] text-sm bg-white"
                  >
                    <option value={1}>Semestre 1</option>
                    <option value={2}>Semestre 2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111214] mb-1">Mes inicio</label>
                  <select
                    value={editingUnit.startMonth}
                    onChange={(e) => {
                      const sm = Number(e.target.value);
                      setEditingUnit({
                        ...editingUnit,
                        startMonth: sm,
                        endMonth: Math.max(sm, editingUnit.endMonth),
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8EAF0] text-sm bg-white"
                  >
                    {SCHOOL_MONTHS.map((m) => (
                      <option key={m.num} value={m.num}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111214] mb-1">Mes término</label>
                  <select
                    value={editingUnit.endMonth}
                    onChange={(e) =>
                      setEditingUnit({ ...editingUnit, endMonth: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E8EAF0] text-sm bg-white"
                  >
                    {SCHOOL_MONTHS.filter((m) => m.num >= editingUnit.startMonth).map((m) => (
                      <option key={m.num} value={m.num}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111214] mb-1">Clases est.</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={editingUnit.plannedSessions}
                    onChange={(e) =>
                      setEditingUnit({
                        ...editingUnit,
                        plannedSessions: Math.max(1, Number(e.target.value) || 8),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E8EAF0] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#111214] mb-1">Nivel educativo</label>
                  <select
                    value={editingUnit.level}
                    onChange={(e) => {
                      const nextLevel = e.target.value as EducationLevel;
                      const nextLevelUnits = getUnitsForLevel(nextLevel, CURRICULUM_OAS, []);
                      const nextLevelOACodes = new Set(
                        CURRICULUM_OAS.filter((oa) => oa.level === nextLevel).map((oa) => oa.code)
                      );
                      const nextSubjects = getSubjectsForLevel(nextLevel, CURRICULUM_OAS);
                      const matchedCourse = courses.find(
                        (c) => c.id === editingUnit.courseId && c.level === nextLevel
                      );
                      setEditingUnit({
                        ...editingUnit,
                        level: nextLevel,
                        subject: nextSubjects[0] ?? editingUnit.subject,
                        title: nextLevelUnits[0] ?? '',
                        oaCodes: editingUnit.oaCodes.filter((code) => nextLevelOACodes.has(code)),
                        courseId: matchedCourse ? editingUnit.courseId : '',
                      });
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E8EAF0] text-sm bg-white"
                  >
                    {EDUCATION_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111214] mb-1">
                    Curso de {editingUnit.level} (opcional)
                  </label>
                  <select
                    value={editingUnit.courseId || ''}
                    onChange={(e) => setEditingUnit({ ...editingUnit, courseId: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-[#E8EAF0] text-sm bg-white"
                  >
                    <option value="">Todos los cursos de {editingUnit.level}</option>
                    {coursesForEditingLevel.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.level})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111214] mb-1">
                  Unidades oficiales de {editingUnit.level}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {suggestedUnitsForEditingLevel.map((unitName) => (
                    <button
                      key={unitName}
                      type="button"
                      onClick={() => setEditingUnit({ ...editingUnit, title: unitName })}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                        editingUnit.title === unitName
                          ? 'bg-[#111214] text-[#E8EE63]'
                          : 'bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E8EAEE] hover:text-[#111214]'
                      }`}
                    >
                      {unitName}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111214] mb-1.5">Color en Carta Gantt</label>
                <div className="flex items-center gap-2">
                  {UNIT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setEditingUnit({ ...editingUnit, color: hex })}
                      className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${
                        editingUnit.color === hex ? 'border-[#111214] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    >
                      {editingUnit.color === hex && <Check className="w-3.5 h-3.5 text-[#111214]" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111214] mb-1.5">
                  Objetivos de Aprendizaje (OA)
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-[#FAFBFD] border border-[#E8EAF0]">
                  {availableOAsForEditing.map((oa) => {
                    const selected = editingUnit.oaCodes.includes(oa.code);
                    return (
                      <button
                        key={oa.id}
                        type="button"
                        onClick={() => toggleOA(oa.code)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          selected
                            ? 'bg-[#111214] text-[#E8EE63]'
                            : 'bg-white border border-[#E8EAF0] text-[#374151]'
                        }`}
                      >
                        {oa.code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111214] mb-1">
                  Propósito / resumen de la unidad
                </label>
                <textarea
                  rows={2}
                  value={editingUnit.objectivesSummary}
                  onChange={(e) => setEditingUnit({ ...editingUnit, objectivesSummary: e.target.value })}
                  placeholder="Describe los focos motrices, transversales y progresión esperada."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E8EAF0] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111214] mb-1">
                  Foco de evaluación e instrumentos
                </label>
                <input
                  type="text"
                  value={editingUnit.assessmentStrategy}
                  onChange={(e) => setEditingUnit({ ...editingUnit, assessmentStrategy: e.target.value })}
                  placeholder="Ej. Rúbrica analítica + autoevaluación formativa"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E8EAF0] text-sm"
                />
              </div>

              {plans.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-[#111214] mb-1.5">
                    Vincular planificaciones de tu biblioteca ({editingUnit.linkedPlanIds.length})
                  </label>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 p-2.5 rounded-xl bg-[#FAFBFD] border border-[#E8EAF0]">
                    {plans.map((lp) => {
                      const checked = editingUnit.linkedPlanIds.includes(lp.id);
                      return (
                        <label
                          key={lp.id}
                          className="flex items-center gap-2 text-xs text-[#111214] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleLinkedPlan(lp.id)}
                          />
                          <span className="font-semibold truncate">{lp.title}</span>
                          <span className="text-[#6B7280] shrink-0">· {lp.level}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-[#F6F7F9] border-t border-[#E8EAF0] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="px-4 py-2 rounded-full text-xs font-bold text-[#6B7280] hover:text-[#111214]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#111214] text-[#E8EE63] text-xs font-bold hover:opacity-90"
              >
                Guardar unidad
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
