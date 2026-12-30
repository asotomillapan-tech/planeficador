import type {
  AdminUserSummary,
  AuthBootstrapStatus,
  AuthUser,
  ProfileContextTag,
  SubscriptionTier,
  UserRoleMode,
  WorkContextOption,
} from '../types';

// Keep optional Bearer token in memory while relying primarily on HttpOnly session cookies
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
  const res = await fetch('/api/auth/bootstrap-status', {
    method: 'GET',
    credentials: 'include',
  });
  return parseJsonResponse<AuthBootstrapStatus>(res);
}

export async function fetchCurrentSession(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/api/auth/me?optional=1', {
      method: 'GET',
      headers: getAuthHeaders(),
      credentials: 'include',
    });
    if (res.status === 401) return null;
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { user?: AuthUser | null };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function sendRegistrationVerificationCode(params: {
  email: string;
  name?: string;
}): Promise<{ ok: boolean; codeNotRequired?: boolean; message: string }> {
  const res = await fetch('/api/auth/send-verification-code', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function requestPasswordResetCode(email: string): Promise<{ ok: boolean; message: string }> {
  const res = await fetch('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email }),
  });
  return parseJsonResponse(res);
}

export async function confirmPasswordReset(params: {
  email: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ token: string; user: AuthUser; message: string }> {
  const res = await fetch('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser; message: string }>(res);
  setSessionToken(data.token);
  return data;
}

export async function loginWithEmail(
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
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
  confirmPassword: string;
  roleMode?: 'docente' | 'estudiante';
  verificationCode?: string;
  referralCode?: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser }>(res);
  setSessionToken(data.token);
  return data;
}

export async function completeUserProfile(params: {
  profileContexts?: ProfileContextTag[];
  age?: number | null;
  institution?: string;
  city?: string;
  specialty?: string;
  bio?: string;
  workContext?: WorkContextOption | null;
  clientVolume?: string | null;
  interests?: string[];
  avatarColor?: string;
  avatarUrl?: string | null;
  skip?: boolean;
}): Promise<{ user: AuthUser }> {
  const res = await fetch('/api/auth/complete-profile', {
    method: 'PATCH',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ user: AuthUser }>(res);
}

export async function completeAdminFirstSetup(params: {
  email: string;
  setupToken: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await fetch('/api/auth/admin-setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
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
    credentials: 'include',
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
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ user: AuthUser }>(res);
}

export async function updateMyProfile(params: {
  name: string;
  handle: string;
  roleTitle: string;
  institution: string;
  institutionSubtitle?: string;
  city: string;
  specialty: string;
  bio: string;
  avatarColor: string;
  avatarUrl?: string | null;
  institutionLogoUrl?: string | null;
  institutionAccentColor?: string;
}): Promise<{ user: AuthUser }> {
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ user: AuthUser }>(res);
}

export async function exportMyAccountData(): Promise<Record<string, unknown>> {
  const res = await fetch('/api/auth/account/export', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJsonResponse<Record<string, unknown>>(res);
}

export async function deleteMyAccount(password: string): Promise<{ ok: boolean }> {
  const res = await fetch('/api/auth/account', {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ password }),
  });
  const data = await parseJsonResponse<{ ok: boolean }>(res);
  setSessionToken(null);
  return data;
}

export async function loginWithGoogleCredential(params: {
  credential: string;
  referralCode?: string;
}): Promise<{ token: string; user: AuthUser; isNewUser?: boolean }> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await parseJsonResponse<{ token: string; user: AuthUser; isNewUser?: boolean }>(res);
  setSessionToken(data.token);
  return data;
}

export async function logoutSession(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
    });
  } catch {
    // Ignore network errors when logging out offline so local state cleanup still runs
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
    credentials: 'include',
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
    credentials: 'include',
    body: JSON.stringify(updates),
  });
  return parseJsonResponse(res);
}

export async function deleteAdminUser(userId: string): Promise<{ ok: boolean; id: string }> {
  const res = await fetch(`/api/auth/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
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
    credentials: 'include',
  });
  return parseJsonResponse(res);
}
