import type {
  CollabChatMessage,
  CollabPresenceMember,
  CollabRoom,
  FeedComment,
  FeedPost,
  LessonPlan,
} from '../types';
import { getDisplayFirstName } from './socialLogic';

export const COLLAB_PATCHABLE_FIELDS = [
  'title',
  'unidad',
  'level',
  'subject',
  'oaCodes',
  'oaText',
  'durationMinutes',
  'studentCount',
  'inicioMinutes',
  'desarrolloMinutes',
  'cierreMinutes',
  'objetivoClase',
  'aptitudesHabilidades',
  'actitudes',
  'inicio',
  'desarrollo',
  'cierre',
  'evaluacion',
  'instrumentoEvaluacion',
  'recursos',
  'adaptacionesDUA',
  'trainingSpec',
] as const;

export type CollabPatchableField = (typeof COLLAB_PATCHABLE_FIELDS)[number];

/**
 * Merges a remote field-level plan patch into a local collaborative room
 * without overwriting the field the local user is currently typing in.
 */
export function applyRemoteCollabPlanPatch(params: {
  room: CollabRoom;
  patch: Partial<LessonPlan>;
  title?: string;
  sectionChanged?: string;
  actorName: string;
  updatedAt: string;
  locallyFocusedField?: string | null;
  pendingLocalFields?: ReadonlySet<string>;
}): CollabRoom {
  const {
    room,
    patch,
    title,
    sectionChanged,
    actorName,
    updatedAt,
    locallyFocusedField,
    pendingLocalFields,
  } = params;

  const nextPlan: LessonPlan = { ...room.plan };
  let appliedAny = false;

  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (locallyFocusedField && key === locallyFocusedField) continue;
    if (pendingLocalFields && pendingLocalFields.has(key)) continue;
    (nextPlan as unknown as Record<string, unknown>)[key] = value;
    appliedAny = true;
  }

  return {
    ...room,
    title: title ?? room.title,
    plan: appliedAny ? nextPlan : room.plan,
    updatedAt: updatedAt || room.updatedAt,
    lastActivity: sectionChanged
      ? `${getDisplayFirstName(actorName)} editó ${sectionChanged}`
      : `${getDisplayFirstName(actorName)} actualizó la planificación`,
  };
}

/**
 * Merges a full remote LessonPlan snapshot (e.g. from HTTP /live polling on Cloudflare Workers)
 * into a local LessonPlan while preserving the field currently focused by the user and any
 * local fields whose debounced/in-flight PUT has not settled yet.
 */
export function mergeRemoteCollabPlanSnapshot(params: {
  localPlan: LessonPlan;
  remotePlan: LessonPlan;
  locallyFocusedField?: string | null;
  pendingLocalFields?: ReadonlySet<string>;
}): LessonPlan {
  const { localPlan, remotePlan, locallyFocusedField, pendingLocalFields } = params;
  const merged: Record<string, unknown> = {
    ...(remotePlan as unknown as Record<string, unknown>),
  };
  const localRecord = localPlan as unknown as Record<string, unknown>;

  if (locallyFocusedField && locallyFocusedField in localRecord) {
    merged[locallyFocusedField] = localRecord[locallyFocusedField];
  }
  if (pendingLocalFields) {
    for (const key of pendingLocalFields) {
      if (key in localRecord) {
        merged[key] = localRecord[key];
      }
    }
  }
  return merged as unknown as LessonPlan;
}

/**
 * Idempotently appends or replaces a real-time chat message in a collaborative room,
 * matching pending optimistic (`tmp-*`) messages from the same sender and text.
 */
export function mergeRealtimeCollabMessage(
  messages: CollabChatMessage[],
  incoming: CollabChatMessage
): CollabChatMessage[] {
  if (messages.some((m) => m.id === incoming.id)) {
    return messages.map((m) => (m.id === incoming.id ? incoming : m));
  }

  // Replace matching optimistic message from same sender to avoid duplicates
  const tmpIndex = messages.findIndex(
    (m) =>
      m.id.startsWith('tmp-') &&
      m.senderId === incoming.senderId &&
      m.text.trim() === incoming.text.trim()
  );
  if (tmpIndex >= 0) {
    return messages.map((m, idx) => (idx === tmpIndex ? incoming : m));
  }

  return [...messages, incoming];
}

/**
 * Idempotently prepends a new live FeedPost without creating duplicates.
 */
export function mergeRealtimeFeedPost(posts: FeedPost[], incoming: FeedPost): FeedPost[] {
  if (posts.some((p) => p.id === incoming.id)) {
    return posts.map((p) => (p.id === incoming.id ? { ...p, ...incoming } : p));
  }
  return [incoming, ...posts];
}

/**
 * Idempotently adds a live FeedComment to a post, reconciling optimistic comments (`tmp-cmt-*`).
 */
export function mergeRealtimeFeedComment(
  posts: FeedPost[],
  postId: string,
  incoming: FeedComment
): FeedPost[] {
  return posts.map((post) => {
    if (post.id !== postId) return post;
    if (post.comments.some((c) => c.id === incoming.id)) {
      return post;
    }
    const tmpIdx = post.comments.findIndex(
      (c) =>
        c.id.startsWith('tmp-cmt-') &&
        c.authorId === incoming.authorId &&
        c.text.trim() === incoming.text.trim()
    );
    if (tmpIdx >= 0) {
      return {
        ...post,
        comments: post.comments.map((c, idx) => (idx === tmpIdx ? incoming : c)),
      };
    }
    return {
      ...post,
      comments: [...post.comments, incoming],
    };
  });
}

/**
 * Returns other active peers in the room (excluding current user).
 */
export function getRemotePresencePeers(
  members: CollabPresenceMember[] | null | undefined,
  currentUserId: string
): CollabPresenceMember[] {
  if (!Array.isArray(members)) return [];
  return members.filter((m) => m && m.userId !== currentUserId);
}

/**
 * Formats a concise Spanish indicator for colleagues typing in chat.
 */
export function formatTypingUsersLabel(typingPeers: CollabPresenceMember[]): string {
  if (!Array.isArray(typingPeers) || typingPeers.length === 0) return '';
  if (typingPeers.length === 1) {
    return `${getDisplayFirstName(typingPeers[0].name)} está escribiendo...`;
  }
  if (typingPeers.length === 2) {
    return `${getDisplayFirstName(typingPeers[0].name)} y ${getDisplayFirstName(
      typingPeers[1].name
    )} están escribiendo...`;
  }
  return `${getDisplayFirstName(typingPeers[0].name)} y ${typingPeers.length - 1} más están escribiendo...`;
}
