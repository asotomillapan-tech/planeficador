import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountedCLP,
  canTierUpgradeTo,
  formatCLP,
  formatRandomKeyFromBytes,
  getBestActiveDiscountForTier,
  isPromoCodeExpired,
  isValidPromoCodeFormat,
  normalizePromoCode,
  validateCreatePromoCodeInput,
} from './promoCodeLogic.ts';

test('normalizePromoCode and isValidPromoCodeFormat enforce clean uppercase keys', () => {
  assert.equal(normalizePromoCode('  pe-pro-ab12-cd34 '), 'PE-PRO-AB12-CD34');
  assert.equal(isValidPromoCodeFormat('PE-PRO-AB12-CD34'), true);
  assert.equal(isValidPromoCodeFormat('UFRO2026'), true);
  assert.equal(isValidPromoCodeFormat('AB'), false);
  assert.equal(isValidPromoCodeFormat('PE PRO!'), false);
  assert.equal(isValidPromoCodeFormat('-BAD-KEY-'), false);
});

test('formatRandomKeyFromBytes generates prefixed keys using unambiguous alphabet', () => {
  const bytes = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
  const proKey = formatRandomKeyFromBytes('activate_plan', 'pro', bytes);
  const plusKey = formatRandomKeyFromBytes('activate_plan', 'plus', bytes);
  const descKey = formatRandomKeyFromBytes('discount', 'plus', bytes);

  assert.ok(proKey.startsWith('PE-PRO-'));
  assert.ok(plusKey.startsWith('PE-PLUS-'));
  assert.ok(descKey.startsWith('PE-DESC-'));
  assert.equal(isValidPromoCodeFormat(proKey), true);
  assert.equal(isValidPromoCodeFormat(descKey), true);
});

test('validateCreatePromoCodeInput enforces discount range, max uses, and expiration format', () => {
  const okActivate = validateCreatePromoCodeInput({
    kind: 'activate_plan',
    targetTier: 'pro',
    maxUses: 5,
    expiresAt: '2027-01-31',
    note: 'Beca UFRO',
  });
  assert.equal(okActivate.valid, true);
  if (okActivate.valid) {
    assert.equal(okActivate.data.discountPercent, null);
    assert.equal(okActivate.data.maxUses, 5);
  }

  const badDiscount = validateCreatePromoCodeInput({
    kind: 'discount',
    targetTier: 'plus',
    discountPercent: 100,
  });
  assert.equal(badDiscount.valid, false);

  const badExpiry = validateCreatePromoCodeInput({
    kind: 'activate_plan',
    targetTier: 'plus',
    expiresAt: '31/12/2026',
  });
  assert.equal(badExpiry.valid, false);

  const badMaxUses = validateCreatePromoCodeInput({
    kind: 'activate_plan',
    targetTier: 'plus',
    maxUses: 0,
  });
  assert.equal(badMaxUses.valid, false);
});

test('expiration, upgrade rank, and CLP discount math work accurately', () => {
  assert.equal(isPromoCodeExpired(null, '2026-12-12'), false);
  assert.equal(isPromoCodeExpired('2026-12-12', '2026-12-12'), false);
  assert.equal(isPromoCodeExpired('2026-12-11', '2026-12-12'), true);

  assert.equal(canTierUpgradeTo('free', 'plus'), true);
  assert.equal(canTierUpgradeTo('free', 'pro'), true);
  assert.equal(canTierUpgradeTo('plus', 'pro'), true);
  assert.equal(canTierUpgradeTo('pro', 'plus'), false);
  assert.equal(canTierUpgradeTo('pro', 'pro'), false);

  assert.equal(calculateDiscountedCLP('plus', 50), 2495);
  assert.equal(calculateDiscountedCLP('pro', 20), 7992);
  assert.ok(formatCLP(2495).includes('2'));

  const best = getBestActiveDiscountForTier(
    [
      {
        id: '1',
        code: 'PE-DESC-AAAA-1111',
        kind: 'discount',
        targetTier: 'plus',
        discountPercent: 20,
        redeemedAt: '2026-12-12',
      },
      {
        id: '2',
        code: 'PE-DESC-BBBB-2222',
        kind: 'discount',
        targetTier: 'plus',
        discountPercent: 40,
        redeemedAt: '2026-12-12',
      },
    ],
    'plus'
  );
  assert.equal(best?.discountPercent, 40);
});
