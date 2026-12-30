import type { AnnualUnit, CalendarEvent, Course, LessonPlan } from '../types.ts';
import { stripSensitiveHealthForLocalCache } from './studentPrivacyLogic.ts';

export type OfflineMutation =
  | { id: string; kind: 'save_plan'; entityId: string; payload: LessonPlan; label?: string; queuedAt: string }
  | { id: string; kind: 'delete_plan'; entityId: string; label?: string; queuedAt: string }
  | { id: string; kind: 'save_course'; entityId: string; payload: Course; label?: string; queuedAt: string }
  | { id: string; kind: 'delete_course'; entityId: string; label?: string; queuedAt: string }
  | { id: string; kind: 'save_event'; entityId: string; payload: CalendarEvent; label?: string; queuedAt: string }
  | { id: string; kind: 'delete_event'; entityId: string; label?: string; queuedAt: string }
  | { id: string; kind: 'save_unit'; entityId: string; payload: AnnualUnit; label?: string; queuedAt: string }
  | { id: string; kind: 'delete_unit'; entityId: string; label?: string; queuedAt: string }
  | {
      id: string;
      kind: 'save_collab_plan';
      entityId: string;
      payload: {
        title: string;
        plan: LessonPlan;
        changedFields: Partial<LessonPlan>;
        sectionChanged?: string;
      };
      label?: string;
      queuedAt: string;
    };

export const OFFLINE_QUEUE_STORAGE_KEY = 'planeficador_offline_queue_v1';

function getEntityFamily(
  kind: OfflineMutation['kind']
): 'plan' | 'course' | 'event' | 'unit' | 'collab_plan' {
  if (kind === 'save_collab_plan') return 'collab_plan';
  if (kind.endsWith('plan')) return 'plan';
  if (kind.endsWith('course')) return 'course';
  if (kind.endsWith('event')) return 'event';
  return 'unit';
}

export function describeOfflineMutation(item: OfflineMutation): string {
  if (item.label) return item.label;
  switch (item.kind) {
    case 'save_plan':
      return `Planificación: ${item.payload.title || 'Sin título'}`;
    case 'delete_plan':
      return 'Eliminar planificación';
    case 'save_course':
      return `Curso / Asistencia / Notas: ${item.payload.name || 'Curso'}`;
    case 'delete_course':
      return 'Eliminar curso';
    case 'save_event':
      return `Evento de agenda: ${item.payload.title || 'Evento'}`;
    case 'delete_event':
      return 'Eliminar evento';
    case 'save_unit':
      return `Unidad anual: ${item.payload.title || 'Unidad'}`;
    case 'delete_unit':
      return 'Eliminar unidad anual';
    case 'save_collab_plan':
      return `Sala colaborativa: ${item.payload.title || 'Edición en sala'}`;
  }
}

/**
 * Adds a mutation to the queue while coalescing previous operations on the same
 * entity so reconnecting replays only the latest state cleanly.
 * For `save_collab_plan`, merges `changedFields` so field-level edits are preserved.
 */
export function enqueueOfflineMutation(
  queue: OfflineMutation[],
  incoming: OfflineMutation
): OfflineMutation[] {
  const family = getEntityFamily(incoming.kind);
  let mergedIncoming = incoming;

  if (incoming.kind === 'save_collab_plan') {
    const existing = queue.find(
      (item): item is Extract<OfflineMutation, { kind: 'save_collab_plan' }> =>
        item.kind === 'save_collab_plan' && item.entityId === incoming.entityId
    );
    if (existing) {
      mergedIncoming = {
        ...incoming,
        payload: {
          ...incoming.payload,
          changedFields: {
            ...existing.payload.changedFields,
            ...incoming.payload.changedFields,
          },
        },
      };
    }
  }

  const filtered = queue.filter(
    (item) => !(getEntityFamily(item.kind) === family && item.entityId === incoming.entityId)
  );
  return [...filtered, mergedIncoming].slice(-120);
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
      // Strip sensitive student health profiles before persisting offline queue to localStorage (Ley 21.719)
      const sanitizedQueue = queue.map((item) => {
        if (item.kind !== 'save_course') return item;
        const [cleanCourse] = stripSensitiveHealthForLocalCache([item.payload]);
        return { ...item, payload: cleanCourse ?? item.payload };
      });
      storage.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(sanitizedQueue));
    }
  } catch {
    // Ignore storage quota errors
  }
}
