import type { AnnualUnit, CalendarEvent, Course, LessonPlan } from '../types.ts';

export type OfflineMutation =
  | { id: string; kind: 'save_plan'; entityId: string; payload: LessonPlan; queuedAt: string }
  | { id: string; kind: 'delete_plan'; entityId: string; queuedAt: string }
  | { id: string; kind: 'save_course'; entityId: string; payload: Course; queuedAt: string }
  | { id: string; kind: 'delete_course'; entityId: string; queuedAt: string }
  | { id: string; kind: 'save_event'; entityId: string; payload: CalendarEvent; queuedAt: string }
  | { id: string; kind: 'delete_event'; entityId: string; queuedAt: string }
  | { id: string; kind: 'save_unit'; entityId: string; payload: AnnualUnit; queuedAt: string }
  | { id: string; kind: 'delete_unit'; entityId: string; queuedAt: string };

export const OFFLINE_QUEUE_STORAGE_KEY = 'planeficador_offline_queue_v1';

function getEntityFamily(kind: OfflineMutation['kind']): 'plan' | 'course' | 'event' | 'unit' {
  if (kind.endsWith('plan')) return 'plan';
  if (kind.endsWith('course')) return 'course';
  if (kind.endsWith('event')) return 'event';
  return 'unit';
}

/**
 * Adds a mutation to the queue while coalescing previous operations on the same
 * entity so reconnecting replays only the latest state cleanly.
 */
export function enqueueOfflineMutation(
  queue: OfflineMutation[],
  incoming: OfflineMutation
): OfflineMutation[] {
  const family = getEntityFamily(incoming.kind);
  const filtered = queue.filter(
    (item) => !(getEntityFamily(item.kind) === family && item.entityId === incoming.entityId)
  );
  return [...filtered, incoming].slice(-120);
}

export function dequeueOfflineMutation(
  queue: OfflineMutation[],
  mutationId: string
): OfflineMutation[] {
  return queue.filter((item) => item.id !== mutationId);
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadOfflineQueue(
  storage: Pick<Storage, 'getItem'> | null = getSafeStorage()
): OfflineMutation[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineMutation[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(
  queue: OfflineMutation[],
  storage: Pick<Storage, 'setItem' | 'removeItem'> | null = getSafeStorage()
): void {
  if (!storage) return;
  try {
    if (queue.length === 0) {
      storage.removeItem(OFFLINE_QUEUE_STORAGE_KEY);
    } else {
      storage.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(queue));
    }
  } catch {
    // Ignore storage quota errors
  }
}
