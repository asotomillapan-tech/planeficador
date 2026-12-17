import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FolderPlus,
  LayoutGrid,
  List,
  Search,
  Share2,
  Sparkles,
  Timer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  STARTER_LESSON_TEMPLATES,
  buildLessonPlanFromStarterTemplate,
} from '../data/exerciseBank';
import { CURRICULUM_OAS, EDUCATION_LEVELS } from '../data/curriculum';
import {
  CollabRoom,
  Course,
  EducationLevel,
  FriendConnection,
  InstitutionalBranding,
  LessonPlan,
  PlanCollection,
} from '../types';
import { getUnitsForLevel } from '../utils/curriculumLogic';
import { exportPlansToExcel, exportPlanToPDF } from '../utils/exporters';
import {
  LibraryPlanEntry,
  LibrarySourceFilter,
  buildUnifiedLibraryEntries,
} from '../utils/libraryLogic';
import { resolveEffectiveBlockMinutes } from '../utils/localPedagogicalEngine';
import { getCourseTheme } from '../utils/themeTokens';
import { DepartmentCollectionsPanel } from './DepartmentCollectionsPanel';

interface PlansLibraryViewProps {
  plans: LessonPlan[];
  collabRooms?: CollabRoom[];
  collections?: PlanCollection[];
  activeCollectionId?: string | null;
  friends?: FriendConnection[];
  currentUserId?: string;
  courses: Course[];
  institutionalBranding?: InstitutionalBranding;
  onOpenPlan: (planId: string) => void;
  onOpenCollabRoom?: (roomId: string) => void;
  onCopyCollabToPersonal?: (plan: LessonPlan) => void;
  onSelectCollection?: (collectionId: string | null) => void;
  onCreateCollection?: (payload: {
    name: string;
    description: string;
    department: string;
    levelScope: string;
    semester: string;
    color: string;
    planIds: string[];
    roomIds: string[];
    sharedWithIds: string[];
  }) => Promise<void>;
  onUpdateCollection?: (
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
  ) => Promise<void>;
  onDeleteCollection?: (collectionId: string) => Promise<void>;
  onCloneCollection?: (collectionId: string) => Promise<number>;
  onStartNewPlan: () => void;
  onDuplicatePlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  canUseLiveCourtMode?: boolean;
  onLaunchLiveCourtMode?: (plan: LessonPlan) => void;
  onPublishPlanToFeed?: (planId: string) => void;
}

export const PlansLibraryView: React.FC<PlansLibraryViewProps> = ({
  plans,
  collabRooms = [],
  collections = [],
  activeCollectionId = null,
  friends = [],
  currentUserId,
  courses,
  institutionalBranding,
  onOpenPlan,
  onOpenCollabRoom,
  onCopyCollabToPersonal,
  onSelectCollection,
  onCreateCollection,
  onUpdateCollection,
  onDeleteCollection,
  onCloneCollection,
  onStartNewPlan,
  onDuplicatePlan,
  onDeletePlan,
  canUseLiveCourtMode = false,
  onLaunchLiveCourtMode,
  onPublishPlanToFeed,
}) => {
  const [sourceFilter, setSourceFilter] = useState<LibrarySourceFilter>('todas');
  const [query, setQuery] = useState('');
  const [courseId, setCourseId] = useState('todos');
  const [level, setLevel] = useState<EducationLevel | 'todos'>('todos');
  const [unidadFilter, setUnidadFilter] = useState('');
  const [oaCode, setOaCode] = useState('');
  const [dateFilter, setDateFilter] = useState<'todas' | 'con_fecha' | 'sin_fecha'>('todas');
  const [groupBy, setGroupBy] = useState<'none' | 'course' | 'unit'>('none');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'duration' | 'level'>('recent');
  const [viewDensity, setViewDensity] = useState<'detailed' | 'compact'>('detailed');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [localCollectionId, setLocalCollectionId] = useState<string | null>(null);
  const [showStarterTemplates, setShowStarterTemplates] = useState(plans.length < 2);

  const selectedCollectionId = onSelectCollection ? activeCollectionId : localCollectionId;
  const handleSelectCollection = (id: string | null) => {
    if (onSelectCollection) onSelectCollection(id);
    else setLocalCollectionId(id);
  };
  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedCollectionId) || null,
    [collections, selectedCollectionId]
  );

  const visibleCourses = useMemo(
    () => (level === 'todos' ? courses : courses.filter((c) => c.level === level)),
    [courses, level]
  );

  const visibleUnits = useMemo(() => {
    if (level !== 'todos') {
      return getUnitsForLevel(level, CURRICULUM_OAS, []);
    }
    const personalUnits = plans.map((p) => p.unidad.trim()).filter(Boolean);
    const collabUnits = collabRooms.map((r) => (r.plan?.unidad || '').trim()).filter(Boolean);
    return Array.from(new Set([...personalUnits, ...collabUnits]));
  }, [level, plans, collabRooms]);

  const handleLevelFilterChange = (nextLevel: EducationLevel | 'todos') => {
    setLevel(nextLevel);
    setUnidadFilter('');
    if (courseId !== 'todos' && nextLevel !== 'todos') {
      const selected = courses.find((c) => c.id === courseId);
      if (selected && selected.level !== nextLevel) {
        setCourseId('todos');
      }
    }
  };

  const courseNameMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c.name])),
    [courses]
  );
  const courseIdxMap = useMemo(
    () => new Map(courses.map((c, idx) => [c.id, idx])),
    [courses]
  );

  const filteredEntries = useMemo(() => {
    const base = buildUnifiedLibraryEntries({
      plans,
      collabRooms,
      currentUserId,
      filters: {
        source: sourceFilter,
        query,
        courseId,
        level,
        unidad: unidadFilter,
        oaCode,
        dateFilter,
      },
    });
    const baseFiltered = !selectedCollection
      ? base
      : base.filter((entry) => {
          const planIdSet = new Set(selectedCollection.planIds);
          const roomIdSet = new Set(selectedCollection.roomIds);
          return entry.kind === 'collaborative'
            ? Boolean(entry.roomId && roomIdSet.has(entry.roomId))
            : planIdSet.has(entry.plan.id);
        });

    if (sortBy === 'recent') return baseFiltered;
    return [...baseFiltered].sort((a, b) => {
      if (sortBy === 'title') {
        return (a.plan.title || '').localeCompare(b.plan.title || '', 'es');
      }
      if (sortBy === 'duration') {
        return (b.plan.durationMinutes || 0) - (a.plan.durationMinutes || 0);
      }
      return (a.plan.level || '').localeCompare(b.plan.level || '', 'es');
    });
  }, [
    plans,
    collabRooms,
    currentUserId,
    sourceFilter,
    query,
    courseId,
    level,
    unidadFilter,
    oaCode,
    dateFilter,
    selectedCollection,
    sortBy,
  ]);

  const activeFilterCount =
    (query.trim() ? 1 : 0) +
    (level !== 'todos' ? 1 : 0) +
    (unidadFilter ? 1 : 0) +
    (courseId !== 'todos' ? 1 : 0) +
    (oaCode.trim() ? 1 : 0) +
    (dateFilter !== 'todas' ? 1 : 0) +
    (selectedCollection ? 1 : 0);

  const resetAllFilters = () => {
    setQuery('');
    setLevel('todos');
    setUnidadFilter('');
    setCourseId('todos');
    setOaCode('');
    setDateFilter('todas');
    setSourceFilter('todas');
    handleSelectCollection(null);
  };

  const filteredPlansForExport = useMemo(
    () => filteredEntries.map((entry) => entry.plan),
    [filteredEntries]
  );

  const totalLibraryCount = plans.length + collabRooms.length;

  const grouped = useMemo(() => {
    if (groupBy === 'none') {
      return [{ label: 'Todas las planificaciones', items: filteredEntries }];
    }
    const map = new Map<string, LibraryPlanEntry[]>();
    for (const entry of filteredEntries) {
      const plan = entry.plan;
      const key =
        groupBy === 'course'
          ? entry.kind === 'collaborative'
            ? `Salas colaborativas · ${plan.level || 'Equipo'}`
            : courseNameMap.get(plan.courseId) || `${plan.level} (Sin curso)`
          : plan.unidad || 'Sin unidad asignada';
      const arr = map.get(key) ?? [];
      arr.push(entry);
      map.set(key, arr);
    }
    return Array.from(map.entries()).map(([label, items]) => ({ label, items }));
  }, [filteredEntries, groupBy, courseNameMap]);

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex max-w-full w-fit flex-nowrap items-center overflow-x-auto no-scrollbar rounded-2xl bg-[#F4F5F7] p-1">
            {(
              [
                ['todas', `Todas (${totalLibraryCount})`],
                ['personales', `Personales (${plans.length})`],
                ['colaborativas', `Colaborativas (${collabRooms.length})`],
              ] as const
            ).map(([src, label]) => (
              <button
                key={src}
                type="button"
                data-testid={`lib-source-${src}`}
                onClick={() => setSourceFilter(src)}
                className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  sourceFilter === src
                    ? src === 'colaborativas'
                      ? 'bg-[#9884F4] text-white shadow-xs'
                      : 'bg-[#111214] text-white shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111214]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex max-w-full w-fit flex-nowrap items-center overflow-x-auto no-scrollbar rounded-2xl bg-[#F4F5F7] p-1">
            {(
              [
                ['none', 'Lista'],
                ['course', 'Por Curso'],
                ['unit', 'Por Unidad'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setGroupBy(mode)}
                className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
                  groupBy === mode
                    ? 'bg-[#111214] text-white shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111214]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <button
            type="button"
            data-testid="toggle-starter-templates-btn"
            onClick={() => setShowStarterTemplates((v) => !v)}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F1FE] px-3.5 py-2 text-xs font-semibold text-[#503BB0] hover:bg-[#EAE3FD] whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Plantillas rápidas ({STARTER_LESSON_TEMPLATES.length})</span>
            {showStarterTemplates ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            disabled={filteredPlansForExport.length === 0}
            onClick={() =>
              void exportPlansToExcel(filteredPlansForExport, courses, 'biblioteca-planificaciones')
            }
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#F4F5F7] px-3.5 py-2 text-xs font-medium text-[#111214] hover:bg-[#E8EAEE] disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            Exportar Excel ({filteredPlansForExport.length})
          </button>
          <button
            type="button"
            onClick={onStartNewPlan}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#111214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            Nueva Planificación
          </button>
        </div>
      </div>

      {/* Collapsible Starter Lesson Templates */}
      {showStarterTemplates && (
        <section
          aria-label="Plantillas rápidas por deporte y nivel"
          data-testid="starter-templates-strip"
          className="rounded-[26px] border border-[#E5E0FC] bg-[#FAF9FF] p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-semibold text-[#503BB0]">
                PLANTILLAS RÁPIDAS · INCLUIDAS EN TODOS LOS PLANES
              </p>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#111214]">
                Comienza en 1 clic con una clase completa lista para editar
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowStarterTemplates(false)}
              className="text-xs font-semibold text-[#6B7280] hover:text-[#111214]"
            >
              Ocultar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {STARTER_LESSON_TEMPLATES.map((tpl) => (
              <article
                key={tpl.id}
                className="flex flex-col justify-between rounded-2xl border border-[#ECEEF2] bg-white p-4 hover:border-[#9884F4] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#6B7280]">
                    <span className="font-semibold text-[#503BB0]">{tpl.tag}</span>
                    <span className="tabular-nums">{tpl.durationMinutes} min</span>
                  </div>
                  <h4 className="font-display text-sm font-bold text-[#111214] leading-snug">
                    {tpl.title}
                  </h4>
                  <p className="text-xs text-[#525866] line-clamp-2">{tpl.objetivoClase}</p>
                </div>
                <button
                  type="button"
                  data-testid={`clone-starter-${tpl.id}`}
                  onClick={() => {
                    const cloned = buildLessonPlanFromStarterTemplate(tpl);
                    if (onCopyCollabToPersonal) {
                      onCopyCollabToPersonal(cloned);
                    } else {
                      onStartNewPlan();
                    }
                  }}
                  className="mt-3.5 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clonar en mi biblioteca</span>
                </button>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Shared Department Collections */}
      {onCreateCollection && onUpdateCollection && onDeleteCollection && onCloneCollection && (
        <DepartmentCollectionsPanel
          collections={collections}
          activeCollectionId={selectedCollectionId}
          currentUserId={currentUserId}
          plans={plans}
          collabRooms={collabRooms}
          friends={friends}
          onSelectCollection={handleSelectCollection}
          onCreateCollection={onCreateCollection}
          onUpdateCollection={onUpdateCollection}
          onDeleteCollection={onDeleteCollection}
          onCloneCollection={onCloneCollection}
        />
      )}

      {/* Filters Panel */}
      <section className="rounded-[26px] bg-[#F6F7F9] p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="lib-search" className="block text-[11px] font-medium text-[#6B7280]">
              Buscar por título, unidad o contenido
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" aria-hidden="true" />
              <input
                id="lib-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar planificación..."
                className="w-full rounded-2xl bg-white py-2.5 pl-10 pr-3 text-sm text-[#111214] focus:outline-2 focus:outline-[#111214]"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="lib-level" className="block text-[11px] font-medium text-[#6B7280]">
              Nivel
            </label>
            <select
              id="lib-level"
              value={level}
              onChange={(e) => handleLevelFilterChange(e.target.value as EducationLevel | 'todos')}
              className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-xs text-[#111214]"
            >
              <option value="todos">Todos</option>
              {EDUCATION_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="lib-unit" className="block text-[11px] font-medium text-[#6B7280]">
              {level === 'todos' ? 'Unidad' : `Unidades de ${level}`}
            </label>
            <select
              id="lib-unit"
              value={unidadFilter}
              onChange={(e) => setUnidadFilter(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-xs text-[#111214]"
            >
              <option value="">Todas las unidades</option>
              {visibleUnits.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="lib-course" className="block text-[11px] font-medium text-[#6B7280]">
              Curso
            </label>
            <select
              id="lib-course"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-xs text-[#111214]"
            >
              <option value="todos">Todos los cursos</option>
              {visibleCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="lib-oa" className="block text-[11px] font-medium text-[#6B7280]">
              Código OA
            </label>
            <input
              id="lib-oa"
              type="text"
              value={oaCode}
              onChange={(e) => setOaCode(e.target.value)}
              placeholder="Ej. EF05 OA 01"
              className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 font-mono text-xs text-[#111214]"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="lib-date-mode" className="block text-[11px] font-medium text-[#6B7280]">
              Fecha
            </label>
            <select
              id="lib-date-mode"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'todas' | 'con_fecha' | 'sin_fecha')}
              className="mt-1 w-full rounded-2xl bg-white px-3 py-2.5 text-xs text-[#111214]"
            >
              <option value="todas">Todas</option>
              <option value="con_fecha">Con fecha</option>
              <option value="sin_fecha">Sin fecha</option>
            </select>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#ECEEF2] pt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280] tabular-nums">
            <span>
              Mostrando <strong className="text-[#111214]">{filteredEntries.length}</strong> de{' '}
              {totalLibraryCount} ({plans.length} personales · {collabRooms.length} colaborativas)
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 rounded-full bg-white border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-semibold text-[#111214] hover:border-[#111214]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
                <span>Limpiar filtros ({activeFilterCount})</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#525866] border border-[#E5E7EB]">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
              <span className="sr-only">Ordenar planificaciones</span>
              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'recent' | 'title' | 'duration' | 'level')
                }
                aria-label="Ordenar planificaciones"
                className="bg-transparent text-xs font-semibold text-[#111214] focus:outline-none"
              >
                <option value="recent">Más recientes</option>
                <option value="title">Título A–Z</option>
                <option value="duration">Mayor duración</option>
                <option value="level">Por nivel</option>
              </select>
            </label>

            <div
              role="group"
              aria-label="Densidad de vista"
              className="inline-flex items-center rounded-xl bg-white p-0.5 border border-[#E5E7EB]"
            >
              <button
                type="button"
                onClick={() => setViewDensity('detailed')}
                title="Vista detallada"
                aria-label="Vista detallada"
                className={`flex h-7 w-8 items-center justify-center rounded-lg transition-colors ${
                  viewDensity === 'detailed'
                    ? 'bg-[#111214] text-white'
                    : 'text-[#6B7280] hover:text-[#111214]'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setViewDensity('compact')}
                title="Vista compacta"
                aria-label="Vista compacta"
                className={`flex h-7 w-8 items-center justify-center rounded-lg transition-colors ${
                  viewDensity === 'compact'
                    ? 'bg-[#111214] text-white'
                    : 'text-[#6B7280] hover:text-[#111214]'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Plans List */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-[#E5E7EB] bg-[#F6F7F9] p-10 text-center">
          {selectedCollection && selectedCollection.ownerId !== currentUserId ? (
            <>
              <p className="text-sm font-semibold text-[#111214]">
                Carpeta compartida por {selectedCollection.ownerName}
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Contiene {selectedCollection.planIds.length + selectedCollection.roomIds.length}{' '}
                planificaciones listas para importar a tu biblioteca personal.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {onCloneCollection && (
                  <button
                    type="button"
                    onClick={() => void onCloneCollection(selectedCollection.id)}
                    className="rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
                  >
                    Clonar paquete a mi biblioteca
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSelectCollection(null)}
                  className="rounded-full bg-white border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#4B5563]"
                >
                  Ver todas las planificaciones
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-[#111214]">
                No hay planificaciones que coincidan con estos filtros.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="rounded-full bg-white border border-[#E5E7EB] px-4 py-2 text-xs font-semibold text-[#111214] hover:border-[#111214]"
                  >
                    Limpiar filtros
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStartNewPlan}
                  className="rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white"
                >
                  Crear nueva planificación
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6" data-testid="plans-library-list">
          {grouped.map((group) => (
            <section key={group.label} className="space-y-3">
              {groupBy !== 'none' && (
                <h2 className="font-display text-sm font-semibold text-[#111214] px-1">
                  {group.label}{' '}
                  <span className="font-mono text-xs font-normal text-[#8E929B]">
                    ({group.items.length})
                  </span>
                </h2>
              )}

              <div className="space-y-2.5">
                {group.items.map((entry) => {
                  const plan = entry.plan;
                  const isCollab = entry.kind === 'collaborative';
                  const cIdx = plan.courseId ? courseIdxMap.get(plan.courseId) ?? 0 : 2;
                  const theme = getCourseTheme(cIdx);
                  const blockTiming = resolveEffectiveBlockMinutes(plan, plan.context === 'academia');
                  const totalMin = Math.max(1, blockTiming.total);
                  return (
                    <div
                      key={entry.entryKey}
                      data-testid={isCollab ? `library-collab-card-${entry.roomId}` : `library-plan-card-${plan.id}`}
                      className={`flex flex-col gap-3 rounded-[22px] border bg-white sm:flex-row sm:items-center sm:justify-between transition-colors ${
                        viewDensity === 'compact' ? 'p-3' : 'p-4'
                      } ${
                        isCollab
                          ? 'border-[#DDD5FE] hover:border-[#9884F4]'
                          : 'border-[#ECEEF2] hover:border-[#111214]/25'
                      }`}
                    >
                      <div className="flex items-stretch gap-3.5 min-w-0 flex-1">
                        <span
                          className={`w-1 shrink-0 rounded-full ${
                            isCollab ? 'bg-[#9884F4]' : theme.accentBar
                          }`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                            {isCollab && (
                              <span
                                data-testid="library-collab-badge"
                                className="inline-flex items-center gap-1 rounded-lg bg-[#F3F0FF] px-2 py-0.5 text-[10px] font-bold text-[#503BB0]"
                              >
                                <Users className="h-3 w-3" aria-hidden="true" />
                                Colaborativa · {entry.collaboratorsCount ?? 1}{' '}
                                {(entry.collaboratorsCount ?? 1) === 1 ? 'integrante' : 'integrantes'}
                              </span>
                            )}
                            <span
                              className={`rounded-lg px-2 py-0.5 text-[10px] font-semibold ${theme.softBg} ${theme.softText}`}
                            >
                              {courseNameMap.get(plan.courseId) || plan.level}
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-[#111214]">
                              {plan.oaCodes.join(', ') || 'Sin OA'}
                            </span>
                            <span className="font-mono text-[11px] text-[#8E929B] tabular-nums">
                              · {plan.date || (isCollab ? entry.lastActivity || 'Activa' : 'Sin fecha')}
                            </span>
                            <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                              · {blockTiming.total}m
                            </span>
                            {!isCollab && (
                              <span className="text-[11px] font-medium capitalize text-[#6B7280]">
                                · {plan.status}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (isCollab && entry.roomId && onOpenCollabRoom) {
                                onOpenCollabRoom(entry.roomId);
                              } else {
                                onOpenPlan(plan.id);
                              }
                            }}
                            className="mt-1 text-left font-display text-[15px] font-semibold text-[#111214] hover:underline"
                          >
                            {plan.title || entry.roomTitle || 'Planificación sin título'}
                          </button>
                          {viewDensity === 'detailed' && (
                            <>
                              {(plan.unidad || (isCollab && entry.roomTitle && entry.roomTitle !== plan.title)) && (
                                <p className="mt-0.5 text-xs text-[#6B7280] truncate">
                                  {isCollab && entry.roomTitle && entry.roomTitle !== plan.title
                                    ? `Sala: ${entry.roomTitle}${plan.unidad ? ` · ${plan.unidad}` : ''}`
                                    : plan.unidad}
                                </p>
                              )}
                              <div className="mt-2 flex items-center gap-2.5 max-w-md">
                                <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-[#ECEEF2]">
                                  <span
                                    style={{ width: `${(blockTiming.inicio / totalMin) * 100}%` }}
                                    className="bg-[#56B4E9]"
                                  />
                                  <span
                                    style={{ width: `${(blockTiming.desarrollo / totalMin) * 100}%` }}
                                    className="bg-[#111214]"
                                  />
                                  <span
                                    style={{ width: `${(blockTiming.cierre / totalMin) * 100}%` }}
                                    className="bg-[#34C77B]"
                                  />
                                </div>
                                <span className="font-mono text-[10px] text-[#6B7280] tabular-nums shrink-0">
                                  {blockTiming.inicio}′ / {blockTiming.desarrollo}′ / {blockTiming.cierre}′
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {isCollab ? (
                          <>
                            {onLaunchLiveCourtMode && (
                              <button
                                type="button"
                                onClick={() => onLaunchLiveCourtMode(plan)}
                                title="Ejecutar en Modo Clase en Cancha (PRO)"
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#E8EE63] px-3 py-1.5 text-xs font-bold text-[#111214] hover:brightness-95 whitespace-nowrap"
                              >
                                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>En Cancha</span>
                                {!canUseLiveCourtMode && (
                                  <span className="rounded bg-[#111214] px-1 py-0.5 text-[9px] font-bold text-[#E8EE63]">
                                    PRO
                                  </span>
                                )}
                              </button>
                            )}
                            {entry.roomId && onOpenCollabRoom && (
                              <button
                                type="button"
                                data-testid={`library-open-collab-${entry.roomId}`}
                                onClick={() => onOpenCollabRoom(entry.roomId!)}
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#9884F4] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#826CEB] whitespace-nowrap"
                              >
                                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                                Abrir sala
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Exportar ${plan.title} a PDF`}
                              onClick={() =>
                                exportPlanToPDF(plan, courseNameMap.get(plan.courseId), institutionalBranding)
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E8EAEE] hover:text-[#111214]"
                              title="Exportar PDF"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            {onCopyCollabToPersonal && (
                              <button
                                type="button"
                                aria-label={`Guardar copia personal de ${plan.title}`}
                                onClick={() => onCopyCollabToPersonal(plan)}
                                className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#F4F5F7] px-2.5 text-[11px] font-semibold text-[#111214] hover:bg-[#E8EAEE]"
                                title="Guardar copia personal editable"
                              >
                                <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="hidden sm:inline">Copiar</span>
                              </button>
                            )}
                          </>
                        ) : (
                          <>
                            {onLaunchLiveCourtMode && (
                              <button
                                type="button"
                                onClick={() => onLaunchLiveCourtMode(plan)}
                                title="Ejecutar en Modo Clase en Cancha (PRO)"
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#E8EE63] px-3 py-1.5 text-xs font-bold text-[#111214] hover:brightness-95 whitespace-nowrap"
                              >
                                <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>En Cancha</span>
                                {!canUseLiveCourtMode && (
                                  <span className="rounded bg-[#111214] px-1 py-0.5 text-[9px] font-bold text-[#E8EE63]">
                                    PRO
                                  </span>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenPlan(plan.id)}
                              className="min-h-[36px] rounded-full bg-[#111214] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#26282E] whitespace-nowrap"
                            >
                              Editar
                            </button>
                            {onPublishPlanToFeed && (
                              <button
                                type="button"
                                aria-label={`Publicar ${plan.title} en el Feed`}
                                onClick={() => onPublishPlanToFeed(plan.id)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E8EAEE] hover:text-[#111214]"
                                title="Compartir en el Feed comunitario"
                              >
                                <Share2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Exportar ${plan.title} a PDF`}
                              onClick={() =>
                                exportPlanToPDF(plan, courseNameMap.get(plan.courseId), institutionalBranding)
                              }
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E8EAEE] hover:text-[#111214]"
                              title="Exportar PDF"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Duplicar ${plan.title}`}
                              onClick={() => onDuplicatePlan(plan.id)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E8EAEE] hover:text-[#111214]"
                              title="Duplicar"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            {confirmDeleteId === plan.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeletePlan(plan.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="min-h-[36px] rounded-full bg-[#F26666] px-3 py-1.5 text-xs font-semibold text-white"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="min-h-[36px] rounded-full px-2.5 py-1.5 text-xs text-[#6B7280]"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Eliminar ${plan.title}`}
                                onClick={() => setConfirmDeleteId(plan.id)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#6B7280] hover:bg-[#FCEEEC] hover:text-[#B84A47]"
                                title="Eliminar"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
