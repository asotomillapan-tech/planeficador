import type { LessonPlan } from '../types';
import { getAuthHeaders, getSessionToken } from './authClient';

export async function fetchPlansFromTurso(): Promise<LessonPlan[]> {
  if (!getSessionToken()) return [];
  const res = await fetch('/api/plans', {
    method: 'GET',
    headers: getAuthHeaders(),
  });
  const data = (await res.json().catch(() => ({}))) as { plans?: LessonPlan[]; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status} al cargar planificaciones.`);
  }
  return Array.isArray(data.plans) ? data.plans : [];
}

export async function savePlanToTurso(plan: LessonPlan): Promise<LessonPlan> {
  const res = await fetch(`/api/plans/${encodeURIComponent(plan.id)}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ plan }),
  });
  const data = (await res.json().catch(() => ({}))) as { plan?: LessonPlan; error?: string };
  if (!res.ok || !data.plan) {
    throw new Error(data.error || `Error ${res.status} al guardar planificación.`);
  }
  return data.plan;
}

export async function batchSyncPlansToTurso(plans: LessonPlan[]): Promise<LessonPlan[]> {
  const res = await fetch('/api/plans/sync', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ plans }),
  });
  const data = (await res.json().catch(() => ({}))) as { plans?: LessonPlan[]; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Error ${res.status} al sincronizar planificaciones.`);
  }
  return Array.isArray(data.plans) ? data.plans : [];
}

export async function deletePlanFromTurso(planId: string): Promise<void> {
  const res = await fetch(`/api/plans/${encodeURIComponent(planId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || `Error ${res.status} al eliminar planificación.`);
  }
}
