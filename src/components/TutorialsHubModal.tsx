import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Compass,
  Crown,
  Dumbbell,
  FilePenLine,
  FolderOpen,
  LayoutGrid,
  MessageSquare,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import type { AppTab, UserRoleMode } from '../types';
import { getFeatureGuideContent } from '../utils/featureGuides';

interface TutorialsHubModalProps {
  isOpen: boolean;
  roleMode: UserRoleMode;
  isAdmin: boolean;
  onSelectFeatureTutorial: (tab: AppTab) => void;
  onOpenGeneralWalkthrough: () => void;
  onResetFirstVisitGuides: () => void;
  onClose: () => void;
}

const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const FEATURE_ORDER: AppTab[] = [
  'home',
  'feed',
  'planner',
  'plans',
  'annual',
  'curriculum',
  'collaborate',
  'calendar',
  'courses',
  'profile',
  'pricing',
];

function getTutorialIcon(
  tab: AppTab,
  roleMode: UserRoleMode
): React.ComponentType<{ className?: string }> {
  switch (tab) {
    case 'home':
      return LayoutGrid;
    case 'feed':
      return Sparkles;
    case 'planner':
      return FilePenLine;
    case 'plans':
      return FolderOpen;
    case 'annual':
      return CalendarRange;
    case 'curriculum':
      return BookOpen;
    case 'collaborate':
      return MessageSquare;
    case 'calendar':
      return Calendar;
    case 'courses':
      return roleMode === 'entrenador' ? Dumbbell : Users;
    case 'profile':
      return User;
    case 'pricing':
      return Crown;
    case 'admin':
      return ShieldCheck;
  }
}

export const TutorialsHubModal: React.FC<TutorialsHubModalProps> = ({
  isOpen,
  roleMode,
  isAdmin,
  onSelectFeatureTutorial,
  onOpenGeneralWalkthrough,
  onResetFirstVisitGuides,
  onClose,
}) => {
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setResetDone(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const tabsToShow: AppTab[] = isAdmin ? [...FEATURE_ORDER, 'admin'] : FEATURE_ORDER;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111214]/55 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tutorials-hub-title"
          data-testid="tutorials-hub-modal"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: MODAL_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-[28px] bg-white shadow-[0_28px_80px_rgba(17,18,20,0.28)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#F1F2F5] px-6 py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#111214] text-[#E8EE63]">
                  <Compass className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="tutorials-hub-title"
                    className="font-display text-lg sm:text-xl font-bold text-[#111214]"
                  >
                    Tutoriales de uso
                  </h2>
                  <p className="text-xs text-[#6B7280]">
                    Elige cualquier función para ver su explicación paso a paso cuando quieras.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar tutoriales de uso"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214] transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Catalog */}
            <div className="overflow-y-auto px-6 py-4 space-y-4">
              {/* General Walkthrough Card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#111214] p-4 text-white">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-[#E8EE63]">
                    Recorrido inicial completo
                  </p>
                  <p className="mt-0.5 text-xs text-white/75">
                    Repasa en 4 pasos los modos de trabajo, colores y funciones principales.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenGeneralWalkthrough}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#E8EE63] px-4 py-1.5 text-xs font-bold text-[#111214] hover:bg-[#DFE64E] transition-colors whitespace-nowrap"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  Ver recorrido
                </button>
              </div>

              {/* Per-Feature Tutorials Grid */}
              <div>
                <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wide text-[#8E929B]">
                  Explicaciones por funcionalidad
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {tabsToShow.map((tab) => {
                    const guide = getFeatureGuideContent(tab, roleMode);
                    const Icon = getTutorialIcon(tab, roleMode);
                    return (
                      <button
                        key={tab}
                        type="button"
                        data-testid={`tutorial-item-${tab}`}
                        onClick={() => onSelectFeatureTutorial(tab)}
                        className="group flex items-start gap-3 rounded-2xl border border-[#ECEEF2] bg-white p-3.5 text-left hover:border-[#111214] hover:bg-[#FAFBFD] transition-all"
                      >
                        <span
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${guide.accentBg} ${guide.accentText}`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <p className="font-display text-xs font-bold text-[#111214] truncate">
                              {guide.title}
                            </p>
                            <Play
                              className="h-3 w-3 shrink-0 text-[#8E929B] group-hover:text-[#111214] transition-colors"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-0.5 text-[11px] leading-snug text-[#6B7280] line-clamp-2">
                            {guide.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer with Reset Option */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F2F5] bg-[#FAFAFB] px-6 py-3.5">
              <button
                type="button"
                onClick={() => {
                  onResetFirstVisitGuides();
                  setResetDone(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#525866] hover:bg-black/5 hover:text-[#111214] transition-colors"
              >
                {resetDone ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700 font-semibold">
                      Avisos de primera visita reactivados
                    </span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reactivar avisos de primera visita</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[38px] items-center rounded-full bg-[#111214] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors"
              >
                Cerrar
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
