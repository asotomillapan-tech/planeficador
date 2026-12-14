import type {
  AdminMetricsResponse,
  AnnualUnit,
  CalendarEvent,
  CatalogPlanItem,
  CollabChatMessage,
  CollabRoom,
  Course,
  LessonPlan,
  ReferralSummary,
} from '../types';
import { getAuthHeaders } from './authClient';

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}`);
  }
  return data;
}

// --- COURSES ---
export async function fetchCoursesFromCloud(): Promise<Course[]> {
  const res = await fetch('/api/courses', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ courses: Course[] }>(res);
  return data.courses ?? [];
}

export async function saveCourseToCloud(course: Course): Promise<Course> {
  const res = await fetch(`/api/courses/${encodeURIComponent(course.id)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ course }),
  });
  const data = await parseJson<{ course: Course }>(res);
  return data.course;
}

export async function deleteCourseFromCloud(courseId: string): Promise<void> {
  const res = await fetch(`/api/courses/${encodeURIComponent(courseId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson(res);
}

// --- CALENDAR EVENTS ---
export async function fetchEventsFromCloud(): Promise<CalendarEvent[]> {
  const res = await fetch('/api/events', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ events: CalendarEvent[] }>(res);
  return data.events ?? [];
}

export async function saveEventToCloud(event: CalendarEvent): Promise<CalendarEvent> {
  const res = await fetch(`/api/events/${encodeURIComponent(event.id)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ event }),
  });
  const data = await parseJson<{ event: CalendarEvent }>(res);
  return data.event;
}

export async function deleteEventFromCloud(eventId: string): Promise<void> {
  const res = await fetch(`/api/events/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson(res);
}

// --- ANNUAL UNITS ---
export async function fetchAnnualUnitsFromCloud(): Promise<AnnualUnit[]> {
  const res = await fetch('/api/annual-units', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ units: AnnualUnit[] }>(res);
  return data.units ?? [];
}

export async function saveAnnualUnitToCloud(unit: AnnualUnit): Promise<AnnualUnit> {
  const res = await fetch(`/api/annual-units/${encodeURIComponent(unit.id)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ unit }),
  });
  const data = await parseJson<{ unit: AnnualUnit }>(res);
  return data.unit;
}

export async function deleteAnnualUnitFromCloud(unitId: string): Promise<void> {
  const res = await fetch(`/api/annual-units/${encodeURIComponent(unitId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson(res);
}

// --- COLLABORATIVE ROOMS ---
export async function fetchCollabRoomsFromCloud(): Promise<CollabRoom[]> {
  const res = await fetch('/api/collab/rooms', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ rooms: CollabRoom[] }>(res);
  return data.rooms ?? [];
}

export async function createCollabRoomInCloud(params: {
  title: string;
  plan: LessonPlan;
  collaboratorIds: string[];
}): Promise<{ room: CollabRoom; pendingInvites?: import('../types').CollabInvitation[] }> {
  const res = await fetch('/api/collab/rooms', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJson<{ room: CollabRoom; pendingInvites?: import('../types').CollabInvitation[] }>(res);
}

export async function updateCollabRoomInCloud(
  roomId: string,
  payload: {
    title?: string;
    plan?: LessonPlan;
    changedFields?: Partial<LessonPlan>;
    sectionChanged?: string;
    collaboratorIds?: string[];
  }
): Promise<void> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  await parseJson(res);
}

export async function fetchCollabRoomByIdFromCloud(roomId: string): Promise<CollabRoom> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ room: CollabRoom }>(res);
  return data.room;
}

export async function sendCollabMessageToCloud(
  roomId: string,
  text: string,
  sectionTag?: string,
  replyToId?: string | null
): Promise<CollabChatMessage> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}/messages`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ text, sectionTag, replyToId: replyToId || undefined }),
  });
  const data = await parseJson<{ message: CollabChatMessage }>(res);
  return data.message;
}

export async function togglePinCollabMessageInCloud(
  roomId: string,
  messageId: string
): Promise<{ messageId: string; isPinned: boolean }> {
  const res = await fetch(
    `/api/collab/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}/pin`,
    {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
    }
  );
  return parseJson<{ messageId: string; isPinned: boolean }>(res);
}

export async function toggleReactCollabMessageInCloud(
  roomId: string,
  messageId: string,
  emoji: string
): Promise<{ messageId: string; reactions: Record<string, string[]> }> {
  const res = await fetch(
    `/api/collab/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}/react`,
    {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify({ emoji }),
    }
  );
  return parseJson<{ messageId: string; reactions: Record<string, string[]> }>(res);
}

export async function deleteCollabMessageFromCloud(
  roomId: string,
  messageId: string
): Promise<void> {
  const res = await fetch(
    `/api/collab/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include',
    }
  );
  await parseJson(res);
}

export async function deleteCollabRoomFromCloud(roomId: string): Promise<void> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson(res);
}

// --- REFERRALS ---
export async function fetchMyReferrals(): Promise<ReferralSummary> {
  const res = await fetch('/api/referrals/me', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<ReferralSummary>(res);
}

// --- PUBLIC CATALOG ---
export async function fetchPublicCatalog(params?: {
  q?: string;
  level?: string;
  context?: string;
}): Promise<CatalogPlanItem[]> {
  const qs = new URLSearchParams();
  if (params?.q?.trim()) qs.set('q', params.q.trim());
  if (params?.level && params.level !== 'Todos') qs.set('level', params.level);
  if (params?.context && params.context !== 'todos') qs.set('context', params.context);
  const query = qs.toString();
  const res = await fetch(`/api/public/catalog${query ? `?${query}` : ''}`, {
    method: 'GET',
  });
  const data = await parseJson<{ items: CatalogPlanItem[] }>(res);
  return data.items ?? [];
}

export async function fetchPublicCatalogPlan(planId: string): Promise<CatalogPlanItem> {
  const res = await fetch(`/api/public/catalog/${encodeURIComponent(planId)}`, {
    method: 'GET',
  });
  const data = await parseJson<{ item: CatalogPlanItem }>(res);
  return data.item;
}

// --- PRODUCT TELEMETRY & ADMIN METRICS ---
export function trackProductEvent(eventName: string, meta?: Record<string, unknown>): void {
  fetch('/api/telemetry/event', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ eventName, meta }),
  }).catch(() => {
    // Non-blocking
  });
}

export function reportClientError(params: {
  source: string;
  message: string;
  route?: string;
  stackSnippet?: string;
}): void {
  fetch('/api/telemetry/error', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(params),
  }).catch(() => {
    // Non-blocking
  });
}

export async function fetchAdminMetrics(): Promise<AdminMetricsResponse> {
  const res = await fetch('/api/admin/metrics', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<AdminMetricsResponse>(res);
}
