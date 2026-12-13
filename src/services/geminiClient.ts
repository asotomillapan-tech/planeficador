import {
  AiTokenUsageSummary,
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

export interface GeminiActionResponse<T> {
  data: T;
  usage?: AiTokenUsageSummary;
  cached?: boolean;
  tokensCharged?: number;
}

export async function fetchAiTokenUsage(): Promise<AiTokenUsageSummary> {
  const response = await fetch('/api/gemini/usage', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload?.usage) {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : 'No se pudo consultar el saldo de tokens IA.'
    );
  }
  return payload.usage as AiTokenUsageSummary;
}

function selectRelevantOAs(plan: LessonPlan, referenceOAs: CurriculumOA[]) {
  const selected = referenceOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const compact = selected.length > 0 ? selected : referenceOAs.slice(0, 3);
  return compact.map((oa) => ({
    code: oa.code,
    level: oa.level,
    eje: oa.eje,
    description: oa.description,
    indicadores: oa.indicadores,
  }));
}

export async function runGeminiPlanAction(params: {
  action: 'review';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<GeminiActionResponse<GeminiReviewResult>>;
export async function runGeminiPlanAction(params: {
  action: 'suggest';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<GeminiActionResponse<GeminiSuggestionsResult>>;
export async function runGeminiPlanAction(params: {
  action: 'correct';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<GeminiActionResponse<GeminiCorrectionResult>>;
export async function runGeminiPlanAction(params: {
  action: GeminiAction;
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
}): Promise<
  GeminiActionResponse<
    GeminiReviewResult | GeminiSuggestionsResult | GeminiCorrectionResult
  >
> {
  const response = await fetch('/api/gemini/plan', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({
      action: params.action,
      authorized: params.authorized,
      roleMode: params.roleMode,
      plan: params.plan,
      referenceOAs: selectRelevantOAs(params.plan, params.referenceOAs),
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

  return {
    data: payload.data,
    usage: payload.usage as AiTokenUsageSummary | undefined,
    cached: Boolean(payload.cached),
    tokensCharged: typeof payload.tokensCharged === 'number' ? payload.tokensCharged : undefined,
  };
}

export async function runGeminiRealtimeAssist(params: {
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  activeField?: string;
  signal?: AbortSignal;
}): Promise<GeminiActionResponse<GeminiRealtimeResult>> {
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
      referenceOAs: selectRelevantOAs(params.plan, params.referenceOAs),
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

  return {
    data: payload.data as GeminiRealtimeResult,
    usage: payload.usage as AiTokenUsageSummary | undefined,
    cached: Boolean(payload.cached),
    tokensCharged: typeof payload.tokensCharged === 'number' ? payload.tokensCharged : undefined,
  };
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
      referenceOAs: selectRelevantOAs(params.plan, params.referenceOAs),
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
