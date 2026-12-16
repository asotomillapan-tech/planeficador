import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  CalendarRange,
  Compass,
  Crown,
  FolderOpen,
  HelpCircle,
  Lock,
  MessageSquare,
  MessageSquarePlus,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import type { AppTab, SubscriptionTier, UserRoleMode } from '../types';
import { canAccessTab, getPlanCapabilities, getTierBadgeLabel } from '../utils/subscriptionLogic';
import { PWAInstallButton } from './PWAInstallButton';

interface MobileMoreSheetProps {
  isOpen: boolean;
  activeTab: AppTab;
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  isAdmin: boolean;
  plansCount: number;
  annualUnitsCount: number;
  pendingFriendRequestsCount: number;
  onClose: () => void;
  onNavigate: (tab: AppTab) => void;
  onSetRoleMode: (mode: UserRoleMode) => void;
  onOpenQuickAccessEditor: () => void;
  onOpenSectionGuide: () => void;
  onOpenFeedback: () => void;
  onOpenTutorials: () => void;
}

export const MobileMoreSheet: React.FC<MobileMoreSheetProps> = ({
  isOpen,
  activeTab,
  roleMode,
  subscriptionTier,
  isAdmin,
  plansCount,
  annualUnitsCount,
  pendingFriendRequestsCount,
  onClose,
  onNavigate,
  onSetRoleMode,
  onOpenQuickAccessEditor,
  onOpenSectionGuide,
  onOpenFeedback,
  onOpenTutorials,
}) => {
  const caps = getPlanCapabilities(subscriptionTier);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const destinations: Array<{
    id: AppTab;
    label: string;
    meta: string;
    icon: React.ComponentType<{ className?: string }>;
    locked?: boolean;
    badge?: number;
  }> = [
    {
      id: 'collaborate',
      label: 'Colaborar',
      meta: 'Salas y chat',
      icon: MessageSquare,
      locked: !isAdmin && !canAccessTab(subscriptionTier, 'collaborate'),
    },
    {
      id: 'calendar',
      label: 'Calendario',
      meta: 'Agenda y pruebas',
      icon: CalendarIcon,
      locked: !isAdmin && !canAccessTab(subscriptionTier, 'calendar'),
    },
    {
      id: 'plans',
      label: 'Biblioteca',
      meta: `${plansCount} guardadas`,
      icon: FolderOpen,
    },
    {
      id: 'annual',
      label: 'Plan Anual',
      meta: `${annualUnitsCount} unidades`,
      icon: CalendarRange,
    },
    {
      id: 'curriculum',
      label: 'Buscador OA',
      meta: 'Bases MINEDUC',
      icon: BookOpen,
    },
    {
      id: 'profile',
      label: 'Mi Perfil',
      meta: 'Red docente',
      icon: User,
      badge: pendingFriendRequestsCount > 0 ? pendingFriendRequestsCount : undefined,
    },
  ];

  const handleGo = (tab: AppTab) => {
    onNavigate(tab);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menú de secciones y herramientas"
          data-testid="mobile-more-sheet"
          className="fixed inset-0 z-50 flex items-end justify-center lg:hidden"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[86vh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_-16px_48px_rgba(17,18,20,0.2)] pb-safe"
          >
            {/* Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1" aria-hidden="true">
              <span className="h-1.5 w-10 rounded-full bg-[#D7DBE2]" />
            </div>

            {/* Sheet Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#F1F2F5] px-5 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="font-display text-base font-bold text-[#111214] truncate">
                  Secciones
                </h2>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#503BB0] shrink-0">
                  BETA
                </span>
                <button
                  type="button"
                  onClick={() => handleGo('pricing')}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${
                    subscriptionTier === 'pro'
                      ? 'bg-[#111214] text-[#E8EE63]'
                      : subscriptionTier === 'coach'
                      ? 'bg-[#E8EE63] text-[#111214]'
                      : subscriptionTier === 'plus'
                      ? 'bg-[#9884F4] text-white'
                      : 'bg-[#F4F5F7] text-[#111214]'
                  }`}
                >
                  <Crown className="h-3 w-3" aria-hidden="true" />
                  <span>{getTierBadgeLabel(subscriptionTier)}</span>
                </button>
              </div>
              <button
                type="button"
                aria-label="Cerrar menú"
                onClick={onClose}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F5F7] text-[#4B5563] hover:text-[#111214]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {/* Role Mode Segmented Switcher */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#525866]">Modo de trabajo</p>
                <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F4F5F7] p-1">
                  <button
                    type="button"
                    onClick={() => onSetRoleMode('docente')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                      roleMode === 'docente'
                        ? 'bg-[#111214] text-white'
                        : 'text-[#525866] hover:text-[#111214]'
                    }`}
                  >
                    Docente
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetRoleMode('estudiante')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold transition-colors ${
                      roleMode === 'estudiante'
                        ? 'bg-[#111214] text-white'
                        : 'text-[#525866] hover:text-[#111214]'
                    }`}
                  >
                    Estudiante
                  </button>
                  <button
                    type="button"
                    disabled={!caps.canUseCoachMode}
                    onClick={() => onSetRoleMode('entrenador')}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors ${
                      roleMode === 'entrenador'
                        ? 'bg-[#111214] text-[#E8EE63]'
                        : !caps.canUseCoachMode
                        ? 'text-[#9CA3AF]'
                        : 'text-[#525866] hover:text-[#111214]'
                    }`}
                  >
                    {!caps.canUseCoachMode && <Lock className="h-3 w-3" aria-hidden="true" />}
                    <span>Entrenador</span>
                  </button>
                </div>
              </div>

              {/* 2-Column Section Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {destinations.map((dest) => {
                  const Icon = dest.icon;
                  const active = activeTab === dest.id;
                  return (
                    <button
                      key={dest.id}
                      type="button"
                      onClick={() => handleGo(dest.id)}
                      className={`flex min-h-[64px] items-center gap-3 rounded-2xl p-3 text-left transition-colors ${
                        active
                          ? 'bg-[#111214] text-white'
                          : 'bg-[#F6F7F9] text-[#111214] hover:bg-[#ECEEF2]'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          active ? 'bg-white/15 text-[#E8EE63]' : 'bg-white text-[#111214]'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 text-xs font-bold truncate">
                          <span className="truncate">{dest.label}</span>
                          {dest.locked && (
                            <Lock className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
                          )}
                          {dest.badge && (
                            <span className="rounded-full bg-[#E8EE63] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#111214] tabular-nums">
                              {dest.badge}
                            </span>
                          )}
                        </p>
                        <p
                          className={`text-[11px] truncate ${
                            active ? 'text-white/70' : 'text-[#6B7280]'
                          }`}
                        >
                          {dest.meta}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Utility Actions List (48px rows) */}
              <div className="divide-y divide-[#F1F2F5] rounded-2xl border border-[#ECEEF2] bg-[#FAFBFD]">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenQuickAccessEditor();
                  }}
                  className="flex min-h-[50px] w-full items-center gap-3 px-4 text-left text-xs font-semibold text-[#111214] hover:bg-[#F4F5F7]"
                >
                  <SlidersHorizontal className="h-4 w-4 text-[#503BB0]" aria-hidden="true" />
                  <span>Editar accesos rápidos de Inicio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSectionGuide();
                  }}
                  className="flex min-h-[50px] w-full items-center gap-3 px-4 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                >
                  <HelpCircle className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                  <span>Guía de esta sección</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenTutorials();
                  }}
                  className="flex min-h-[50px] w-full items-center gap-3 px-4 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                >
                  <Compass className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                  <span>Tutoriales de uso</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFeedback();
                  }}
                  className="flex min-h-[50px] w-full items-center gap-3 px-4 text-left text-xs font-medium text-[#111214] hover:bg-[#F4F5F7]"
                >
                  <MessageSquarePlus className="h-4 w-4 text-[#6B7280]" aria-hidden="true" />
                  <span>Sugerencias o reportar error</span>
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleGo('admin')}
                    className="flex min-h-[50px] w-full items-center gap-3 bg-[#F9FBD8] px-4 text-left text-xs font-bold text-[#111214]"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#111214]" aria-hidden="true" />
                    <span>Panel Admin (cuentas y keys)</span>
                  </button>
                )}
              </div>

              {/* PWA Install Box */}
              <div className="rounded-2xl bg-[#F6F7F9] p-3.5">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#525866]">
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Instalar como app en Android</span>
                </div>
                <PWAInstallButton />
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
