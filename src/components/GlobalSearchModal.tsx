import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Compass,
  FilePlus2,
  FileText,
  FolderKanban,
  FolderOpen,
  GraduationCap,
  Search,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { CURRICULUM_OAS } from '../data/curriculum';
import {
  AppTab,
  CollabRoom,
  Course,
  FriendConnection,
  LessonPlan,
  PlanCollection,
} from '../types';
import {
  GlobalSearchCategory,
  GlobalSearchResult,
  runGlobalSearch,
} from '../utils/globalSearchLogic';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  plans: LessonPlan[];
  collabRooms: CollabRoom[];
  collections: PlanCollection[];
  courses: Course[];
  friends: FriendConnection[];
  onSelectPlan: (planId: string) => void;
  onSelectCollabRoom: (roomId: string) => void;
  onSelectCollection: (collectionId: string) => void;
  onSelectCourse: (courseId: string) => void;
  onSelectFriend: (friendId: string) => void;
  onSelectOA: (oaCode: string) => void;
  onNavigateTab?: (tab: AppTab) => void;
  onStartNewPlan?: () => void;
}

type CategoryFilter = 'all' | 'action' | GlobalSearchCategory;

interface CommandItem {
  id: string;
  category: 'action' | GlobalSearchCategory;
  title: string;
  subtitle: string;
  meta: string;
  entityId: string;
  action?: () => void;
}

const CATEGORY_META: Record<
  'action' | GlobalSearchCategory,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  action: { label: 'Acciones rápidas', icon: Sparkles },
  plan: { label: 'Planificaciones', icon: FileText },
  collab: { label: 'Salas colaborativas', icon: Users },
  collection: { label: 'Carpetas de departamento', icon: FolderKanban },
  course: { label: 'Cursos y planteles', icon: GraduationCap },
  person: { label: 'Colegas y amigos', icon: User },
  oa: { label: 'Bases Curriculares (OA)', icon: BookOpen },
};

const FILTER_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'Todo' },
  { id: 'action', label: 'Acciones' },
  { id: 'plan', label: 'Planes' },
  { id: 'course', label: 'Cursos' },
  { id: 'oa', label: 'OA' },
  { id: 'collab', label: 'Salas' },
];

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  plans,
  collabRooms,
  collections,
  courses,
  friends,
  onSelectPlan,
  onSelectCollabRoom,
  onSelectCollection,
  onSelectCourse,
  onSelectFriend,
  onSelectOA,
  onNavigateTab,
  onStartNewPlan,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCategoryFilter('all');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const quickActions = useMemo<CommandItem[]>(() => {
    const actions: CommandItem[] = [];
    if (onStartNewPlan) {
      actions.push({
        id: 'action:new-plan',
        category: 'action',
        title: 'Crear nueva planificación',
        subtitle: 'Abrir el planificador listo para redactar una nueva clase o sesión',
        meta: 'Planificador',
        entityId: 'new-plan',
        action: onStartNewPlan,
      });
    }
    if (onNavigateTab) {
      actions.push(
        {
          id: 'action:feed',
          category: 'action',
          title: 'Explorar Feed comunitario',
          subtitle: 'Publicaciones, planificaciones compartidas, tópicos y perfiles',
          meta: 'Feed',
          entityId: 'feed',
          action: () => onNavigateTab('feed'),
        },
        {
          id: 'action:plans',
          category: 'action',
          title: 'Ir a Biblioteca de planificaciones',
          subtitle: 'Filtrar, ordenar, exportar o clonar plantillas rápidas',
          meta: 'Biblioteca',
          entityId: 'plans',
          action: () => onNavigateTab('plans'),
        },
        {
          id: 'action:curriculum',
          category: 'action',
          title: 'Abrir Buscador Curricular (OA)',
          subtitle: 'Objetivos de Aprendizaje MINEDUC de Sala Cuna a IV° Medio',
          meta: 'Currículum',
          entityId: 'curriculum',
          action: () => onNavigateTab('curriculum'),
        },
        {
          id: 'action:calendar',
          category: 'action',
          title: 'Abrir Calendario y Agenda',
          subtitle: 'Clases programadas, evaluaciones y horarios semanales',
          meta: 'Agenda',
          entityId: 'calendar',
          action: () => onNavigateTab('calendar'),
        },
        {
          id: 'action:courses',
          category: 'action',
          title: 'Gestionar Cursos y Evaluaciones',
          subtitle: 'Nómina, notas 1,0–7,0, pruebas físicas y portales de progreso',
          meta: 'Cursos',
          entityId: 'courses',
          action: () => onNavigateTab('courses'),
        }
      );
    }
    return actions;
  }, [onNavigateTab, onStartNewPlan]);

  const searchResults = useMemo<GlobalSearchResult[]>(
    () =>
      runGlobalSearch({
        query,
        plans,
        collabRooms,
        collections,
        courses,
        oas: CURRICULUM_OAS,
        friends,
      }),
    [query, plans, collabRooms, collections, courses, friends]
  );

  const combinedItems = useMemo<CommandItem[]>(() => {
    const normQuery = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

    const matchedActions = quickActions.filter((act) => {
      if (!normQuery) return true;
      const haystack = `${act.title} ${act.subtitle} ${act.meta}`
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
      return haystack.includes(normQuery);
    });

    const mappedEntities: CommandItem[] = searchResults.map((res) => ({
      id: res.id,
      category: res.category,
      title: res.title,
      subtitle: res.subtitle,
      meta: res.meta,
      entityId: res.entityId,
    }));

    const items = normQuery
      ? [...mappedEntities, ...matchedActions.slice(0, 3)]
      : [...matchedActions.slice(0, 4), ...mappedEntities];

    if (categoryFilter === 'all') return items;
    return items.filter((item) => item.category === categoryFilter);
  }, [quickActions, searchResults, query, categoryFilter]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, categoryFilter]);

  const handleChoose = (item: CommandItem) => {
    onClose();
    if (item.category === 'action' && item.action) {
      item.action();
      return;
    }
    if (item.category === 'plan') {
      onSelectPlan(item.entityId);
    } else if (item.category === 'collab') {
      onSelectCollabRoom(item.entityId);
    } else if (item.category === 'collection') {
      onSelectCollection(item.entityId);
    } else if (item.category === 'course') {
      onSelectCourse(item.entityId);
    } else if (item.category === 'person') {
      onSelectFriend(item.entityId);
    } else if (item.category === 'oa') {
      onSelectOA(item.entityId);
    }
  };

  if (!open) return null;

  // Group results by category while keeping flat index for keyboard navigation
  const grouped: Array<{
    category: 'action' | GlobalSearchCategory;
    items: Array<{ item: CommandItem; flatIndex: number }>;
  }> = [];
  const catMap = new Map<
    'action' | GlobalSearchCategory,
    Array<{ item: CommandItem; flatIndex: number }>
  >();
  combinedItems.forEach((item, flatIndex) => {
    const bucket = catMap.get(item.category) ?? [];
    bucket.push({ item, flatIndex });
    catMap.set(item.category, bucket);
  });
  for (const [category, items] of catMap.entries()) {
    grouped.push({ category, items });
  }

  const getActionIcon = (entityId: string) => {
    if (entityId === 'new-plan') return FilePlus2;
    if (entityId === 'feed') return Compass;
    if (entityId === 'plans') return FolderOpen;
    if (entityId === 'curriculum') return BookOpen;
    if (entityId === 'calendar') return Calendar;
    if (entityId === 'courses') return GraduationCap;
    return Sparkles;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Búsqueda global rápida"
      data-testid="global-search-modal"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111214]/45 backdrop-blur-[2px] px-3 sm:px-4 pt-10 sm:pt-20"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-[26px] border border-[#E5E7EB] bg-white shadow-[0_24px_64px_rgba(17,18,20,0.22)]">
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-[#ECEEF2] px-4 py-3.5">
          <Search className="h-4.5 w-4.5 shrink-0 text-[#6B7280]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown' && combinedItems.length > 0) {
                e.preventDefault();
                setActiveIndex((idx) => (idx + 1) % combinedItems.length);
              } else if (e.key === 'ArrowUp' && combinedItems.length > 0) {
                e.preventDefault();
                setActiveIndex((idx) => (idx - 1 + combinedItems.length) % combinedItems.length);
              } else if (e.key === 'Enter' && combinedItems[activeIndex]) {
                e.preventDefault();
                handleChoose(combinedItems[activeIndex]);
              }
            }}
            placeholder="Ir a una sección o buscar planificaciones, cursos, colegas u OA..."
            data-testid="global-search-input"
            className="flex-1 bg-transparent text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Limpiar búsqueda"
              className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
            >
              Limpiar
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar búsqueda rápida"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-[#F1F2F5] bg-[#FAFBFD] px-4 py-2">
          {FILTER_TABS.map((tab) => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[30px] shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#111214] text-white'
                    : 'bg-white text-[#525866] border border-[#E5E7EB] hover:border-[#111214]/30 hover:text-[#111214]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Results */}
        <div className="max-h-[58vh] overflow-y-auto subtle-scrollbar px-3 py-3">
          {combinedItems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#111214]">
                Sin coincidencias para &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Prueba con un código OA (ej. EF05 OA 01), un curso, un colega o cambia el filtro superior.
              </p>
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="mt-3 rounded-full bg-[#111214] px-4 py-1.5 text-xs font-semibold text-white"
                >
                  Buscar en todas las categorías
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {grouped.map(({ category, items }) => {
                const meta = CATEGORY_META[category];
                const Icon = meta.icon;
                return (
                  <div key={category}>
                    <div className="flex items-center gap-1.5 px-2.5 pb-1.5 text-[11px] font-semibold text-[#6B7280]">
                      <Icon className="h-3.5 w-3.5 text-[#8E929B]" aria-hidden="true" />
                      <span>{meta.label}</span>
                    </div>
                    <div className="space-y-0.5">
                      {items.map(({ item, flatIndex }) => {
                        const isActive = flatIndex === activeIndex;
                        const ItemIcon =
                          item.category === 'action' ? getActionIcon(item.entityId) : null;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(flatIndex)}
                            onClick={() => handleChoose(item)}
                            className={`flex min-h-[46px] w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-left transition-colors ${
                              isActive
                                ? 'bg-[#111214] text-white'
                                : 'hover:bg-[#F6F7F9] text-[#111214]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              {ItemIcon && (
                                <span
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                                    isActive
                                      ? 'bg-white/15 text-[#E8EE63]'
                                      : 'bg-[#F4F5F7] text-[#111214]'
                                  }`}
                                >
                                  <ItemIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold">{item.title}</p>
                                <p
                                  className={`mt-0.5 truncate text-[11px] ${
                                    isActive ? 'text-white/75' : 'text-[#6B7280]'
                                  }`}
                                >
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {item.meta && (
                                <span
                                  className={`hidden sm:inline font-mono text-[10px] ${
                                    isActive ? 'text-[#E8EE63]' : 'text-[#8E929B]'
                                  }`}
                                >
                                  {item.meta}
                                </span>
                              )}
                              <ArrowRight
                                className={`h-3.5 w-3.5 ${
                                  isActive ? 'text-[#E8EE63]' : 'text-[#9CA3AF]'
                                }`}
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer keyboard hints */}
        <div className="flex items-center justify-between border-t border-[#ECEEF2] bg-[#F9FAFB] px-4 py-2 text-[11px] text-[#6B7280]">
          <span>↑↓ navegar · Enter abrir · Esc cerrar</span>
          <span className="font-mono tabular-nums">{combinedItems.length} resultados</span>
        </div>
      </div>
    </div>
  );
};
