import type {
  AdminMetricsResponse,
  AnnualUnit,
  CalendarEvent,
  CatalogPlanItem,
  CollabChatMessage,
  CollabPlanVersion,
  CollabRoom,
  CollabSectionComment,
  CollabSectionKey,
  Course,
  FeedPost,
  FollowUserSummary,
  FriendConnection,
  LessonPlan,
  NotificationsSnapshot,
  PlanCollection,
  ReferralSummary,
} from '../types';
import { getAuthHeaders } from './authClient';

export interface WorkspaceBootstrapPayload {
  plans: LessonPlan[];
  courses: Course[];
  events: CalendarEvent[];
  annualUnits: AnnualUnit[];
  collabRooms: CollabRoom[];
  collections: PlanCollection[];
  notificationsSnapshot: NotificationsSnapshot;
  friends: FriendConnection[];
  follows: {
    followingIds: string[];
    following: FollowUserSummary[];
    followers: FollowUserSummary[];
  };
  feedPosts: FeedPost[];
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status}`);
  }
  return data;
}

// --- UNIFIED WORKSPACE BOOTSTRAP ---
export async function fetchWorkspaceBootstrap(): Promise<WorkspaceBootstrapPayload> {
  const res = await fetch('/api/workspace/bootstrap', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<WorkspaceBootstrapPayload>(res);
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
    createSnapshot?: boolean;
    snapshotLabel?: string;
  }
): Promise<{ ok: boolean; id: string; updatedAt?: string }> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return parseJson<{ ok: boolean; id: string; updatedAt?: string }>(res);
}

// --- COLLABORATIVE VERSION HISTORY ---
export async function fetchCollabVersionsFromCloud(roomId: string): Promise<CollabPlanVersion[]> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}/versions`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ versions: CollabPlanVersion[] }>(res);
  return data.versions ?? [];
}

export async function createCollabVersionInCloud(
  roomId: string,
  payload: { label: string; sectionChanged?: string; plan?: LessonPlan }
): Promise<CollabPlanVersion> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}/versions`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ version: CollabPlanVersion }>(res);
  return data.version;
}

export async function restoreCollabVersionInCloud(
  roomId: string,
  versionId: string
): Promise<{ plan: LessonPlan; safetyVersion: CollabPlanVersion; updatedAt: string }> {
  const res = await fetch(
    `/api/collab/rooms/${encodeURIComponent(roomId)}/versions/${encodeURIComponent(versionId)}/restore`,
    {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
    }
  );
  return parseJson<{ plan: LessonPlan; safetyVersion: CollabPlanVersion; updatedAt: string }>(res);
}

// --- COLLABORATIVE INLINE SECTION COMMENTS ---
export async function fetchCollabSectionCommentsFromCloud(
  roomId: string
): Promise<CollabSectionComment[]> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}/comments`, {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ comments: CollabSectionComment[] }>(res);
  return data.comments ?? [];
}

export async function createCollabSectionCommentInCloud(
  roomId: string,
  sectionKey: CollabSectionKey,
  text: string
): Promise<CollabSectionComment> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}/comments`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ sectionKey, text }),
  });
  const data = await parseJson<{ comment: CollabSectionComment }>(res);
  return data.comment;
}

export async function toggleResolveCollabSectionCommentInCloud(
  roomId: string,
  commentId: string,
  resolved: boolean
): Promise<CollabSectionComment> {
  const res = await fetch(
    `/api/collab/rooms/${encodeURIComponent(roomId)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: 'PATCH',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify({ resolved }),
    }
  );
  const data = await parseJson<{ comment: CollabSectionComment }>(res);
  return data.comment;
}

export async function deleteCollabSectionCommentFromCloud(
  roomId: string,
  commentId: string
): Promise<void> {
  const res = await fetch(
    `/api/collab/rooms/${encodeURIComponent(roomId)}/comments/${encodeURIComponent(commentId)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include',
    }
  );
  await parseJson(res);
}

// --- SHARED DEPARTMENT COLLECTIONS ---
export async function fetchCollectionsFromCloud(): Promise<PlanCollection[]> {
  const res = await fetch('/api/collections', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ collections: PlanCollection[] }>(res);
  return data.collections ?? [];
}

export async function createCollectionInCloud(payload: {
  name: string;
  description?: string;
  department?: string;
  levelScope?: string;
  semester?: string;
  color?: string;
  planIds?: string[];
  roomIds?: string[];
  sharedWithIds?: string[];
}): Promise<PlanCollection> {
  const res = await fetch('/api/collections', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ collection: PlanCollection }>(res);
  return data.collection;
}

export async function updateCollectionInCloud(
  collectionId: string,
  payload: Partial<{
    name: string;
    description: string;
    department: string;
    levelScope: string;
    semester: string;
    color: string;
    planIds: string[];
    roomIds: string[];
    sharedWithIds: string[];
  }>
): Promise<PlanCollection> {
  const res = await fetch(`/api/collections/${encodeURIComponent(collectionId)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await parseJson<{ collection: PlanCollection }>(res);
  return data.collection;
}

export async function deleteCollectionFromCloud(collectionId: string): Promise<void> {
  const res = await fetch(`/api/collections/${encodeURIComponent(collectionId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson(res);
}

export async function cloneCollectionPlansFromCloud(collectionId: string): Promise<LessonPlan[]> {
  const res = await fetch(`/api/collections/${encodeURIComponent(collectionId)}/clone`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ clonedPlans: LessonPlan[] }>(res);
  return data.clonedPlans ?? [];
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

export interface CollabRoomLiveSyncResponse {
  unchanged: boolean;
  updatedAt: string;
  lastActivity: string;
  presence: Array<{
    userId: string;
    name: string;
    initials: string;
    color: string;
    avatarUrl?: string | null;
    activeField?: string | null;
    isTyping: boolean;
    lastSeenAt: string;
  }>;
  messages?: CollabChatMessage[];
  comments?: CollabSectionComment[];
  versions?: CollabPlanVersion[];
  plan?: LessonPlan;
  collaboratorIds?: string[];
  title?: string;
}

export async function fetchCollabRoomLiveFromCloud(
  roomId: string,
  options?: { since?: string; includePlan?: boolean; signal?: AbortSignal }
): Promise<CollabRoomLiveSyncResponse> {
  const qs = new URLSearchParams();
  if (options?.since) qs.set('since', options.since);
  if (options?.includePlan === false) qs.set('includePlan', '0');
  const query = qs.toString();
  const res = await fetch(
    `/api/collab/rooms/${encodeURIComponent(roomId)}/live${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      headers: getAuthHeaders(),
      credentials: 'include',
      signal: options?.signal,
    }
  );
  return parseJson<CollabRoomLiveSyncResponse>(res);
}

export async function sendCollabRoomPresenceToCloud(
  roomId: string,
  payload: { isTyping?: boolean; activeField?: string | null; leaving?: boolean }
): Promise<{
  presence: CollabRoomLiveSyncResponse['presence'];
}> {
  const res = await fetch(`/api/collab/rooms/${encodeURIComponent(roomId)}/presence`, {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  return parseJson<{ presence: CollabRoomLiveSyncResponse['presence'] }>(res);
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
