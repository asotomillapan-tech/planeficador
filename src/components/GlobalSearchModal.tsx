import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  FolderKanban,
  GraduationCap,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { CURRICULUM_OAS } from '../data/curriculum';
import {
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
}

const CATEGORY_META: Record<
  GlobalSearchCategory,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  plan: { label: 'Planificaciones', icon: FileText },
  collab: { label: 'Salas colaborativas', icon: Users },
  collection: { label: 'Carpetas de departamento', icon: FolderKanban },
  course: { label: 'Cursos', icon: GraduationCap },
  person: { label: 'Colegas y amigos', icon: User },
  oa: { label: 'Bases Curriculares (OA)', icon: BookOpen },
};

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
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(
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

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleChoose = (item: GlobalSearchResult) => {
    onClose();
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
  const grouped: Array<{ category: GlobalSearchCategory; items: Array<{ item: GlobalSearchResult; flatIndex: number }> }> = [];
  const catMap = new Map<GlobalSearchCategory, Array<{ item: GlobalSearchResult; flatIndex: number }>>();
  results.forEach((item, flatIndex) => {
    const bucket = catMap.get(item.category) ?? [];
    bucket.push({ item, flatIndex });
    catMap.set(item.category, bucket);
  });
  for (const [category, items] of catMap.entries()) {
    grouped.push({ category, items });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Búsqueda global rápida"
      data-testid="global-search-modal"
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#111214]/40 backdrop-blur-[2px] px-4 pt-14 sm:pt-20"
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
              } else if (e.key === 'ArrowDown' && results.length > 0) {
                e.preventDefault();
                setActiveIndex((idx) => (idx + 1) % results.length);
              } else if (e.key === 'ArrowUp' && results.length > 0) {
                e.preventDefault();
                setActiveIndex((idx) => (idx - 1 + results.length) % results.length);
              } else if (e.key === 'Enter' && results[activeIndex]) {
                e.preventDefault();
                handleChoose(results[activeIndex]);
              }
            }}
            placeholder="Buscar planificaciones, salas, carpetas, cursos, colegas u OA..."
            data-testid="global-search-input"
            className="flex-1 bg-transparent text-sm text-[#111214] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar búsqueda rápida"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto px-3 py-3">
          {results.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-[#111214]">
                Sin coincidencias para &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-[#6B7280]">
                Prueba con un código OA (ej. EF05 OA 01), un nivel, un curso o el nombre de un colega.
              </p>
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
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(flatIndex)}
                            onClick={() => handleChoose(item)}
                            className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors ${
                              isActive ? 'bg-[#111214] text-white' : 'hover:bg-[#F6F7F9] text-[#111214]'
                            }`}
                          >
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
                                className={`h-3.5 w-3.5 ${isActive ? 'text-[#E8EE63]' : 'text-[#9CA3AF]'}`}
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
          <span className="font-mono tabular-nums">{results.length} resultados</span>
        </div>
      </div>
    </div>
  );
};
