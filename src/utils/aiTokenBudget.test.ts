import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_TIER_QUOTAS,
  buildAiCacheFingerprint,
  computeAiTokenSummary,
  formatTokenCount,
  getCurrentMonthKey,
} from './aiTokenBudget';

test('getCurrentMonthKey formats UTC year-month cleanly', () => {
  assert.equal(getCurrentMonthKey(new Date('2026-04-15T12:00:00Z')), '2026-04');
  assert.equal(getCurrentMonthKey(new Date('2026-12-01T00:00:00Z')), '2026-12');
});

test('formatTokenCount displays readable token labels', () => {
  assert.equal(formatTokenCount(0), '0');
  assert.equal(formatTokenCount(850), '850');
  assert.equal(formatTokenCount(150000), '150k');
  assert.equal(formatTokenCount(12450), '12.5k');
});

test('computeAiTokenSummary enforces per-tier monthly quotas and admin unlimited access', () => {
  const freeSummary = computeAiTokenSummary({
    tier: 'free',
    isAdmin: false,
    monthKey: '2026-05',
    tokensUsed: 0,
    requestsUsed: 0,
    cacheHits: 0,
  });
  assert.equal(freeSummary.canRunAi, false);
  assert.equal(freeSummary.monthlyTokenLimit, 0);

  const plusFresh = computeAiTokenSummary({
    tier: 'plus',
    isAdmin: false,
    monthKey: '2026-05',
    tokensUsed: 30_000,
    requestsUsed: 10,
    cacheHits: 4,
  });
  assert.equal(plusFresh.canRunAi, true);
  assert.equal(plusFresh.tokensRemaining, AI_TIER_QUOTAS.plus.monthlyTokenLimit - 30_000);
  assert.equal(plusFresh.requestsRemaining, AI_TIER_QUOTAS.plus.monthlyRequestLimit - 10);
  assert.equal(plusFresh.cacheHits, 4);

  const plusExhausted = computeAiTokenSummary({
    tier: 'plus',
    isAdmin: false,
    monthKey: '2026-05',
    tokensUsed: 150_000,
    requestsUsed: 20,
    cacheHits: 2,
  });
  assert.equal(plusExhausted.canRunAi, false);
  assert.equal(plusExhausted.tokensRemaining, 0);

  const adminSummary = computeAiTokenSummary({
    tier: 'free',
    isAdmin: true,
    monthKey: '2026-05',
    tokensUsed: 999_999,
    requestsUsed: 500,
    cacheHits: 10,
  });
  assert.equal(adminSummary.isUnlimited, true);
  assert.equal(adminSummary.canRunAi, true);
});

test('buildAiCacheFingerprint is deterministic and sensitive to content changes', () => {
  const base = {
    action: 'review',
    roleMode: 'docente' as const,
    level: '5° Básico',
    durationMinutes: 90,
    unidad: 'Unidad 1',
    oaCodes: ['EF05 OA 01', 'EF05 OA 11'],
    objetivoClase: 'Aplicar pases en juegos',
    inicio: 'Calentamiento 15 min',
    desarrollo: 'Circuito 60 min',
    cierre: 'Elongación 15 min',
    evaluacion: 'Lista de cotejo',
    adaptacionesDUA: 'Apoyo visual',
  };

  const k1 = buildAiCacheFingerprint(base);
  const k2 = buildAiCacheFingerprint({ ...base, oaCodes: ['EF05 OA 11', 'EF05 OA 01'] });
  const k3 = buildAiCacheFingerprint({ ...base, desarrollo: 'Circuito 50 min' });

  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});
