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

const AI_CLIENT_CACHE_TTL_MS = 10 * 60 * 1000;
const AI_CLIENT_CACHE_MAX = 60;

interface CachedEntry<T> {
  value: T;
  expiresAt: number;
}

const aiResponseCache = new Map<string, CachedEntry<unknown>>();
const aiInFlight = new Map<string, Promise<unknown>>();

function getClientCache<T>(key: string): T | null {
  const entry = aiResponseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    aiResponseCache.delete(key);
    return null;
  }
  // Refresh LRU order
  aiResponseCache.delete(key);
  aiResponseCache.set(key, entry);
  return entry.value as T;
}

function setClientCache<T>(key: string, value: T): void {
  if (aiResponseCache.has(key)) aiResponseCache.delete(key);
  aiResponseCache.set(key, { value, expiresAt: Date.now() + AI_CLIENT_CACHE_TTL_MS });
  if (aiResponseCache.size > AI_CLIENT_CACHE_MAX) {
    const oldestKey = aiResponseCache.keys().next().value;
    if (oldestKey !== undefined) aiResponseCache.delete(oldestKey);
  }
}

function buildPlanCacheKey(
  kind: string,
  roleMode: UserRoleMode,
  plan: LessonPlan,
  extra = ''
): string {
  return JSON.stringify([
    kind,
    roleMode,
    plan.level || '',
    plan.unidad || '',
    plan.durationMinutes ?? 90,
    plan.studentCount ?? null,
    plan.oaCodes || [],
    plan.objetivoClase || '',
    plan.inicio || '',
    plan.desarrollo || '',
    plan.cierre || '',
    plan.evaluacion || '',
    plan.adaptacionesDUA || '',
    extra,
  ]);
}

function selectRelevantOAs(plan: LessonPlan, referenceOAs: CurriculumOA[]) {
  const selected = referenceOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const compact = (selected.length > 0 ? selected : referenceOAs.slice(0, 3)).slice(0, 4);
  return compact.map((oa) => ({
    code: oa.code,
    level: oa.level,
    eje: oa.eje,
    description: oa.description,
    indicadores: oa.indicadores.slice(0, 3),
  }));
}

export async function runGeminiPlanAction(params: {
  action: 'review';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  signal?: AbortSignal;
}): Promise<GeminiActionResponse<GeminiReviewResult>>;
export async function runGeminiPlanAction(params: {
  action: 'suggest';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  signal?: AbortSignal;
}): Promise<GeminiActionResponse<GeminiSuggestionsResult>>;
export async function runGeminiPlanAction(params: {
  action: 'correct';
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  signal?: AbortSignal;
}): Promise<GeminiActionResponse<GeminiCorrectionResult>>;
export async function runGeminiPlanAction(params: {
  action: GeminiAction;
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  signal?: AbortSignal;
}): Promise<
  GeminiActionResponse<
    GeminiReviewResult | GeminiSuggestionsResult | GeminiCorrectionResult
  >
> {
  const cacheKey = buildPlanCacheKey(`plan:${params.action}`, params.roleMode, params.plan);
  const cached = getClientCache<
    GeminiActionResponse<GeminiReviewResult | GeminiSuggestionsResult | GeminiCorrectionResult>
  >(cacheKey);
  if (cached) {
    return { ...cached, cached: true, tokensCharged: 0 };
  }

  const existing = aiInFlight.get(cacheKey);
  if (existing && !params.signal) {
    return existing as Promise<
      GeminiActionResponse<GeminiReviewResult | GeminiSuggestionsResult | GeminiCorrectionResult>
    >;
  }

  const reqPromise = (async () => {
    const response = await fetch('/api/gemini/plan', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      signal: params.signal,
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

    const result: GeminiActionResponse<
      GeminiReviewResult | GeminiSuggestionsResult | GeminiCorrectionResult
    > = {
      data: payload.data,
      usage: payload.usage as AiTokenUsageSummary | undefined,
      cached: Boolean(payload.cached),
      tokensCharged: typeof payload.tokensCharged === 'number' ? payload.tokensCharged : undefined,
    };
    setClientCache(cacheKey, result);
    return result;
  })();

  if (!params.signal) {
    aiInFlight.set(cacheKey, reqPromise);
  }
  try {
    return await reqPromise;
  } finally {
    if (!params.signal) {
      aiInFlight.delete(cacheKey);
    }
  }
}

export async function runGeminiRealtimeAssist(params: {
  authorized: boolean;
  roleMode: UserRoleMode;
  plan: LessonPlan;
  referenceOAs: CurriculumOA[];
  activeField?: string;
  signal?: AbortSignal;
}): Promise<GeminiActionResponse<GeminiRealtimeResult>> {
  const cacheKey = buildPlanCacheKey(
    'realtime',
    params.roleMode,
    params.plan,
    params.activeField || ''
  );
  const cached = getClientCache<GeminiActionResponse<GeminiRealtimeResult>>(cacheKey);
  if (cached) {
    return { ...cached, cached: true, tokensCharged: 0 };
  }

  const existing = aiInFlight.get(cacheKey);
  if (existing && !params.signal) {
    return existing as Promise<GeminiActionResponse<GeminiRealtimeResult>>;
  }

  const reqPromise = (async () => {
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

    const result: GeminiActionResponse<GeminiRealtimeResult> = {
      data: payload.data as GeminiRealtimeResult,
      usage: payload.usage as AiTokenUsageSummary | undefined,
      cached: Boolean(payload.cached),
      tokensCharged: typeof payload.tokensCharged === 'number' ? payload.tokensCharged : undefined,
    };
    setClientCache(cacheKey, result);
    return result;
  })();

  if (!params.signal) {
    aiInFlight.set(cacheKey, reqPromise);
  }
  try {
    return await reqPromise;
  } finally {
    if (!params.signal) {
      aiInFlight.delete(cacheKey);
    }
  }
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
  const trimmedTail = params.currentText.slice(-900);
  const autoKey = JSON.stringify([
    'ac',
    params.roleMode,
    params.fieldName,
    params.plan.level || '',
    params.plan.unidad || '',
    params.plan.oaCodes || [],
    trimmedTail.slice(-320),
  ]);
  const cached = getClientCache<string>(autoKey);
  if (cached !== null) {
    return cached;
  }

  // Send only compact metadata instead of the entire LessonPlan + full OA catalog
  const compactPlan = {
    level: params.plan.level,
    unidad: params.plan.unidad,
    oaCodes: params.plan.oaCodes,
    durationMinutes: params.plan.durationMinutes,
  };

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
      currentText: trimmedTail,
      plan: compactPlan,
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

  const completion = typeof payload?.data?.completion === 'string' ? payload.data.completion : '';
  if (completion) {
    setClientCache(autoKey, completion);
  }
  return completion;
}
