import type {
  AdminUserSummary,
  AuthBootstrapStatus,
  AuthUser,
  SubscriptionTier,
  UserRoleMode,
} from '../types';

// Keep session token strictly in JS memory (never localStorage or sessionStorage)
let memorySessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  memorySessionToken = token;
}

export function getSessionToken(): string | null {
  return memorySessionToken;
}

export function getAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...extra,
  };
  if (memorySessionToken) {
    headers.Authorization = `Bearer ${memorySessionToken}`;
  }
  return headers;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) {
    const err = new Error(payload.error || `Error ${res.status}`) as Error & { code?: string };
    err.code = payload.code;
    throw err;
  }
  return payload;
}

export async function fetchBootstrapStatus(): Promise<AuthBootstrapStatus> {
  const res = await fetch('/api/auth/bootstrap-status', { method: 'GET' });
  return parseJsonResponse<AuthBootstrapStatus>(res);
}

export async function loginWithEmail(
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser }>(res);
  setSessionToken(data.token);
  return data;
}

export async function registerWithUfroEmail(params: {
  name: string;
  email: string;
  password: string;
  roleMode: 'docente' | 'estudiante';
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser }>(res);
  setSessionToken(data.token);
  return data;
}

export async function completeAdminFirstSetup(params: {
  email: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/admin-setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser }>(res);
  setSessionToken(data.token);
  return data;
}

export async function rotatePassword(params: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/change-password', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser }>(res);
  setSessionToken(data.token);
  return data;
}

export async function updateUserPreferences(params: {
  subscriptionTier?: SubscriptionTier;
  roleMode?: UserRoleMode;
}): Promise<{ user: AuthUser }> {
  const res = await fetch('/api/auth/preferences', {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ user: AuthUser }>(res);
}

export async function updateMyProfile(params: {
  name: string;
  handle: string;
  roleTitle: string;
  institution: string;
  city: string;
  specialty: string;
  bio: string;
  avatarColor: string;
}): Promise<{ user: AuthUser }> {
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ user: AuthUser }>(res);
}

export async function logoutSession(): Promise<void> {
  try {
    if (memorySessionToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: getAuthHeaders(),
      });
    }
  } finally {
    setSessionToken(null);
  }
}

export async function fetchAdminUsers(): Promise<{
  users: AdminUserSummary[];
  storageEngine: 'turso' | 'local-sqlite';
}> {
  const res = await fetch('/api/auth/admin/users', {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  return parseJsonResponse(res);
}

export async function patchAdminUser(
  userId: string,
  updates: { subscriptionTier?: SubscriptionTier; roleMode?: UserRoleMode }
): Promise<{ ok: boolean; id: string; subscriptionTier: SubscriptionTier; roleMode: UserRoleMode }> {
  const res = await fetch(`/api/auth/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    body: JSON.stringify(updates),
  });
  return parseJsonResponse(res);
}

export async function deleteAdminUser(userId: string): Promise<{ ok: boolean; id: string }> {
  const res = await fetch(`/api/auth/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  return parseJsonResponse(res);
}

export async function cleanupAdminTestUsers(): Promise<{
  ok: boolean;
  deletedCount: number;
  deletedEmails: string[];
}> {
  const res = await fetch('/api/auth/admin/users/cleanup-test', {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  return parseJsonResponse(res);
}
