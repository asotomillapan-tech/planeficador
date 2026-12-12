import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarRange,
  Crown,
  Dumbbell,
  FilePenLine,
  FolderOpen,
  LayoutGrid,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import type { AppTab, UserRoleMode } from '../types';
import { getFeatureGuideContent } from '../utils/featureGuides';

interface FeatureGuideModalProps {
  isOpen: boolean;
  tab: AppTab;
  roleMode: UserRoleMode;
  isFirstVisit: boolean;
  onBackToHub?: () => void;
  onClose: () => void;
}

const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function getTabIcon(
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

export const FeatureGuideModal: React.FC<FeatureGuideModalProps> = ({
  isOpen,
  tab,
  roleMode,
  isFirstVisit,
  onBackToHub,
  onClose,
}) => {
  const guide = getFeatureGuideContent(tab, roleMode);
  const Icon = getTabIcon(tab, roleMode);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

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
          aria-labelledby="feature-guide-title"
          data-testid={`feature-guide-modal-${tab}`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: MODAL_EASE }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-[28px] bg-white shadow-[0_28px_80px_rgba(17,18,20,0.28)]"
          >
            {/* Color-matched Hero Header */}
            <div className={`relative px-6 pt-6 pb-5 ${guide.accentBg} ${guide.accentText}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-2xl ${guide.badgeBg} ${guide.badgeText}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide uppercase ${guide.badgeBg} ${guide.badgeText}`}
                  >
                    {isFirstVisit ? 'Primera visita · Guía rápida' : 'Cómo funciona'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar explicación de la sección"
                  onClick={onClose}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/10 hover:bg-black/20 transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <h2
                id="feature-guide-title"
                className="mt-4 font-display text-xl sm:text-2xl font-bold tracking-tight"
              >
                {guide.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed opacity-85">
                {guide.subtitle}
              </p>
            </div>

            {/* Concise 3-Step Overview */}
            <div className="px-6 py-5 space-y-3.5">
              <ol className="space-y-3">
                {guide.steps.map((step, index) => (
                  <li key={step.title} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F4F5F7] font-mono text-[11px] font-bold text-[#111214] tabular-nums">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-semibold text-[#111214]">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#525866]">
                        {step.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              {/* Compact Tip Callout */}
              <div className="flex items-start gap-2.5 rounded-2xl bg-[#F6F7F9] px-3.5 py-3 text-xs text-[#4B5563]">
                <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#7A63E6]" aria-hidden="true" />
                <p className="leading-relaxed">{guide.tip}</p>
              </div>
            </div>

            {/* Action Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-[#F1F2F5] bg-[#FAFAFB] px-6 py-4">
              {onBackToHub ? (
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#525866] hover:bg-black/5 hover:text-[#111214] transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tutoriales</span>
                </button>
              ) : (
                <p className="text-[11px] text-[#6B7280]">
                  {isFirstVisit
                    ? 'Solo aparece la primera vez.'
                    : 'Disponible en Tutoriales de uso o ?'}
                </p>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E] transition-colors whitespace-nowrap"
              >
                <span>{guide.ctaLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
