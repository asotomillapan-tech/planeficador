import type {
  AiTokenUsageSummary,
  AiUsageLogEntry,
  SubscriptionTier,
  UserRoleMode,
} from '../types';

export interface TierAiQuota {
  monthlyTokenLimit: number;
  monthlyRequestLimit: number;
  label: string;
}

export const AI_TIER_QUOTAS: Record<SubscriptionTier, TierAiQuota> = {
  free: {
    monthlyTokenLimit: 0,
    monthlyRequestLimit: 0,
    label: 'Motor Pedagógico Local ilimitado (0 tokens)',
  },
  plus: {
    monthlyTokenLimit: 150_000,
    monthlyRequestLimit: 35,
    label: '150.000 tokens / mes (~35 análisis IA)',
  },
  coach: {
    monthlyTokenLimit: 0,
    monthlyRequestLimit: 0,
    label: 'Plan Entrenador sin IA (gestión deportiva y cancha)',
  },
  pro: {
    monthlyTokenLimit: 500_000,
    monthlyRequestLimit: 120,
    label: '500.000 tokens / mes (~120 análisis IA)',
  },
};

export const AVG_TOKENS_PER_ANALYSIS = 3200;

export function getCurrentMonthKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatTokenCount(tokens: number): string {
  if (!Number.isFinite(tokens) || tokens <= 0) return '0';
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (tokens >= 1_000) {
    return `${Math.round(tokens / 100) / 10}k`.replace(/\.0k$/, 'k');
  }
  return String(Math.round(tokens));
}

export function computeAiTokenSummary(params: {
  tier: SubscriptionTier;
  isAdmin: boolean;
  monthKey: string;
  tokensUsed: number;
  requestsUsed: number;
  cacheHits: number;
  recentLogs?: AiUsageLogEntry[];
}): AiTokenUsageSummary {
  const quota = AI_TIER_QUOTAS[params.tier] ?? AI_TIER_QUOTAS.free;
  const tokensUsed = Math.max(0, Math.round(params.tokensUsed || 0));
  const requestsUsed = Math.max(0, Math.round(params.requestsUsed || 0));
  const cacheHits = Math.max(0, Math.round(params.cacheHits || 0));

  if (params.isAdmin) {
    return {
      monthKey: params.monthKey,
      tier: params.tier,
      isUnlimited: true,
      monthlyTokenLimit: 0,
      tokensUsed,
      tokensRemaining: Number.MAX_SAFE_INTEGER,
      usagePct: 0,
      monthlyRequestLimit: 0,
      requestsUsed,
      requestsRemaining: Number.MAX_SAFE_INTEGER,
      cacheHits,
      estimatedAnalysesLeft: 999,
      canRunAi: true,
      recentLogs: params.recentLogs,
    };
  }

  const tokensRemaining = Math.max(0, quota.monthlyTokenLimit - tokensUsed);
  const requestsRemaining = Math.max(0, quota.monthlyRequestLimit - requestsUsed);
  const tokenPct =
    quota.monthlyTokenLimit > 0
      ? Math.min(100, Math.round((tokensUsed / quota.monthlyTokenLimit) * 100))
      : 100;
  const reqPct =
    quota.monthlyRequestLimit > 0
      ? Math.min(100, Math.round((requestsUsed / quota.monthlyRequestLimit) * 100))
      : 100;
  const usagePct = quota.monthlyTokenLimit === 0 ? 0 : Math.max(tokenPct, reqPct);

  const estimatedByTokens = Math.floor(tokensRemaining / AVG_TOKENS_PER_ANALYSIS);
  const estimatedAnalysesLeft = Math.min(requestsRemaining, Math.max(0, estimatedByTokens));
  const canRunAi =
    quota.monthlyTokenLimit > 0 && tokensRemaining > 0 && requestsRemaining > 0;

  return {
    monthKey: params.monthKey,
    tier: params.tier,
    isUnlimited: false,
    monthlyTokenLimit: quota.monthlyTokenLimit,
    tokensUsed,
    tokensRemaining,
    usagePct,
    monthlyRequestLimit: quota.monthlyRequestLimit,
    requestsUsed,
    requestsRemaining,
    cacheHits,
    estimatedAnalysesLeft,
    canRunAi,
    recentLogs: params.recentLogs,
  };
}

/**
 * Deterministic lightweight FNV-1a 64-bit-like dual hash for caching identical AI requests
 * across identical plan content without relying on Node-only crypto in shared modules.
 */
export function buildAiCacheFingerprint(params: {
  action: string;
  roleMode: UserRoleMode;
  level: string;
  durationMinutes: number;
  unidad: string;
  oaCodes: string[];
  objetivoClase: string;
  inicio: string;
  desarrollo: string;
  cierre: string;
  evaluacion: string;
  adaptacionesDUA: string;
  extra?: string;
}): string {
  const payload = [
    params.action,
    params.roleMode,
    params.level,
    String(params.durationMinutes),
    params.unidad.trim().toLowerCase(),
    [...params.oaCodes].sort().join(','),
    params.objetivoClase.trim(),
    params.inicio.trim(),
    params.desarrollo.trim(),
    params.cierre.trim(),
    params.evaluacion.trim(),
    params.adaptacionesDUA.trim(),
    (params.extra ?? '').trim(),
  ].join('\u001f');

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${params.action}_${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
}
