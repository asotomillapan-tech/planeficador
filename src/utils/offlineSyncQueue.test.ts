import assert from 'node:assert/strict';
import test from 'node:test';
import {
  dequeueOfflineMutation,
  enqueueOfflineMutation,
  type OfflineMutation,
} from './offlineSyncQueue.ts';
import type { CalendarEvent } from '../types.ts';

const baseEvent: CalendarEvent = {
  id: 'ev-1',
  title: 'Test Cooper 6° Básico',
  date: '2026-05-12',
  startTime: '09:00',
  endTime: '10:30',
  type: 'examen',
  notes: '',
  reminderDaysBefore: 2,
};

test('enqueueOfflineMutation coalesces duplicate mutations for the same entity', () => {
  let queue: OfflineMutation[] = [];
  queue = enqueueOfflineMutation(queue, {
    id: 'm1',
    kind: 'save_event',
    entityId: 'ev-1',
    payload: baseEvent,
    queuedAt: '2026-05-01T10:00:00Z',
  });
  queue = enqueueOfflineMutation(queue, {
    id: 'm2',
    kind: 'save_event',
    entityId: 'ev-1',
    payload: { ...baseEvent, title: 'Test Navette 6° Básico' },
    queuedAt: '2026-05-01T10:01:00Z',
  });

  assert.equal(queue.length, 1);
  assert.equal(queue[0].id, 'm2');
  assert.equal(queue[0].kind, 'save_event');
  if (queue[0].kind === 'save_event') {
    assert.equal(queue[0].payload.title, 'Test Navette 6° Básico');
  }

  // Subsequent delete replaces previous save for same entity
  queue = enqueueOfflineMutation(queue, {
    id: 'm3',
    kind: 'delete_event',
    entityId: 'ev-1',
    queuedAt: '2026-05-01T10:02:00Z',
  });
  assert.equal(queue.length, 1);
  assert.equal(queue[0].kind, 'delete_event');

  queue = dequeueOfflineMutation(queue, 'm3');
  assert.equal(queue.length, 0);
});
