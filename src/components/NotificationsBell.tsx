import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Calendar,
  Check,
  CheckCheck,
  CreditCard,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CalendarEvent,
  CollabInvitation,
  PendingFriendRequestNotification,
  UserNotificationItem,
} from '../types';
import type { ClientBillingAlert } from '../utils/billingAlertsLogic';
import { computeNotificationBadgeCount } from '../utils/notificationLogic';
import { formatExactCLP } from '../utils/paymentLogic';
import { UserAvatar } from './UserAvatar';

interface UpcomingReminder {
  event: CalendarEvent;
  daysUntil: number;
}

interface NotificationsBellProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  pendingFriendRequests: PendingFriendRequestNotification[];
  pendingCollabInvites: CollabInvitation[];
  recentActivity: UserNotificationItem[];
  canUseCalendar: boolean;
  canUseCollaborate: boolean;
  upcomingReminders: UpcomingReminder[];
  billingAlerts?: ClientBillingAlert[];
  onRespondFriendRequest: (targetUserId: string, action: 'accept' | 'decline') => Promise<void>;
  onRespondCollabInvite: (
    invitationId: string,
    action: 'accept' | 'decline',
    options?: { openRoom?: boolean }
  ) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onOpenCalendar: () => void;
  onOpenCourseBilling?: (courseId: string) => void;
  onOpenCollaborateRoom: (roomId: string, focusSection?: string) => void;
  onOpenFeed?: () => void;
  onOpenCollection?: (collectionId: string) => void;
}

const POPOVER_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const NotificationsBell: React.FC<NotificationsBellProps> = ({
  open,
  onToggle,
  onClose,
  containerRef,
  pendingFriendRequests,
  pendingCollabInvites,
  recentActivity,
  canUseCalendar,
  canUseCollaborate,
  upcomingReminders,
  billingAlerts = [],
  onRespondFriendRequest,
  onRespondCollabInvite,
  onMarkAllRead,
  onOpenCalendar,
  onOpenCourseBilling,
  onOpenCollaborateRoom,
  onOpenFeed,
  onOpenCollection,
}) => {
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const calendarCount = canUseCalendar ? upcomingReminders.length : 0;
  const billingCount = billingAlerts.length;
  const totalBadgeCount = computeNotificationBadgeCount({
    pendingFriendRequests,
    pendingCollabInvites,
    recentActivity,
    calendarRemindersCount: calendarCount,
    billingAlertsCount: billingCount,
  });

  const pendingTotal = pendingFriendRequests.length + pendingCollabInvites.length;
  const unreadRecentCount = recentActivity.filter((n) => !n.isRead).length;
  const hasAnything =
    pendingCollabInvites.length > 0 ||
    pendingFriendRequests.length > 0 ||
    recentActivity.length > 0 ||
    billingCount > 0 ||
    (canUseCalendar && upcomingReminders.length > 0);

  const handleFriendAction = async (userId: string, action: 'accept' | 'decline') => {
    const key = `friend-${userId}`;
    setBusyKey(key);
    try {
      await onRespondFriendRequest(userId, action);
    } finally {
      setBusyKey((curr) => (curr === key ? null : curr));
    }
  };

  const handleCollabAction = async (
    invitationId: string,
    action: 'accept' | 'decline'
  ) => {
    const key = `collab-${invitationId}`;
    setBusyKey(key);
    try {
      await onRespondCollabInvite(invitationId, action, {
        openRoom: action === 'accept' && canUseCollaborate,
      });
    } finally {
      setBusyKey((curr) => (curr === key ? null : curr));
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        data-testid="notifications-bell-button"
        aria-label="Notificaciones y solicitudes"
        aria-expanded={open}
        onClick={onToggle}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#111214] hover:bg-[#F4F5F7] transition-colors"
      >
        <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
        {totalBadgeCount > 0 && (
          <span
            data-testid="notifications-badge"
            className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E8EE63] px-1 font-mono text-[10px] font-bold text-[#111214] tabular-nums shadow-xs"
          >
            {totalBadgeCount > 99 ? '99+' : totalBadgeCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            data-testid="notifications-popover"
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: POPOVER_EASE }}
            className="fixed inset-x-3 top-[60px] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-[380px] rounded-3xl border border-[#ECEEF2] bg-white p-4 shadow-[0_18px_48px_rgba(17,18,20,0.14)] z-50"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F1F2F5]">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-[#111214]">Notificaciones</p>
                {pendingTotal > 0 && (
                  <span className="rounded-full bg-[#111214] px-2 py-0.5 font-mono text-[10px] font-bold text-[#E8EE63] tabular-nums">
                    {pendingTotal} {pendingTotal === 1 ? 'pendiente' : 'pendientes'}
                  </span>
                )}
              </div>
              {unreadRecentCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onMarkAllRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6B7280] hover:text-[#111214] transition-colors"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Marcar leídas
                </button>
              )}
            </div>

            <div className="mt-3 max-h-[70vh] overflow-y-auto space-y-4 pr-0.5">
              {/* 1. Incoming Collaboration Invitations */}
              {pendingCollabInvites.length > 0 && (
                <section aria-label="Solicitudes para colaborar" className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#503BB0]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Invitaciones a colaborar ({pendingCollabInvites.length})</span>
                  </div>
                  <div className="space-y-2">
                    {pendingCollabInvites.map((inv) => {
                      const isBusy = busyKey === `collab-${inv.id}`;
                      return (
                        <div
                          key={inv.id}
                          data-testid={`notif-collab-invite-${inv.id}`}
                          className="rounded-2xl border border-[#DDD5FE] bg-[#F7F5FF] p-3 space-y-2.5"
                        >
                          <div className="flex items-start gap-2.5">
                            <UserAvatar
                              name={inv.inviterName}
                              initials={inv.inviterInitials}
                              color={inv.inviterColor}
                              avatarUrl={inv.inviterAvatarUrl}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#111214] leading-snug">
                                {inv.inviterName}{' '}
                                <span className="font-normal text-[#525866]">
                                  te invitó a colaborar en
                                </span>{' '}
                                <span className="font-bold text-[#503BB0]">“{inv.roomTitle}”</span>
                              </p>
                              <p className="mt-0.5 font-mono text-[10px] text-[#6B7280]">
                                {inv.inviterHandle} · {inv.createdAt}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`notif-accept-collab-${inv.id}`}
                              onClick={() => void handleCollabAction(inv.id, 'accept')}
                              className="inline-flex flex-1 min-h-[36px] items-center justify-center gap-1 rounded-full bg-[#111214] px-3 py-1.5 text-xs font-bold text-[#E8EE63] hover:bg-[#24262C] disabled:opacity-50 transition-colors"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              {isBusy ? 'Aceptando...' : 'Aceptar'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`notif-decline-collab-${inv.id}`}
                              onClick={() => void handleCollabAction(inv.id, 'decline')}
                              className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#4B5563] hover:bg-[#F4F5F7] disabled:opacity-50 transition-colors"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Rechazar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 2. Incoming Friend Requests */}
              {pendingFriendRequests.length > 0 && (
                <section aria-label="Solicitudes de amistad" className="space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#111214]">
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Solicitudes de amistad ({pendingFriendRequests.length})</span>
                  </div>
                  <div className="space-y-2">
                    {pendingFriendRequests.map((req) => {
                      const isBusy = busyKey === `friend-${req.userId}`;
                      return (
                        <div
                          key={req.id}
                          data-testid={`notif-friend-request-${req.userId}`}
                          className="rounded-2xl border border-[#ECEEF2] bg-[#F8F9FB] p-3 space-y-2.5"
                        >
                          <div className="flex items-start gap-2.5">
                            <UserAvatar
                              name={req.name}
                              initials={req.avatarInitials}
                              color={req.avatarColor}
                              avatarUrl={req.avatarUrl}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#111214] truncate">
                                {req.name}
                              </p>
                              <p className="text-[11px] text-[#525866] truncate">
                                {req.institution || req.roleTitle}
                              </p>
                              <p className="mt-0.5 font-mono text-[10px] text-[#8E929B]">
                                {req.handle} · {req.createdAt}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`notif-accept-friend-${req.userId}`}
                              onClick={() => void handleFriendAction(req.userId, 'accept')}
                              className="inline-flex flex-1 min-h-[36px] items-center justify-center gap-1 rounded-full bg-[#111214] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#24262C] disabled:opacity-50 transition-colors"
                            >
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              {isBusy ? 'Aceptando...' : 'Aceptar'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`notif-decline-friend-${req.userId}`}
                              onClick={() => void handleFriendAction(req.userId, 'decline')}
                              className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#4B5563] hover:bg-[#F4F5F7] disabled:opacity-50 transition-colors"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Rechazar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 3. Recent Social & Collab Activity */}
              {recentActivity.length > 0 && (
                <section aria-label="Actividad reciente" className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Actividad reciente
                  </p>
                  <div className="space-y-1.5">
                    {recentActivity.slice(0, 10).map((item) => {
                      const [refPrimary, refSection] = (item.referenceId || '').split('::');
                      const canOpenRoom =
                        (item.kind === 'collab_accepted' ||
                          item.kind === 'mention_collab' ||
                          item.kind === 'collab_section_comment') &&
                        Boolean(refPrimary) &&
                        canUseCollaborate;
                      const canOpenFeed =
                        (item.kind === 'feed_comment' ||
                          item.kind === 'new_follower' ||
                          item.kind === 'mention_feed') &&
                        Boolean(onOpenFeed);
                      const canOpenCol =
                        item.kind === 'collection_shared' &&
                        Boolean(refPrimary) &&
                        Boolean(onOpenCollection);
                      return (
                        <div
                          key={item.id}
                          className={`rounded-2xl p-2.5 transition-colors ${
                            item.isRead ? 'bg-[#F9FAFB]' : 'bg-[#F9FBD8]/70 border border-[#E8EE63]/70'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            {item.actorName && (
                              <UserAvatar
                                name={item.actorName}
                                initials={item.actorInitials || 'PE'}
                                color={item.actorColor || '#111214'}
                                avatarUrl={item.actorAvatarUrl}
                                size="sm"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-[#111214] leading-snug">
                                {item.title}
                              </p>
                              {item.body && (
                                <p className="mt-0.5 text-[11px] text-[#525866] leading-snug">
                                  {item.body}
                                </p>
                              )}
                              <div className="mt-1 flex items-center justify-between gap-2">
                                <span className="font-mono text-[10px] text-[#8E929B]">
                                  {item.createdAt}
                                </span>
                                {canOpenRoom && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenCollaborateRoom(refPrimary, refSection);
                                    }}
                                    className="text-[11px] font-bold text-[#503BB0] hover:underline"
                                  >
                                    {refSection ? `Ir a ${refSection} →` : 'Abrir sala →'}
                                  </button>
                                )}
                                {canOpenFeed && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenFeed?.();
                                    }}
                                    className="text-[11px] font-bold text-[#111214] hover:underline"
                                  >
                                    Ver en Feed →
                                  </button>
                                )}
                                {canOpenCol && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onOpenCollection?.(refPrimary);
                                    }}
                                    className="text-[11px] font-bold text-[#111214] hover:underline"
                                  >
                                    Abrir carpeta →
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* 4. Upcoming Calendar Reminders (Plus/Pro) */}
              {canUseCalendar && upcomingReminders.length > 0 && (
                <section aria-label="Recordatorios de agenda" className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Próximas clases y pruebas</span>
                  </div>
                  <div className="space-y-1.5">
                    {upcomingReminders.slice(0, 5).map(({ event, daysUntil }) => (
                      <button
                        key={event.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCalendar();
                        }}
                        className="w-full rounded-2xl bg-[#F8F9FB] p-2.5 text-left hover:bg-[#F1F3F6] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#111214] truncate">
                            {event.title}
                          </p>
                          <span className="shrink-0 rounded-full bg-[#FCEEEC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#B84A47] tabular-nums">
                            {daysUntil === 0
                              ? 'Hoy'
                              : daysUntil === 1
                              ? 'Mañana'
                              : `en ${daysUntil}d`}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-[#6B7280]">
                          {event.date} · {event.startTime}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* 4.5 Client Billing Reminders (Entrenador & Pro) */}
              {billingAlerts.length > 0 && (
                <section aria-label="Recordatorios de mensualidades" className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                    <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cobros de clientes ({billingAlerts.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {billingAlerts.slice(0, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenCourseBilling?.(item.courseId);
                        }}
                        className="w-full rounded-2xl bg-[#F8F9FB] p-2.5 text-left hover:bg-[#F1F3F6] transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#111214] truncate">
                            {item.studentName}
                          </p>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              item.status === 'vencido'
                                ? 'bg-[#FCEEEC] text-[#B84A47]'
                                : 'bg-[#FEF3C7] text-[#9A6700]'
                            }`}
                          >
                            {item.status === 'vencido' ? 'Vencido' : 'Pendiente'}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-[#6B7280] tabular-nums">
                          {item.courseName}
                          {item.monthlyFeeCLP > 0 ? ` · ${formatExactCLP(item.monthlyFeeCLP)}` : ''}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {!hasAnything && (
                <div className="py-6 text-center space-y-1.5">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#F4F5F7] text-[#8E929B]">
                    <Bell className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-semibold text-[#111214]">
                    Todo al día
                  </p>
                  <p className="text-[11px] text-[#6B7280]">
                    Aquí llegarán en tiempo real tus solicitudes de amistad e invitaciones a colaborar.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
