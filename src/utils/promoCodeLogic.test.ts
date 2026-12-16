import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountedCLP,
  canRedeemActivationKey,
  canTierUpgradeTo,
  formatCLP,
  formatPromoDurationLabel,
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
  const coachKey = formatRandomKeyFromBytes('activate_plan', 'coach', bytes);
  const plusKey = formatRandomKeyFromBytes('activate_plan', 'plus', bytes);
  const descKey = formatRandomKeyFromBytes('discount', 'plus', bytes);

  assert.ok(proKey.startsWith('PE-PRO-'));
  assert.ok(coachKey.startsWith('PE-COACH-'));
  assert.ok(plusKey.startsWith('PE-PLUS-'));
  assert.ok(descKey.startsWith('PE-DESC-'));
  assert.equal(isValidPromoCodeFormat(proKey), true);
  assert.equal(isValidPromoCodeFormat(coachKey), true);
  assert.equal(isValidPromoCodeFormat(descKey), true);
});

test('validateCreatePromoCodeInput enforces discount range, durationMonths, max uses, and expiration format', () => {
  const okActivate = validateCreatePromoCodeInput({
    kind: 'activate_plan',
    targetTier: 'pro',
    durationMonths: 1,
    maxUses: 5,
    expiresAt: '2027-01-31',
    note: 'Beca UFRO',
  });
  assert.equal(okActivate.valid, true);
  if (okActivate.valid) {
    assert.equal(okActivate.data.discountPercent, null);
    assert.equal(okActivate.data.durationMonths, 1);
    assert.equal(okActivate.data.maxUses, 5);
  }

  const okPermanent = validateCreatePromoCodeInput({
    kind: 'activate_plan',
    targetTier: 'pro',
    durationMonths: null,
  });
  assert.equal(okPermanent.valid, true);
  if (okPermanent.valid) {
    assert.equal(okPermanent.data.durationMonths, null);
  }

  const badDurationZero = validateCreatePromoCodeInput({
    kind: 'activate_plan',
    targetTier: 'pro',
    durationMonths: 0,
  });
  assert.equal(badDurationZero.valid, false);

  const badDurationTooHigh = validateCreatePromoCodeInput({
    kind: 'activate_plan',
    targetTier: 'pro',
    durationMonths: 40,
  });
  assert.equal(badDurationTooHigh.valid, false);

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

test('duration labels and timed activation key redemption rules work accurately', () => {
  assert.equal(formatPromoDurationLabel(null), 'Sin límite');
  assert.equal(formatPromoDurationLabel(1), '1 mes');
  assert.equal(formatPromoDurationLabel(3), '3 meses');

  // Upgrading from free -> pro is always allowed
  assert.equal(
    canRedeemActivationKey({
      currentTier: 'free',
      currentRenewsAt: null,
      targetTier: 'pro',
      durationMonths: 1,
    }),
    true
  );

  // Extending an existing timed PRO plan with another 1-month PRO key is allowed
  assert.equal(
    canRedeemActivationKey({
      currentTier: 'pro',
      currentRenewsAt: '2027-01-15T00:00:00.000Z',
      targetTier: 'pro',
      durationMonths: 1,
    }),
    true
  );

  // Permanent PRO account cannot redeem same-tier key
  assert.equal(
    canRedeemActivationKey({
      currentTier: 'pro',
      currentRenewsAt: null,
      targetTier: 'pro',
      durationMonths: 1,
    }),
    false
  );

  // Downgrade PRO -> PLUS is never allowed
  assert.equal(
    canRedeemActivationKey({
      currentTier: 'pro',
      currentRenewsAt: '2027-01-15T00:00:00.000Z',
      targetTier: 'plus',
      durationMonths: 3,
    }),
    false
  );
});

test('expiration, upgrade rank, and CLP discount math work accurately', () => {
  assert.equal(isPromoCodeExpired(null, '2026-12-12'), false);
  assert.equal(isPromoCodeExpired('2026-12-12', '2026-12-12'), false);
  assert.equal(isPromoCodeExpired('2026-12-11', '2026-12-12'), true);

  assert.equal(canTierUpgradeTo('free', 'plus'), true);
  assert.equal(canTierUpgradeTo('free', 'coach'), true);
  assert.equal(canTierUpgradeTo('free', 'pro'), true);
  assert.equal(canTierUpgradeTo('plus', 'coach'), true);
  assert.equal(canTierUpgradeTo('plus', 'pro'), true);
  assert.equal(canTierUpgradeTo('coach', 'pro'), true);
  assert.equal(canTierUpgradeTo('pro', 'plus'), false);
  assert.equal(canTierUpgradeTo('pro', 'coach'), false);
  assert.equal(canTierUpgradeTo('pro', 'pro'), false);

  assert.equal(calculateDiscountedCLP('plus', 50), 1495);
  assert.equal(calculateDiscountedCLP('coach', 50), 1745);
  assert.equal(calculateDiscountedCLP('pro', 20), 4392);
  assert.ok(formatCLP(1495).includes('1'));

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
