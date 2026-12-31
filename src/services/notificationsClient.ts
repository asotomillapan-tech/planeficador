import type {
  CollabInvitation,
  NotificationsSnapshot,
  RealtimeConnectionState,
  RealtimePushEvent,
} from '../types';
import { buildRealtimeWsUrl } from '../utils/notificationLogic';
import { getAuthHeaders, getSessionToken } from './authClient';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}`);
  }
  return data;
}

export async function fetchNotificationsSnapshot(): Promise<NotificationsSnapshot> {
  const res = await fetch('/api/notifications', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<NotificationsSnapshot>(res);
}

export async function markNotificationsAsRead(notificationId?: string): Promise<void> {
  const res = await fetch('/api/notifications/read', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(notificationId ? { notificationId } : {}),
  });
  await parseJson<{ ok: boolean }>(res);
}

export async function sendCollabInvitation(
  roomId: string,
  targetUserId: string
): Promise<{ ok: boolean; alreadyPending?: boolean; invitation?: CollabInvitation }> {
  const res = await fetch('/api/collab/invitations', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ roomId, targetUserId }),
  });
  return parseJson<{ ok: boolean; alreadyPending?: boolean; invitation?: CollabInvitation }>(res);
}

export async function respondToCollabInvitation(
  invitationId: string,
  action: 'accept' | 'decline'
): Promise<{ ok: boolean; status: 'accepted' | 'declined'; roomId: string; roomTitle?: string }> {
  const res = await fetch(`/api/collab/invitations/${encodeURIComponent(invitationId)}/respond`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ action }),
  });
  return parseJson<{
    ok: boolean;
    status: 'accepted' | 'declined';
    roomId: string;
    roomTitle?: string;
  }>(res);
}

export interface RealtimeConnectionHandle {
  disconnect: () => void;
  joinRoom: (roomId: string) => void;
  leaveRoom: () => void;
  sendFocusField: (roomId: string, field: string | null) => void;
  sendTyping: (roomId: string, isTyping: boolean) => void;
}

/**
 * Establishes a resilient, auto-reconnecting bidirectional WebSocket connection to `/ws/realtime`
 * with HttpOnly cookie auth + in-memory token handshake, pong watchdog, jittered backoff,
 * room presence auto-rejoin, and authoritative resync on reconnect.
 */
export function connectRealtimeNotifications(handlers: {
  onEvent: (event: RealtimePushEvent) => void;
  onConnected?: () => void;
  onStatusChange?: (status: RealtimeConnectionState) => void;
}): RealtimeConnectionHandle {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
    return {
      disconnect: () => {},
      joinRoom: () => {},
      leaveRoom: () => {},
      sendFocusField: () => {},
      sendTyping: () => {},
    };
  }

  let closedByClient = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let pingTimer: number | null = null;
  let pongWatchdogTimer: number | null = null;
  let attempt = 0;
  let isAuthed = false;
  let desiredRoomId: string | null = null;
  let desiredFocusField: string | null = null;

  const setStatus = (next: RealtimeConnectionState) => {
    handlers.onStatusChange?.(next);
  };

  const clearTimers = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (pingTimer !== null) {
      window.clearInterval(pingTimer);
      pingTimer = null;
    }
    if (pongWatchdogTimer !== null) {
      window.clearTimeout(pongWatchdogTimer);
      pongWatchdogTimer = null;
    }
  };

  const safeSend = (payload: Record<string, unknown>) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    try {
      socket.send(JSON.stringify(payload));
    } catch {
      // Ignore broken socket; onclose handles reconnect
    }
  };

  let consecutiveNeverOpened = 0;
  let wsUnsupportedOnOrigin = false;

  const scheduleReconnect = () => {
    if (closedByClient) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }
    // In serverless deployments (e.g. Cloudflare Workers without Durable Objects), /ws/realtime does not upgrade.
    // Stop polling WebSockets cleanly after 2 failed handshakes and let HTTP /live sync take over without noise.
    if (consecutiveNeverOpened >= 2) {
      wsUnsupportedOnOrigin = true;
      setStatus('offline');
      return;
    }
    setStatus('reconnecting');
    const baseDelay = Math.min(15000, 800 * Math.pow(2, Math.min(attempt, 4)));
    const jitter = Math.floor(Math.random() * 400);
    attempt += 1;
    reconnectTimer = window.setTimeout(connect, baseDelay + jitter);
  };

  const connect = () => {
    if (closedByClient || wsUnsupportedOnOrigin) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return;
    }
    clearTimers();
    isAuthed = false;
    let openedThisAttempt = false;
    setStatus(attempt === 0 ? 'connecting' : 'reconnecting');

    const wsUrl = buildRealtimeWsUrl(window.location);
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      consecutiveNeverOpened += 1;
      scheduleReconnect();
      return;
    }

    socket.onopen = () => {
      openedThisAttempt = true;
      consecutiveNeverOpened = 0;
      wsUnsupportedOnOrigin = false;
      attempt = 0;
      const token = getSessionToken();
      if (token) {
        safeSend({ type: 'auth', token });
      }
      pingTimer = window.setInterval(() => {
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        safeSend({ type: 'ping' });
        if (pongWatchdogTimer !== null) {
          window.clearTimeout(pongWatchdogTimer);
        }
        pongWatchdogTimer = window.setTimeout(() => {
          // Half-open connection detected; force clean reconnect
          if (socket && socket.readyState === WebSocket.OPEN) {
            try {
              socket.close(4000, 'Heartbeat timeout');
            } catch {
              // ignore
            }
          }
        }, 10000);
      }, 24000);
    };

    socket.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.data)) as RealtimePushEvent | { type: 'pong' };
        if (!parsed) return;
        if (parsed.type === 'pong') {
          if (pongWatchdogTimer !== null) {
            window.clearTimeout(pongWatchdogTimer);
            pongWatchdogTimer = null;
          }
          return;
        }
        if (parsed.type === 'connected') {
          isAuthed = true;
          setStatus('connected');
          if (desiredRoomId) {
            safeSend({ type: 'room:join', roomId: desiredRoomId });
            if (desiredFocusField) {
              safeSend({ type: 'room:focus', roomId: desiredRoomId, field: desiredFocusField });
            }
          }
          handlers.onConnected?.();
          return;
        }
        handlers.onEvent(parsed);
      } catch {
        // Ignore malformed server frames
      }
    };

    socket.onclose = (ev) => {
      isAuthed = false;
      clearTimers();
      if (!openedThisAttempt) {
        consecutiveNeverOpened += 1;
      }
      if (closedByClient || ev.code === 4401) return;
      scheduleReconnect();
    };

    socket.onerror = () => {
      // onclose triggers reconnection cleanly
    };
  };

  const handleOnline = () => {
    if (closedByClient || wsUnsupportedOnOrigin) return;
    if (!socket || socket.readyState === WebSocket.CLOSED || socket.readyState === WebSocket.CLOSING) {
      attempt = 0;
      connect();
    }
  };

  const handleOffline = () => {
    setStatus('offline');
  };

  const handleVisibility = () => {
    if (closedByClient || wsUnsupportedOnOrigin || document.visibilityState !== 'visible') return;
    if (!socket || socket.readyState === WebSocket.CLOSED) {
      attempt = 0;
      connect();
    } else if (socket.readyState === WebSocket.OPEN) {
      safeSend({ type: 'ping' });
    }
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  document.addEventListener('visibilitychange', handleVisibility);

  connect();

  return {
    disconnect: () => {
      closedByClient = true;
      clearTimers();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (socket) {
        try {
          socket.close(1000, 'Client disconnect');
        } catch {
          // ignore
        }
        socket = null;
      }
    },
    joinRoom: (roomId: string) => {
      const clean = roomId.trim();
      if (!clean || clean.startsWith('room-')) {
        if (desiredRoomId) {
          desiredRoomId = null;
          desiredFocusField = null;
          if (isAuthed) safeSend({ type: 'room:leave' });
        }
        return;
      }
      desiredRoomId = clean;
      desiredFocusField = null;
      if (isAuthed) {
        safeSend({ type: 'room:join', roomId: clean });
      }
    },
    leaveRoom: () => {
      desiredRoomId = null;
      desiredFocusField = null;
      if (isAuthed) {
        safeSend({ type: 'room:leave' });
      }
    },
    sendFocusField: (roomId: string, field: string | null) => {
      if (!roomId || roomId.startsWith('room-')) return;
      desiredRoomId = roomId;
      desiredFocusField = field;
      if (isAuthed) {
        safeSend({ type: 'room:focus', roomId, field });
      }
    },
    sendTyping: (roomId: string, isTyping: boolean) => {
      if (!roomId || roomId.startsWith('room-')) return;
      if (isAuthed) {
        safeSend({ type: 'room:typing', roomId, isTyping });
      }
    },
  };
}
