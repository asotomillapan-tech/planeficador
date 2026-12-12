import {
  CurriculumOA,
  GeminiCorrectionResult,
  GeminiRealtimeResult,
  GeminiReviewResult,
  GeminiSuggestionsResult,
  LessonPlan,
  UserRoleMode,
} from '../types';
import { getAuthHeaders } from './authClient';

export type GeminiAction = 'review' | 'suggest' | 'correct';

export async function runGeminiPlanAction(params: {
  action: 'review';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<GeminiReviewResult>;
export async function runGeminiPlanAction(params: {
  action: 'suggest';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<GeminiSuggestionsResult>;
export async function runGeminiPlanAction(params: {
  action: 'correct';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<GeminiCorrectionResult>;
export async function runGeminiPlanAction(params: {
  action: GeminiAction;
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<GeminiReviewResult | GeminiSuggestionsResult | GeminiCorrectionResult> {
  const response = await fetch('/api/gemini/plan', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({
      action: params.action,
      authorized: params.authorized,
      roleMode: params.roleMode,
      plan: params.plan,
      referenceOAs: params.referenceOAs.map((oa) => ({
        code: oa.code,
        level: oa.level,
        eje: oa.eje,
        description: oa.description,
        indicadores: oa.indicadores,
      })),
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : 'No fue posible conectar con el asistente de Google Gemini.'
    );
  }

  return payload.data;
}

export async function runGeminiRealtimeAssist(params: {
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  activeField?: string;
  signal?: AbortSignal;
}): Promise<GeminiRealtimeResult> {
  const response = await fetch('/api/gemini/realtime', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    signal: params.signal,
    body: JSON.stringify({
      authorized: params.authorized,
      roleMode: params.roleMode,
      activeField: params.activeField,
      plan: params.plan,
      referenceOAs: params.referenceOAs.map((oa) => ({
        code: oa.code,
        level: oa.level,
        eje: oa.eje,
        description: oa.description,
        indicadores: oa.indicadores,
      })),
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : 'No se pudo consultar el asistente en tiempo real.'
    );
  }

  return payload.data as GeminiRealtimeResult;
}

export async function runGeminiAutocomplete(params: {
  authorized: boolean;
  roleMode: UserRoleMode;
  fieldName: string;
  fieldLabel: string;
  currentText: string;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  signal?: AbortSignal;
}): Promise<string> {
  const response = await fetch('/api/gemini/autocomplete', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    signal: params.signal,
    body: JSON.stringify({
      authorized: params.authorized,
      roleMode: params.roleMode,
      fieldName: params.fieldName,
      fieldLabel: params.fieldLabel,
      currentText: params.currentText,
      plan: params.plan,
      referenceOAs: params.referenceOAs.map((oa) => ({
        code: oa.code,
        level: oa.level,
        eje: oa.eje,
        description: oa.description,
        indicadores: oa.indicadores,
      })),
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : 'No se pudo obtener la sugerencia de autocompletado.'
    );
  }

  return typeof payload?.data?.completion === 'string' ? payload.data.completion : '';
}


