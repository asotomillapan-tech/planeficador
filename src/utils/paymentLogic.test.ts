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

test('Beta monthly pricing and 3-month special pack quotes calculate Plus, Coach, and Pro accurately', () => {
  assert.equal(computeLaunchSavingsPercent('plus'), 40);
  assert.equal(computeLaunchSavingsPercent('coach'), 42);
  assert.equal(computeLaunchSavingsPercent('pro'), 45);

  const plusMonthly = computeCheckoutQuote({ targetTier: 'plus', billingCycle: 'monthly' });
  assert.equal(plusMonthly.launchMonthlyCLP, 2990);
  assert.equal(plusMonthly.regularMonthlyCLP, 4990);
  assert.equal(plusMonthly.billingMonths, 1);
  assert.equal(plusMonthly.finalAmountCLP, 2990);

  const coachMonthly = computeCheckoutQuote({ targetTier: 'coach', billingCycle: 'monthly' });
  assert.equal(coachMonthly.launchMonthlyCLP, 3490);
  assert.equal(coachMonthly.regularMonthlyCLP, 5990);
  assert.equal(coachMonthly.finalAmountCLP, 3490);

  const proMonthlyPromo = computeCheckoutQuote({
    targetTier: 'pro',
    billingCycle: 'monthly',
    promoDiscountPercent: 20,
    promoDiscountCode: 'PE-DESC-TEST-2026',
  });
  assert.equal(proMonthlyPromo.launchMonthlyCLP, 5490);
  assert.equal(proMonthlyPromo.finalAmountCLP, 4392);
  assert.equal(proMonthlyPromo.promoDiscountCode, 'PE-DESC-TEST-2026');

  const plus3m = computeCheckoutQuote({ targetTier: 'plus', billingCycle: 'quarterly_3m' });
  assert.equal(plus3m.billingCycle, 'quarterly_3m');
  assert.equal(plus3m.billingMonths, 3);
  assert.equal(plus3m.finalAmountCLP, 6990);
  assert.equal(plus3m.effectiveMonthlyCLP, 2330);
  assert.equal(plus3m.pack3mSavingsCLP, 2990 * 3 - 6990);

  const coach3m = computeCheckoutQuote({ targetTier: 'coach', billingCycle: 'quarterly_3m' });
  assert.equal(coach3m.billingMonths, 3);
  assert.equal(coach3m.finalAmountCLP, 8970);
  assert.equal(coach3m.effectiveMonthlyCLP, 2990);

  const pro3m = computeCheckoutQuote({ targetTier: 'pro', billingCycle: 'quarterly_3m' });
  assert.equal(pro3m.billingMonths, 3);
  assert.equal(pro3m.finalAmountCLP, 12990);
  assert.equal(pro3m.effectiveMonthlyCLP, 4330);

  assert.ok(formatExactCLP(2990).includes('2'));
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

test('buildMercadoPagoPreapprovalPayload configures monthly (1m) and 3-month pack (3m) CLP billing', () => {
  const payload = buildMercadoPagoPreapprovalPayload({
    targetTier: 'coach',
    billingCycle: 'monthly',
    externalReference: 'SUB-COACH-ABC123',
    payerEmail: 'entrenador@club.cl',
    monthlyAmountCLP: 3490,
    backUrl: 'https://planeficador.cl/app/planes?subscription_return=1&order_id=ord_1',
  });

  assert.equal(payload.auto_recurring.frequency, 1);
  assert.equal(payload.auto_recurring.frequency_type, 'months');
  assert.equal(payload.auto_recurring.currency_id, 'CLP');
  assert.equal(payload.auto_recurring.transaction_amount, 3490);
  assert.equal(payload.status, 'pending');
  assert.equal(payload.external_reference, 'SUB-COACH-ABC123');
  assert.equal(payload.payer_email, 'entrenador@club.cl');
  assert.ok(payload.reason.includes('ENTRENADOR'));

  const pack3mPayload = buildMercadoPagoPreapprovalPayload({
    targetTier: 'pro',
    billingCycle: 'quarterly_3m',
    externalReference: 'SUB-PRO-3M',
    payerEmail: 'docente@ufromail.cl',
    monthlyAmountCLP: 12990,
    backUrl: 'https://planeficador.cl/app/planes?subscription_return=1&order_id=ord_2',
  });
  assert.equal(pack3mPayload.auto_recurring.frequency, 3);
  assert.equal(pack3mPayload.auto_recurring.transaction_amount, 12990);
  assert.ok(pack3mPayload.reason.includes('3 meses'));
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
  // 3-month pack math
  assert.equal(
    computeNextMonthlyRenewalISO('2026-03-15T10:30:00.000Z', 3),
    '2026-06-15T10:30:00.000Z'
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

test('Mercado Pago checkout URL, HTTPS back_url, return URL parsing, and API error formatting handle real-world edge cases', async () => {
  const {
    resolveMercadoPagoCheckoutUrl,
    normalizeMercadoPagoBackUrl,
    parseMercadoPagoReturnParams,
    formatMercadoPagoApiError,
  } = await import('./paymentLogic.ts');

  // Sandbox TEST- token prefers sandbox_init_point; production APP_USR- prefers init_point
  assert.equal(
    resolveMercadoPagoCheckoutUrl(
      { init_point: 'https://mp.cl/prod', sandbox_init_point: 'https://sandbox.mp.cl/test' },
      'TEST-123456'
    ),
    'https://sandbox.mp.cl/test'
  );
  assert.equal(
    resolveMercadoPagoCheckoutUrl(
      { init_point: 'https://mp.cl/prod', sandbox_init_point: 'https://sandbox.mp.cl/test' },
      'APP_USR-123456'
    ),
    'https://mp.cl/prod'
  );

  // Non-HTTPS localhost origin falls back to valid HTTPS Workers URL for Mercado Pago /preapproval
  assert.equal(
    normalizeMercadoPagoBackUrl('http://localhost:3000', 'ord_abc'),
    'https://planeficador.planeficador.workers.dev/app/planes?subscription_return=1&order_id=ord_abc'
  );
  assert.equal(
    normalizeMercadoPagoBackUrl('https://planeficador.cl/', 'ord_abc'),
    'https://planeficador.cl/app/planes?subscription_return=1&order_id=ord_abc'
  );

  // Glued "?preapproval_id=" query string from Mercado Pago redirect
  const glued = parseMercadoPagoReturnParams('?subscription_return=1&order_id=ord_123?preapproval_id=2c938084');
  assert.equal(glued.orderId, 'ord_123');
  assert.equal(glued.preapprovalId, '2c938084');
  assert.equal(glued.hasReturnSignal, true);

  // Preapproval-only return (when MP strips order_id)
  const preOnly = parseMercadoPagoReturnParams('?preapproval_id=2c938084999');
  assert.equal(preOnly.orderId, undefined);
  assert.equal(preOnly.preapprovalId, '2c938084999');
  assert.equal(preOnly.hasReturnSignal, true);

  // Friendly Spanish diagnostics for common MP errors
  assert.ok(
    formatMercadoPagoApiError(400, JSON.stringify({ message: 'Cannot operate between same user' }))
      .includes('mismo correo')
  );
  assert.ok(
    formatMercadoPagoApiError(401, JSON.stringify({ message: 'invalid_token' }))
      .includes('MERCADOPAGO_ACCESS_TOKEN')
  );
  assert.ok(
    formatMercadoPagoApiError(429, JSON.stringify({ message: 'local_rate_limited', status: 429 }))
      .includes('limitó temporalmente')
  );
});

test('buildMercadoPagoPreapprovalPayload always keeps reason within Mercado Pago 60-character and 60-byte limit', () => {
  const tiers = ['plus', 'coach', 'pro'] as const;
  const cycles = ['monthly', 'quarterly_3m', 'annual'] as const;
  const promos = [undefined, 0, 20, 95] as const;

  for (const targetTier of tiers) {
    for (const billingCycle of cycles) {
      for (const promoDiscountPercent of promos) {
        const payload = buildMercadoPagoPreapprovalPayload({
          targetTier,
          billingCycle,
          externalReference: `SUB-${targetTier.toUpperCase()}-TEST`,
          payerEmail: 'profe@planeficador.cl',
          monthlyAmountCLP: 2990,
          backUrl: 'https://planeficador.planeficador.workers.dev/app/planes?subscription_return=1&order_id=ord_test',
          promoDiscountPercent,
        });
        assert.ok(
          payload.reason.length > 0 && payload.reason.length <= 60,
          `reason "${payload.reason}" exceeded 60 chars (${payload.reason.length})`
        );
        assert.ok(
          Buffer.byteLength(payload.reason, 'utf8') <= 60,
          `reason "${payload.reason}" exceeded 60 UTF-8 bytes (${Buffer.byteLength(payload.reason, 'utf8')})`
        );
      }
    }
  }
});

test('Annual plan (12m, enero y febrero gratis) maintains coherent pricing hierarchy and Mercado Pago frequency: 12', () => {
  const tiers = ['plus', 'coach', 'pro'] as const;
  const expectedAnnual = { plus: 24990, coach: 29990, pro: 44990 } as const;

  for (const tier of tiers) {
    const monthly = computeCheckoutQuote({ targetTier: tier, billingCycle: 'monthly' });
    const pack3m = computeCheckoutQuote({ targetTier: tier, billingCycle: 'quarterly_3m' });
    const annual = computeCheckoutQuote({ targetTier: tier, billingCycle: 'annual' });

    assert.equal(annual.billingCycle, 'annual');
    assert.equal(annual.billingMonths, 12);
    assert.equal(annual.finalAmountCLP, expectedAnnual[tier]);
    assert.equal(annual.annualSavingsCLP, monthly.launchMonthlyCLP * 12 - expectedAnnual[tier]);
    // Must always give at least 2 full months free (enero y febrero) vs monthly Beta
    assert.ok(
      annual.annualSavingsCLP >= monthly.launchMonthlyCLP * 2,
      `${tier} annual savings (${annual.annualSavingsCLP}) must cover at least 2 free months`
    );
    // Strict price hierarchy: monthly > 3m pack > annual effective monthly
    assert.ok(
      annual.effectiveMonthlyCLP < pack3m.effectiveMonthlyCLP &&
        pack3m.effectiveMonthlyCLP < monthly.effectiveMonthlyCLP,
      `Expected ${tier} monthly (${monthly.effectiveMonthlyCLP}) > 3m (${pack3m.effectiveMonthlyCLP}) > annual (${annual.effectiveMonthlyCLP})`
    );
  }

  // Promo code discount applies cleanly to annual total
  const proAnnualPromo = computeCheckoutQuote({
    targetTier: 'pro',
    billingCycle: 'annual',
    promoDiscountPercent: 20,
    promoDiscountCode: 'PE-DESC-ANUAL',
  });
  assert.equal(proAnnualPromo.finalAmountCLP, Math.round(44990 * 0.8));
  assert.equal(proAnnualPromo.promoDiscountCode, 'PE-DESC-ANUAL');

  // Mercado Pago /preapproval payload for annual uses frequency: 12, frequency_type: 'months'
  const mpAnnual = buildMercadoPagoPreapprovalPayload({
    targetTier: 'plus',
    billingCycle: 'annual',
    externalReference: 'SUB-PLUS-ANUAL',
    payerEmail: 'profe@escuela.cl',
    monthlyAmountCLP: 24990,
    backUrl: 'https://planeficador.planeficador.workers.dev/app/planes?subscription_return=1&order_id=ord_ann',
  });
  assert.equal(mpAnnual.auto_recurring.frequency, 12);
  assert.equal(mpAnnual.auto_recurring.frequency_type, 'months');
  assert.equal(mpAnnual.auto_recurring.transaction_amount, 24990);
  assert.ok(mpAnnual.reason.includes('Plan Anual'));

  // 12-month renewal date math (including leap-year Feb 29 -> Feb 28)
  assert.equal(
    computeNextMonthlyRenewalISO('2028-02-29T10:00:00.000Z', 12),
    '2029-02-28T10:00:00.000Z'
  );
  assert.equal(
    computeNextMonthlyRenewalISO('2027-03-01T10:00:00.000Z', 12),
    '2028-03-01T10:00:00.000Z'
  );
});

