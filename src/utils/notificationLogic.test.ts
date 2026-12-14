import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  CollabInvitation,
  PendingFriendRequestNotification,
  UserNotificationItem,
} from '../types';
import {
  buildRealtimeWsUrl,
  computeNotificationBadgeCount,
  markAllRecentRead,
  mergeCollabInvitation,
  mergeIncomingFriendRequest,
  mergeRecentNotification,
  removeCollabInvitation,
  removePendingFriendRequest,
} from './notificationLogic';

const sampleFriendReq: PendingFriendRequestNotification = {
  id: 'fr_1',
  userId: 'usr_camila',
  name: 'Camila Soto',
  handle: '@camila.soto',
  institution: 'Liceo Pablo Neruda',
  roleTitle: 'Profesora de Educación Física',
  avatarInitials: 'CS',
  avatarColor: '#111214',
  avatarUrl: null,
  createdAt: 'Ahora',
  createdAtIso: '2026-12-13T12:00:00.000Z',
};

const sampleInvite: CollabInvitation = {
  id: 'cinv_1',
  roomId: 'room_1',
  roomTitle: 'Unidad Atletismo 6° Básico',
  inviterId: 'usr_camila',
  inviterName: 'Camila Soto',
  inviterHandle: '@camila.soto',
  inviterInitials: 'CS',
  inviterColor: '#111214',
  inviterAvatarUrl: null,
  inviteeId: 'usr_diego',
  status: 'pending',
  createdAt: 'Ahora',
  createdAtIso: '2026-12-13T12:00:00.000Z',
};

test('mergeIncomingFriendRequest and removePendingFriendRequest are strictly idempotent', () => {
  const once = mergeIncomingFriendRequest([], sampleFriendReq);
  const twice = mergeIncomingFriendRequest(once, sampleFriendReq);
  assert.equal(twice.length, 1);
  assert.equal(twice[0].userId, 'usr_camila');

  const removed = removePendingFriendRequest(twice, 'usr_camila');
  assert.equal(removed.length, 0);
  const removedAgain = removePendingFriendRequest(removed, 'usr_camila');
  assert.equal(removedAgain.length, 0);
});

test('mergeCollabInvitation and removeCollabInvitation are strictly idempotent', () => {
  const once = mergeCollabInvitation([], sampleInvite);
  const twice = mergeCollabInvitation(once, sampleInvite);
  assert.equal(twice.length, 1);
  assert.equal(twice[0].roomTitle, 'Unidad Atletismo 6° Básico');

  const removed = removeCollabInvitation(twice, 'cinv_1');
  assert.equal(removed.length, 0);
});

test('computeNotificationBadgeCount totals friend requests, collab invites, unread activity, and reminders', () => {
  const recent: UserNotificationItem[] = [
    {
      id: 'n1',
      kind: 'friend_accepted',
      referenceId: 'usr_camila',
      title: 'Camila aceptó tu solicitud',
      body: 'Ahora pueden colaborar.',
      isRead: false,
      createdAt: 'Ahora',
      createdAtIso: '2026-12-13T12:00:00.000Z',
    },
    {
      id: 'n2',
      kind: 'collab_accepted',
      referenceId: 'room_1',
      title: 'Diego aceptó colaborar',
      body: 'Sala activa.',
      isRead: true,
      createdAt: 'Hace 5m',
      createdAtIso: '2026-12-13T11:55:00.000Z',
    },
  ];

  const mergedRecent = mergeRecentNotification(recent, recent[0]);
  assert.equal(mergedRecent.length, 2);

  assert.equal(
    computeNotificationBadgeCount({
      pendingFriendRequests: [sampleFriendReq],
      pendingCollabInvites: [sampleInvite],
      recentActivity: mergedRecent,
      calendarRemindersCount: 1,
    }),
    4
  );

  const allRead = markAllRecentRead(mergedRecent);
  assert.equal(
    computeNotificationBadgeCount({
      pendingFriendRequests: [sampleFriendReq],
      pendingCollabInvites: [],
      recentActivity: allRead,
      calendarRemindersCount: 0,
    }),
    1
  );
});

test('buildRealtimeWsUrl maps http/https cleanly to ws/wss /ws/realtime', () => {
  assert.equal(
    buildRealtimeWsUrl({ protocol: 'http:', host: 'localhost:3000' }),
    'ws://localhost:3000/ws/realtime'
  );
  assert.equal(
    buildRealtimeWsUrl({ protocol: 'https:', host: 'planeficador.cl' }),
    'wss://planeficador.cl/ws/realtime'
  );
});
