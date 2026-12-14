import type { RealtimePushEvent } from '../src/types';

export type RealtimePublisher = (userIds: string[], event: RealtimePushEvent) => void;
export type RealtimeBroadcaster = (
  event: RealtimePushEvent,
  excludeUserId?: string
) => void;

let activePublisher: RealtimePublisher | null = null;
let activeBroadcaster: RealtimeBroadcaster | null = null;

export function registerRealtimePublisher(
  publisher: RealtimePublisher | null,
  broadcaster?: RealtimeBroadcaster | null
): void {
  activePublisher = publisher;
  activeBroadcaster = broadcaster ?? null;
}

export function emitRealtimeEvent(userIds: string[], event: RealtimePushEvent): void {
  if (!activePublisher || !Array.isArray(userIds) || userIds.length === 0) return;
  try {
    activePublisher(userIds, event);
  } catch (err) {
    console.error('Realtime publish error:', err);
  }
}

export function broadcastRealtimeEvent(
  event: RealtimePushEvent,
  excludeUserId?: string
): void {
  if (!activeBroadcaster) return;
  try {
    activeBroadcaster(event, excludeUserId);
  } catch (err) {
    console.error('Realtime broadcast error:', err);
  }
}
