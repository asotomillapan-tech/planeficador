import type {
  UserFeedbackCategory,
  UserFeedbackItem,
  UserFeedbackStatus,
} from '../types';
import { getAuthHeaders } from './authClient';

async function parseJson<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `Error ${res.status}`);
  }
  return payload;
}

export async function submitUserFeedback(params: {
  category: UserFeedbackCategory;
  section: string;
  subject: string;
  description: string;
  pagePath: string;
}): Promise<UserFeedbackItem> {
  const res = await fetch('/api/feedback', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await parseJson<{ item: UserFeedbackItem }>(res);
  return data.item;
}

export async function fetchMyFeedback(): Promise<UserFeedbackItem[]> {
  const res = await fetch('/api/feedback/mine', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ items: UserFeedbackItem[] }>(res);
  return data.items ?? [];
}

export async function fetchAdminFeedback(): Promise<UserFeedbackItem[]> {
  const res = await fetch('/api/admin/feedback', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ items: UserFeedbackItem[] }>(res);
  return data.items ?? [];
}

export async function updateAdminFeedback(
  feedbackId: string,
  updates: { status?: UserFeedbackStatus; adminNote?: string }
): Promise<UserFeedbackItem> {
  const res = await fetch(`/api/admin/feedback/${encodeURIComponent(feedbackId)}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(updates),
  });
  const data = await parseJson<{ item: UserFeedbackItem }>(res);
  return data.item;
}

export async function deleteAdminFeedback(feedbackId: string): Promise<void> {
  const res = await fetch(`/api/admin/feedback/${encodeURIComponent(feedbackId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson(res);
}
