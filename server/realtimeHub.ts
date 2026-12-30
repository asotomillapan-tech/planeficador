import crypto from 'node:crypto';
import type http from 'node:http';
import type { Client } from '@libsql/client';
import { WebSocket, WebSocketServer } from 'ws';
import type { CollabPresenceMember, RealtimePushEvent } from '../src/types';
import { SESSION_COOKIE_NAME } from './platformExtensions.ts';
import { registerRealtimePublisher } from './realtimeBus.ts';

interface SocketUserMeta {
  id: string;
  name: string;
  initials: string;
  color: string;
  avatarUrl: string | null;
}

interface AuthedSocket extends WebSocket {
  userId?: string;
  userMeta?: SocketUserMeta;
  isAlive?: boolean;
  activeRoomId?: string | null;
  activeField?: string | null;
  isTyping?: boolean;
  typingTimer?: NodeJS.Timeout | null;
  frameWindowStart?: number;
  frameCount?: number;
}

const ALLOWED_PRESENCE_FIELDS = new Set<string>([
  'title',
  'unidad',
  'studentCount',
  'durationMinutes',
  'inicioMinutes',
  'desarrolloMinutes',
  'cierreMinutes',
  'objetivoClase',
  'inicio',
  'desarrollo',
  'cierre',
  'evaluacion',
  'adaptacionesDUA',
]);

const userSockets = new Map<string, Set<AuthedSocket>>();
const roomSockets = new Map<string, Set<AuthedSocket>>();

// Short-lived room membership cache (10s TTL) invalidated immediately on membership updates
const ROOM_ACCESS_TTL_MS = 10_000;
const roomAccessCache = new Map<string, { allowed: boolean; expiresAt: number }>();

function invalidateRoomAccessCache(roomId: string): void {
  const prefix = `${roomId}:`;
  for (const key of roomAccessCache.keys()) {
    if (key.startsWith(prefix)) {
      roomAccessCache.delete(key);
    }
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function resolveUserMetaFromToken(
  client: Client,
  token: string
): Promise<SocketUserMeta | null> {
  const clean = token.trim();
  if (!clean || clean.length < 16 || clean.length > 256) return null;
  const tokenHash = hashSessionToken(clean);
  try {
    const res = await client.execute({
      sql: `SELECT s.user_id, s.expires_at,
                   u.name, u.avatar_initials, u.avatar_color, u.avatar_url, u.must_change_password
            FROM sessions s
            INNER JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            LIMIT 1`,
      args: [tokenHash],
    });
    if (res.rows.length === 0) return null;
    const row = res.rows[0];
    if (Number(row.must_change_password || 0) === 1) {
      return null;
    }
    const expiresAt = String(row.expires_at || '');
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      return null;
    }
    const id = String(row.user_id || '');
    if (!id) return null;
    return {
      id,
      name: String(row.name || 'Docente'),
      initials: String(row.avatar_initials || 'PE'),
      color: String(row.avatar_color || '#111214'),
      avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    };
  } catch {
    return null;
  }
}

async function isUserAllowedInRoom(
  client: Client,
  roomId: string,
  userId: string
): Promise<boolean> {
  if (!roomId || roomId.length > 120 || !userId) return false;
  const cacheKey = `${roomId}:${userId}`;
  const now = Date.now();
  const cached = roomAccessCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.allowed;
  }
  try {
    const res = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    let allowed = false;
    if (res.rows.length > 0) {
      const row = res.rows[0];
      if (String(row.owner_id) === userId) {
        allowed = true;
      } else {
        const collabs = JSON.parse(String(row.collaborator_ids_json || '[]')) as string[];
        allowed = Array.isArray(collabs) && collabs.includes(userId);
      }
    }
    if (roomAccessCache.size > 1000) {
      roomAccessCache.clear();
    }
    roomAccessCache.set(cacheKey, { allowed, expiresAt: now + ROOM_ACCESS_TTL_MS });
    return allowed;
  } catch {
    return false;
  }
}

function buildRoomPresenceList(roomId: string): CollabPresenceMember[] {
  const sockets = roomSockets.get(roomId);
  if (!sockets || sockets.size === 0) return [];
  const byUser = new Map<string, CollabPresenceMember>();
  const now = new Date().toISOString();

  for (const ws of sockets) {
    if (ws.readyState !== WebSocket.OPEN || !ws.userMeta) continue;
    const existing = byUser.get(ws.userMeta.id);
    if (!existing) {
      byUser.set(ws.userMeta.id, {
        userId: ws.userMeta.id,
        name: ws.userMeta.name,
        initials: ws.userMeta.initials,
        color: ws.userMeta.color,
        avatarUrl: ws.userMeta.avatarUrl,
        activeField: ws.activeField ?? null,
        isTyping: Boolean(ws.isTyping),
        lastSeenAt: now,
      });
    } else {
      // Merge across multiple tabs of the same user
      if (!existing.activeField && ws.activeField) {
        existing.activeField = ws.activeField;
      }
      if (ws.isTyping) {
        existing.isTyping = true;
      }
    }
  }
  return Array.from(byUser.values());
}

function broadcastRoomPresence(roomId: string): void {
  const sockets = roomSockets.get(roomId);
  if (!sockets || sockets.size === 0) return;
  const members = buildRoomPresenceList(roomId);
  const payload = JSON.stringify({
    type: 'collab:presence_updated',
    roomId,
    members,
  } satisfies RealtimePushEvent);

  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(payload);
      } catch {
        // Ignore broken pipe
      }
    }
  }
}

function leaveActiveRoom(ws: AuthedSocket): void {
  if (ws.typingTimer) {
    clearTimeout(ws.typingTimer);
    ws.typingTimer = null;
  }
  const prevRoomId = ws.activeRoomId;
  ws.activeRoomId = null;
  ws.activeField = null;
  ws.isTyping = false;
  if (!prevRoomId) return;

  const set = roomSockets.get(prevRoomId);
  if (set) {
    set.delete(ws);
    if (set.size === 0) {
      roomSockets.delete(prevRoomId);
    } else {
      broadcastRoomPresence(prevRoomId);
    }
  }
}

function joinRoomChannel(ws: AuthedSocket, roomId: string): void {
  if (ws.activeRoomId === roomId) {
    broadcastRoomPresence(roomId);
    return;
  }
  leaveActiveRoom(ws);
  ws.activeRoomId = roomId;
  ws.activeField = null;
  ws.isTyping = false;

  let set = roomSockets.get(roomId);
  if (!set) {
    set = new Set<AuthedSocket>();
    roomSockets.set(roomId, set);
  }
  set.add(ws);
  broadcastRoomPresence(roomId);
}

function registerSocketForUser(meta: SocketUserMeta, ws: AuthedSocket): void {
  if (ws.userId && ws.userId !== meta.id) {
    unregisterSocket(ws);
  }
  ws.userId = meta.id;
  ws.userMeta = meta;
  let set = userSockets.get(meta.id);
  if (!set) {
    set = new Set<AuthedSocket>();
    userSockets.set(meta.id, set);
  }
  set.add(ws);
}

function unregisterSocket(ws: AuthedSocket): void {
  leaveActiveRoom(ws);
  const userId = ws.userId;
  if (!userId) return;
  const set = userSockets.get(userId);
  if (set) {
    set.delete(ws);
    if (set.size === 0) {
      userSockets.delete(userId);
    }
  }
  ws.userId = undefined;
  ws.userMeta = undefined;
}

function checkSocketFrameRate(ws: AuthedSocket): boolean {
  const now = Date.now();
  if (!ws.frameWindowStart || now - ws.frameWindowStart > 5000) {
    ws.frameWindowStart = now;
    ws.frameCount = 1;
    return true;
  }
  ws.frameCount = (ws.frameCount || 0) + 1;
  return ws.frameCount <= 45;
}

export function publishRealtimeEvent(userIds: string[], event: RealtimePushEvent): void {
  if (
    event.type === 'collab:room_members_updated' ||
    event.type === 'collab:invite_accepted' ||
    event.type === 'collab:invite_declined'
  ) {
    if ('roomId' in event && typeof event.roomId === 'string') {
      invalidateRoomAccessCache(event.roomId);
    }
  }
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;
  const payload = JSON.stringify(event);

  for (const userId of uniqueIds) {
    const set = userSockets.get(userId);
    if (!set || set.size === 0) continue;
    for (const ws of set) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(payload);
        } catch {
          // Ignore broken pipe; heartbeat/close cleans it up
        }
      }
    }
  }
}

export function broadcastToAllOnlineUsers(
  event: RealtimePushEvent,
  excludeUserId?: string
): void {
  if (userSockets.size === 0) return;
  const payload = JSON.stringify(event);

  for (const [userId, set] of userSockets.entries()) {
    if (excludeUserId && userId === excludeUserId) continue;
    for (const ws of set) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(payload);
        } catch {
          // Ignore broken pipe
        }
      }
    }
  }
}

export function attachRealtimeWebSocketServer(
  httpServer: http.Server,
  getDb: () => Client
): void {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

  registerRealtimePublisher(publishRealtimeEvent, broadcastToAllOnlineUsers);

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const host = request.headers.host || 'localhost:3000';
      const url = new URL(request.url || '/', `http://${host}`);
      if (url.pathname !== '/ws/realtime') {
        return;
      }
      const origin = request.headers.origin;
      if (origin) {
        try {
          const originHost = new URL(origin).host;
          if (originHost !== host) {
            socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
            socket.destroy();
            return;
          }
        } catch {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (rawWs, request) => {
    const ws = rawWs as AuthedSocket;
    ws.isAlive = true;

    const sendConnected = (userId: string) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send(
        JSON.stringify({
          type: 'connected',
          userId,
          timestamp: new Date().toISOString(),
        } satisfies RealtimePushEvent)
      );
    };

    const cookies = parseCookies(request.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME] || '';
    const authHeader = String(request.headers.authorization || '');
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const initialToken = cookieToken || bearerToken;

    let authTimer: NodeJS.Timeout | null = setTimeout(() => {
      if (!ws.userId && ws.readyState === WebSocket.OPEN) {
        ws.close(4401, 'Unauthorized');
      }
    }, 6000);

    if (initialToken) {
      void resolveUserMetaFromToken(getDb(), initialToken).then((meta) => {
        if (meta && ws.readyState === WebSocket.OPEN) {
          if (authTimer) {
            clearTimeout(authTimer);
            authTimer = null;
          }
          registerSocketForUser(meta, ws);
          sendConnected(meta.id);
        } else if (!meta && !ws.userId && ws.readyState === WebSocket.OPEN) {
          ws.close(4401, 'Unauthorized');
        }
      });
    }

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (data) => {
      ws.isAlive = true;
      if (!checkSocketFrameRate(ws)) return;

      try {
        const msg = JSON.parse(String(data)) as {
          type?: string;
          token?: string;
          roomId?: string;
          field?: string | null;
          isTyping?: boolean;
        };
        if (!msg || typeof msg !== 'object') return;

        if (msg.type === 'ping') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'pong' }));
          }
          return;
        }

        if (msg.type === 'auth' && typeof msg.token === 'string') {
          void resolveUserMetaFromToken(getDb(), msg.token).then((meta) => {
            if (authTimer) {
              clearTimeout(authTimer);
              authTimer = null;
            }
            if (!meta) {
              if (!ws.userId && ws.readyState === WebSocket.OPEN) {
                ws.close(4401, 'Unauthorized');
              }
              return;
            }
            if (ws.readyState === WebSocket.OPEN) {
              const alreadyAuthed = ws.userId === meta.id;
              registerSocketForUser(meta, ws);
              if (!alreadyAuthed) {
                sendConnected(meta.id);
              }
            }
          });
          return;
        }

        // All room presence/ephemeral events require authenticated socket
        if (!ws.userId || !ws.userMeta) return;

        if (msg.type === 'room:join' && typeof msg.roomId === 'string') {
          const cleanRoomId = msg.roomId.trim().slice(0, 120);
          if (!cleanRoomId) return;
          void isUserAllowedInRoom(getDb(), cleanRoomId, ws.userId).then((allowed) => {
            if (allowed && ws.readyState === WebSocket.OPEN) {
              joinRoomChannel(ws, cleanRoomId);
            }
          });
          return;
        }

        if (msg.type === 'room:leave') {
          leaveActiveRoom(ws);
          return;
        }

        if (msg.type === 'room:focus' && ws.activeRoomId) {
          const roomId = typeof msg.roomId === 'string' ? msg.roomId.trim() : ws.activeRoomId;
          if (roomId !== ws.activeRoomId) return;
          const nextField =
            typeof msg.field === 'string' && ALLOWED_PRESENCE_FIELDS.has(msg.field)
              ? msg.field
              : null;
          if (ws.activeField !== nextField) {
            ws.activeField = nextField;
            broadcastRoomPresence(ws.activeRoomId);
          }
          return;
        }

        if (msg.type === 'room:typing' && ws.activeRoomId) {
          const roomId = typeof msg.roomId === 'string' ? msg.roomId.trim() : ws.activeRoomId;
          if (roomId !== ws.activeRoomId) return;
          const nextTyping = Boolean(msg.isTyping);

          if (ws.typingTimer) {
            clearTimeout(ws.typingTimer);
            ws.typingTimer = null;
          }

          if (nextTyping) {
            // Auto-expire typing indicator after 4.5s in case client stops without blur
            ws.typingTimer = setTimeout(() => {
              if (ws.isTyping && ws.activeRoomId) {
                ws.isTyping = false;
                broadcastRoomPresence(ws.activeRoomId);
              }
            }, 4500);
          }

          if (ws.isTyping !== nextTyping) {
            ws.isTyping = nextTyping;
            broadcastRoomPresence(ws.activeRoomId);
          }
        }
      } catch {
        // Ignore malformed client frames
      }
    });

    ws.on('close', () => {
      if (authTimer) {
        clearTimeout(authTimer);
        authTimer = null;
      }
      unregisterSocket(ws);
    });

    ws.on('error', () => {
      unregisterSocket(ws);
    });
  });

  const heartbeat = setInterval(() => {
    for (const rawClient of wss.clients) {
      const client = rawClient as AuthedSocket;
      if (client.isAlive === false) {
        unregisterSocket(client);
        client.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.ping();
      } catch {
        // ignore
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
    registerRealtimePublisher(null, null);
  });
}
