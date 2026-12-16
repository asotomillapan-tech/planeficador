import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMercadoPagoPreapprovalPayload,
  buildMercadoPagoSignatureManifest,
  computeCheckoutQuote,
  computeLaunchSavingsPercent,
  computeNextMonthlyRenewalISO,
  formatExactCLP,
  isSubscriptionExpired,
  mapMercadoPagoPreapprovalStatus,
  mapMercadoPagoStatus,
  parseMercadoPagoSignatureHeader,
  sanitizeTransferReferenceNote,
  validateCheckoutTarget,
} from './paymentLogic.ts';

test('Beta pricing and checkout quote calculate $2.490 Plus, $2.990 Coach, $4.990 Pro, and promo discounts accurately', () => {
  assert.equal(computeLaunchSavingsPercent('plus'), 50);
  assert.equal(computeLaunchSavingsPercent('coach'), 50);
  assert.equal(computeLaunchSavingsPercent('pro'), 50);

  const plusQuote = computeCheckoutQuote({ targetTier: 'plus' });
  assert.equal(plusQuote.launchMonthlyCLP, 2490);
  assert.equal(plusQuote.regularMonthlyCLP, 4990);
  assert.equal(plusQuote.finalAmountCLP, 2490);

  const coachQuote = computeCheckoutQuote({ targetTier: 'coach' });
  assert.equal(coachQuote.launchMonthlyCLP, 2990);
  assert.equal(coachQuote.regularMonthlyCLP, 5990);
  assert.equal(coachQuote.finalAmountCLP, 2990);

  const proQuote = computeCheckoutQuote({
    targetTier: 'pro',
    promoDiscountPercent: 20,
    promoDiscountCode: 'PE-DESC-TEST-2026',
  });
  assert.equal(proQuote.launchMonthlyCLP, 4990);
  assert.equal(proQuote.finalAmountCLP, 3992);
  assert.equal(proQuote.promoDiscountCode, 'PE-DESC-TEST-2026');

  const annualPlus = computeCheckoutQuote({ targetTier: 'plus', billingCycle: 'annual' });
  assert.equal(annualPlus.billingCycle, 'annual');
  assert.equal(annualPlus.billingMonths, 12);
  assert.equal(annualPlus.finalAmountCLP, 24900);

  const annualCoach = computeCheckoutQuote({ targetTier: 'coach', billingCycle: 'annual' });
  assert.equal(annualCoach.finalAmountCLP, 29900);

  const annualPro = computeCheckoutQuote({ targetTier: 'pro', billingCycle: 'annual' });
  assert.equal(annualPro.finalAmountCLP, 49900);

  assert.ok(formatExactCLP(2490).includes('2'));
});

test('validateCheckoutTarget enforces upgrade-only paid plan checkout including Coach', () => {
  assert.deepEqual(validateCheckoutTarget('free', 'plus'), { valid: true, targetTier: 'plus' });
  assert.deepEqual(validateCheckoutTarget('free', 'coach'), { valid: true, targetTier: 'coach' });
  assert.deepEqual(validateCheckoutTarget('free', 'pro'), { valid: true, targetTier: 'pro' });
  assert.deepEqual(validateCheckoutTarget('plus', 'pro'), { valid: true, targetTier: 'pro' });
  assert.deepEqual(validateCheckoutTarget('coach', 'pro'), { valid: true, targetTier: 'pro' });
  assert.equal(validateCheckoutTarget('plus', 'plus').valid, false);
  assert.equal(validateCheckoutTarget('pro', 'coach').valid, false);
  assert.equal(validateCheckoutTarget('pro', 'plus').valid, false);
  assert.equal(validateCheckoutTarget('free', 'enterprise').valid, false);
});

test('buildMercadoPagoPreapprovalPayload configures monthly and annual recurring CLP billing', () => {
  const payload = buildMercadoPagoPreapprovalPayload({
    targetTier: 'coach',
    externalReference: 'SUB-COACH-ABC123',
    payerEmail: 'entrenador@club.cl',
    monthlyAmountCLP: 2990,
    backUrl: 'https://planeficador.cl/app/planes?subscription_return=1&order_id=ord_1',
  });

  assert.equal(payload.auto_recurring.frequency, 1);
  assert.equal(payload.auto_recurring.frequency_type, 'months');
  assert.equal(payload.auto_recurring.currency_id, 'CLP');
  assert.equal(payload.auto_recurring.transaction_amount, 2990);
  assert.equal(payload.status, 'pending');
  assert.equal(payload.external_reference, 'SUB-COACH-ABC123');
  assert.equal(payload.payer_email, 'entrenador@club.cl');
  assert.ok(payload.reason.includes('ENTRENADOR'));

  const annualPayload = buildMercadoPagoPreapprovalPayload({
    targetTier: 'pro',
    billingCycle: 'annual',
    externalReference: 'SUB-PRO-YEAR',
    payerEmail: 'docente@ufromail.cl',
    monthlyAmountCLP: 49900,
    backUrl: 'https://planeficador.cl/app/planes?subscription_return=1&order_id=ord_2',
  });
  assert.equal(annualPayload.auto_recurring.frequency, 12);
  assert.equal(annualPayload.auto_recurring.transaction_amount, 49900);
  assert.ok(annualPayload.reason.includes('anual'));
});

test('Mercado Pago preapproval status mapping and monthly renewal date math handle edge cases', () => {
  assert.deepEqual(mapMercadoPagoPreapprovalStatus('authorized'), {
    orderStatus: 'paid',
    subscriptionStatus: 'active',
    autoRenew: true,
  });
  assert.deepEqual(mapMercadoPagoPreapprovalStatus('paused'), {
    orderStatus: 'pending',
    subscriptionStatus: 'paused',
    autoRenew: false,
  });
  assert.deepEqual(mapMercadoPagoPreapprovalStatus('cancelled'), {
    orderStatus: 'cancelled',
    subscriptionStatus: 'cancelled',
    autoRenew: false,
  });

  // Month-end clamping: Jan 31 -> Feb 28 (non-leap year)
  assert.equal(
    computeNextMonthlyRenewalISO('2026-01-31T12:00:00.000Z', 1),
    '2026-02-28T12:00:00.000Z'
  );
  // Year rollover: Dec 12 -> Jan 12 next year
  assert.equal(
    computeNextMonthlyRenewalISO('2026-12-12T10:30:00.000Z', 1),
    '2027-01-12T10:30:00.000Z'
  );

  assert.equal(
    isSubscriptionExpired('2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z'),
    true
  );
  assert.equal(
    isSubscriptionExpired('2026-02-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z'),
    false
  );
  assert.equal(isSubscriptionExpired(null, '2026-01-02T00:00:00.000Z'), false);
});

test('Mercado Pago status mapping, signature parsing, and transfer note sanitization work safely', () => {
  assert.equal(mapMercadoPagoStatus('approved'), 'paid');
  assert.equal(mapMercadoPagoStatus('in_process'), 'pending');
  assert.equal(mapMercadoPagoStatus('rejected'), 'rejected');
  assert.equal(mapMercadoPagoStatus('cancelled'), 'cancelled');
  assert.equal(mapMercadoPagoStatus('refunded'), 'refunded');

  const parsed = parseMercadoPagoSignatureHeader('ts=1735000000,v1=abcdef123456');
  assert.deepEqual(parsed, { ts: '1735000000', v1: 'abcdef123456' });
  assert.equal(parseMercadoPagoSignatureHeader('invalid'), null);

  assert.equal(
    buildMercadoPagoSignatureManifest({ dataId: 'PAY123', requestId: 'req-9', ts: '1735000000' }),
    'id:pay123;request-id:req-9;ts:1735000000;'
  );

  assert.equal(
    sanitizeTransferReferenceNote('   Transferencia BancoEstado   #9821   '),
    'Transferencia BancoEstado #9821'
  );
});
