import type {
  CollabInvitation,
  NotificationsSnapshot,
  PendingFriendRequestNotification,
  UserNotificationItem,
} from '../types';

export const EMPTY_NOTIFICATIONS_SNAPSHOT: NotificationsSnapshot = {
  pendingFriendRequests: [],
  pendingCollabInvites: [],
  outgoingCollabInvites: [],
  recentActivity: [],
  unreadCount: 0,
};

export function mergeIncomingFriendRequest(
  list: PendingFriendRequestNotification[],
  incoming: PendingFriendRequestNotification
): PendingFriendRequestNotification[] {
  const exists = list.some(
    (item) => item.id === incoming.id || item.userId === incoming.userId
  );
  if (exists) {
    return list.map((item) =>
      item.id === incoming.id || item.userId === incoming.userId ? incoming : item
    );
  }
  return [incoming, ...list];
}

export function removePendingFriendRequest(
  list: PendingFriendRequestNotification[],
  targetUserId: string
): PendingFriendRequestNotification[] {
  if (!targetUserId) return list;
  return list.filter((item) => item.userId !== targetUserId && item.id !== targetUserId);
}

export function mergeCollabInvitation(
  list: CollabInvitation[],
  invitation: CollabInvitation
): CollabInvitation[] {
  const exists = list.some((item) => item.id === invitation.id);
  if (exists) {
    return list.map((item) => (item.id === invitation.id ? invitation : item));
  }
  return [invitation, ...list];
}

export function removeCollabInvitation(
  list: CollabInvitation[],
  invitationId: string
): CollabInvitation[] {
  if (!invitationId) return list;
  return list.filter((item) => item.id !== invitationId);
}

export function mergeRecentNotification(
  list: UserNotificationItem[],
  item: UserNotificationItem,
  maxItems = 25
): UserNotificationItem[] {
  const filtered = list.filter((existing) => existing.id !== item.id);
  return [item, ...filtered].slice(0, maxItems);
}

export function markAllRecentRead(list: UserNotificationItem[]): UserNotificationItem[] {
  return list.map((item) => (item.isRead ? item : { ...item, isRead: true }));
}

export function computeNotificationBadgeCount(params: {
  pendingFriendRequests: PendingFriendRequestNotification[];
  pendingCollabInvites: CollabInvitation[];
  recentActivity: UserNotificationItem[];
  calendarRemindersCount?: number;
  billingAlertsCount?: number;
}): number {
  const unreadRecent = params.recentActivity.filter((n) => !n.isRead).length;
  return (
    params.pendingFriendRequests.length +
    params.pendingCollabInvites.length +
    unreadRecent +
    Math.max(0, params.calendarRemindersCount ?? 0) +
    Math.max(0, params.billingAlertsCount ?? 0)
  );
}

export function buildRealtimeWsUrl(loc: Pick<Location, 'protocol' | 'host'>): string {
  const wsProto = loc.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${loc.host}/ws/realtime`;
}
