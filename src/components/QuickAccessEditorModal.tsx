import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar as CalendarIcon,
  CalendarRange,
  Check,
  Dumbbell,
  FilePenLine,
  FilePlus2,
  FolderOpen,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import type { SubscriptionTier, UserRoleMode } from '../types';
import {
  QUICK_ACCESS_CATALOG,
  QUICK_ACCESS_MAX_ITEMS,
  QUICK_ACCESS_MIN_ITEMS,
  QUICK_ACCESS_TONES,
  QuickAccessId,
  QuickAccessItemPref,
  QuickAccessTone,
  getDefaultQuickAccessPrefs,
  getQuickAccessEntry,
  isQuickAccessItemLocked,
  moveQuickAccessItem,
  toggleQuickAccessItem,
  updateQuickAccessTone,
} from '../utils/quickAccessLogic';

interface QuickAccessEditorModalProps {
  isOpen: boolean;
  items: QuickAccessItemPref[];
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  isAdmin?: boolean;
  onClose: () => void;
  onSave: (nextItems: QuickAccessItemPref[]) => void;
}

export function renderQuickAccessIcon(
  id: QuickAccessId,
  roleMode: UserRoleMode,
  className = 'h-4 w-4'
): React.ReactNode {
  switch (id) {
    case 'new_plan':
      return <FilePlus2 className={className} aria-hidden="true" />;
    case 'live_court':
      return <Timer className={className} aria-hidden="true" />;
    case 'planner':
      return <FilePenLine className={className} aria-hidden="true" />;
    case 'courses':
      return roleMode === 'entrenador' ? (
        <Dumbbell className={className} aria-hidden="true" />
      ) : (
        <Users className={className} aria-hidden="true" />
      );
    case 'plans':
      return <FolderOpen className={className} aria-hidden="true" />;
    case 'calendar':
      return <CalendarIcon className={className} aria-hidden="true" />;
    case 'collaborate':
      return <MessageSquare className={className} aria-hidden="true" />;
    case 'curriculum':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'annual':
      return <CalendarRange className={className} aria-hidden="true" />;
    case 'feed':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'profile':
      return <User className={className} aria-hidden="true" />;
  }
}

const TONE_KEYS: QuickAccessTone[] = ['lime', 'lavender', 'sky', 'mint', 'coral', 'ink'];

export const QuickAccessEditorModal: React.FC<QuickAccessEditorModalProps> = ({
  isOpen,
  items,
  roleMode,
  subscriptionTier,
  isAdmin = false,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<QuickAccessItemPref[]>(items);
  const [expandedColorId, setExpandedColorId] = useState<QuickAccessId | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(items);
      setExpandedColorId(null);
    }
  }, [isOpen, items]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const activeIds = new Set(draft.map((i) => i.id));
  const availableToAdd = QUICK_ACCESS_CATALOG.filter((entry) => !activeIds.has(entry.id));
  const isCoach = roleMode === 'entrenador';

  const handleReset = () => {
    setDraft(getDefaultQuickAccessPrefs(subscriptionTier, roleMode));
    setExpandedColorId(null);
  };

  const handleConfirm = () => {
    onSave(draft);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-access-editor-title"
          data-testid="quick-access-editor-modal"
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          {/* Bottom Sheet (Mobile) / Modal (Desktop) */}
          <motion.div
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-white shadow-[0_24px_60px_rgba(17,18,20,0.22)]"
          >
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
              <span className="h-1.5 w-10 rounded-full bg-[#D7DBE2]" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#F1F2F5] px-5 py-3.5 sm:py-4">
              <div className="min-w-0">
                <h2
                  id="quick-access-editor-title"
                  className="font-display text-base sm:text-lg font-bold text-[#111214]"
                >
                  Editar accesos rápidos
                </h2>
                <p className="text-xs text-[#6B7280] tabular-nums">
                  {draft.length} de {QUICK_ACCESS_MAX_ITEMS} activos · ordena, agrega o cambia el color
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar editor de accesos rápidos"
                onClick={onClose}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F5F7] text-[#4B5563] hover:bg-[#E7E9EE] hover:text-[#111214]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Active Shortcuts (Reorder & Color) */}
              <section aria-label="Accesos activos" className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#4B5563]">
                    Tus accesos actuales
                  </h3>
                  <button
                    type="button"
                    data-testid="quick-access-reset-btn"
                    onClick={handleReset}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#111214]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Restablecer
                  </button>
                </div>

                <div className="space-y-2">
                  {draft.map((pref, idx) => {
                    const entry = getQuickAccessEntry(pref.id);
                    if (!entry) return null;
                    const toneStyle = QUICK_ACCESS_TONES[pref.tone] ?? QUICK_ACCESS_TONES.lime;
                    const locked = isQuickAccessItemLocked(entry, subscriptionTier, isAdmin);
                    const label = isCoach && entry.coachLabel ? entry.coachLabel : entry.label;
                    const subtitle =
                      isCoach && entry.coachSubtitle ? entry.coachSubtitle : entry.subtitle;
                    const colorOpen = expandedColorId === pref.id;

                    return (
                      <div
                        key={pref.id}
                        data-testid={`quick-access-active-${pref.id}`}
                        className="rounded-2xl border border-[#ECEEF2] bg-[#FAFBFD] p-2.5 space-y-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            aria-label={`Cambiar color de ${label}`}
                            title="Cambiar color"
                            onClick={() =>
                              setExpandedColorId(colorOpen ? null : pref.id)
                            }
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform active:scale-95 ${toneStyle.bg} ${toneStyle.text}`}
                          >
                            {renderQuickAccessIcon(pref.id, roleMode, 'h-4 w-4')}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="font-display text-sm font-semibold text-[#111214] truncate">
                                {label}
                              </p>
                              {locked && (
                                <Lock
                                  className="h-3 w-3 shrink-0 text-[#8E929B]"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <p className="text-[11px] text-[#6B7280] truncate">{subtitle}</p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Subir ${label}`}
                              disabled={idx === 0}
                              onClick={() =>
                                setDraft((prev) => moveQuickAccessItem(prev, pref.id, 'up'))
                              }
                              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#E5E7EB] text-[#111214] hover:bg-[#F4F5F7] disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Bajar ${label}`}
                              disabled={idx === draft.length - 1}
                              onClick={() =>
                                setDraft((prev) => moveQuickAccessItem(prev, pref.id, 'down'))
                              }
                              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#E5E7EB] text-[#111214] hover:bg-[#F4F5F7] disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Quitar ${label}`}
                              disabled={draft.length <= QUICK_ACCESS_MIN_ITEMS}
                              onClick={() =>
                                setDraft((prev) => toggleQuickAccessItem(prev, pref.id))
                              }
                              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#E5E7EB] text-[#6B7280] hover:border-[#F5D2D0] hover:bg-[#FCEEEC] hover:text-[#B84A47] disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {/* Inline Color Picker */}
                        {colorOpen && (
                          <div className="flex flex-wrap items-center gap-2 border-t border-[#ECEEF2] pt-2 px-1">
                            <span className="text-[11px] font-medium text-[#6B7280] mr-1">
                              Color:
                            </span>
                            {TONE_KEYS.map((toneKey) => {
                              const swatch = QUICK_ACCESS_TONES[toneKey];
                              const selected = pref.tone === toneKey;
                              return (
                                <button
                                  key={toneKey}
                                  type="button"
                                  aria-label={`Color ${swatch.label}`}
                                  onClick={() =>
                                    setDraft((prev) =>
                                      updateQuickAccessTone(prev, pref.id, toneKey)
                                    )
                                  }
                                  style={{ backgroundColor: swatch.swatch }}
                                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition-transform ${
                                    selected
                                      ? 'scale-110 border-[#111214] ring-2 ring-[#111214]/20'
                                      : 'border-black/10 hover:scale-105'
                                  }`}
                                >
                                  {selected && (
                                    <Check
                                      className={`h-3.5 w-3.5 ${
                                        toneKey === 'ink' || toneKey === 'coral' || toneKey === 'lavender'
                                          ? 'text-white'
                                          : 'text-[#111214]'
                                      }`}
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Available Shortcuts to Add */}
              {availableToAdd.length > 0 && (
                <section aria-label="Accesos disponibles para agregar" className="space-y-2.5">
                  <h3 className="text-xs font-bold text-[#4B5563]">
                    Agregar más accesos
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {availableToAdd.map((entry) => {
                      const locked = isQuickAccessItemLocked(entry, subscriptionTier, isAdmin);
                      const atLimit = draft.length >= QUICK_ACCESS_MAX_ITEMS;
                      const label = isCoach && entry.coachLabel ? entry.coachLabel : entry.label;
                      const subtitle =
                        isCoach && entry.coachSubtitle ? entry.coachSubtitle : entry.subtitle;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          data-testid={`quick-access-add-${entry.id}`}
                          disabled={atLimit}
                          onClick={() =>
                            setDraft((prev) => toggleQuickAccessItem(prev, entry.id))
                          }
                          className="flex min-h-[56px] items-center gap-3 rounded-2xl border border-dashed border-[#D7DBE2] bg-white p-3 text-left hover:border-[#111214] hover:bg-[#FAFBFD] disabled:opacity-40 transition-colors"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F4F5F7] text-[#111214]">
                            {renderQuickAccessIcon(entry.id, roleMode, 'h-4 w-4')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 text-xs font-bold text-[#111214] truncate">
                              <span className="truncate">{label}</span>
                              {locked && (
                                <Lock
                                  className="h-3 w-3 shrink-0 text-[#8E929B]"
                                  aria-hidden="true"
                                />
                              )}
                            </p>
                            <p className="text-[11px] text-[#6B7280] truncate">{subtitle}</p>
                          </div>
                          <Plus className="h-4 w-4 shrink-0 text-[#111214]" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* Pinned Bottom Action Bar */}
            <div className="flex items-center justify-between gap-3 border-t border-[#F1F2F5] bg-white px-5 py-3.5 pb-safe">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full px-5 text-xs font-semibold text-[#525866] hover:bg-[#F4F5F7]"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="quick-access-save-btn"
                onClick={handleConfirm}
                className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-full bg-[#111214] px-6 text-xs font-bold text-white hover:bg-[#26282E] active:scale-[0.98] transition-transform"
              >
                <Check className="h-4 w-4 text-[#E8EE63]" aria-hidden="true" />
                Guardar accesos
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
