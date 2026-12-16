import type {
  ProgressShareLinkSummary,
  PublicProgressPortalPayload,
} from '../types';
import { getAuthHeaders } from './authClient';

async function parseJson<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `Error ${res.status}`);
  }
  return payload;
}

export async function listMyProgressLinks(): Promise<ProgressShareLinkSummary[]> {
  const res = await fetch('/api/progress-links', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ links: ProgressShareLinkSummary[] }>(res);
  return data.links ?? [];
}

export async function createProgressShareLink(params: {
  courseId: string;
  studentId: string;
  studentName: string;
  courseName: string;
  includeGrades: boolean;
  includeFitness: boolean;
  includeAttendance: boolean;
  snapshot: {
    attendancePct?: number;
    averageGrade?: number | null;
    grades?: Array<{ title: string; score: number; date: string; category: string }>;
    fitnessRecords?: Array<{
      testId: string;
      phase: string;
      value: number;
      grade: number;
      date: string;
    }>;
    recentWeeklyLoad?: Array<{
      weekLabel: string;
      totalLoad: number;
      avgRpe: number;
      sessionsCount: number;
    }>;
  };
}): Promise<{ link: ProgressShareLinkSummary; portalUrl: string }> {
  const res = await fetch('/api/progress-links', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJson<{ link: ProgressShareLinkSummary; portalUrl: string }>(res);
}

export async function revokeProgressShareLink(token: string): Promise<void> {
  const res = await fetch(`/api/progress-links/${encodeURIComponent(token)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson<{ ok: boolean }>(res);
}

export async function fetchPublicProgressPortal(
  token: string
): Promise<PublicProgressPortalPayload> {
  const res = await fetch(`/api/public/progress/${encodeURIComponent(token)}`, {
    method: 'GET',
  });
  const data = await parseJson<{ portal: PublicProgressPortalPayload }>(res);
  return data.portal;
}
