import type {
  PaidSubscriptionTier,
  PaymentBillingCycle,
  PaymentOrderStatus,
  SubscriptionStatus,
  SubscriptionTier,
} from '../types.ts';
import {
  ANNUAL_TOTAL_PRICE_CLP,
  BASE_MONTHLY_PRICE_CLP,
  PROMO_3M_TOTAL_PRICE_CLP,
  REGULAR_MONTHLY_PRICE_CLP,
  calculateDiscountedCLP,
  canTierUpgradeTo,
} from './promoCodeLogic.ts';

export const MIN_CHECKOUT_AMOUNT_CLP = 100;
export const PROMO_3M_ACCESS_MONTHS = 3;
export const ANNUAL_ACCESS_MONTHS = 12;
export const ANNUAL_FREE_SUMMER_MONTHS = 2; // Enero y febrero incluidos gratis (año escolar Chile: mar-dic)

export const PROMO_3M_LAUNCH_PRICE_CLP: Record<PaidSubscriptionTier, number> = {
  plus: PROMO_3M_TOTAL_PRICE_CLP.plus,   // $6.990 por 3 meses ($2.330 / mes)
  coach: PROMO_3M_TOTAL_PRICE_CLP.coach, // $8.970 por 3 meses ($2.990 / mes)
  pro: PROMO_3M_TOTAL_PRICE_CLP.pro,     // $12.990 por 3 meses ($4.330 / mes)
};

export const ANNUAL_LAUNCH_PRICE_CLP: Record<PaidSubscriptionTier, number> = {
  plus: ANNUAL_TOTAL_PRICE_CLP.plus,   // $24.990 por 12 meses ($2.083 / mes)
  coach: ANNUAL_TOTAL_PRICE_CLP.coach, // $29.990 por 12 meses ($2.499 / mes)
  pro: ANNUAL_TOTAL_PRICE_CLP.pro,     // $44.990 por 12 meses ($3.749 / mes)
};

export interface CheckoutQuote {
  targetTier: PaidSubscriptionTier;
  billingCycle: PaymentBillingCycle;
  billingMonths: number;
  regularMonthlyCLP: number;
  launchMonthlyCLP: number;
  basePeriodCLP: number;
  pack3mSavingsCLP: number;
  annualSavingsCLP: number;
  betaSavingsMonthlyCLP: number;
  launchDiscountPercent: number;
  promoDiscountPercent: number;
  promoDiscountCode: string | null;
  finalAmountCLP: number;
  effectiveMonthlyCLP: number;
}

export interface MercadoPagoPreapprovalPayload {
  reason: string;
  external_reference: string;
  payer_email: string;
  auto_recurring: {
    frequency: 1 | 3 | 12;
    frequency_type: 'months';
    transaction_amount: number;
    currency_id: 'CLP';
  };
  back_url: string;
  status: 'pending';
}

export function computeLaunchSavingsPercent(tier: PaidSubscriptionTier): number {
  const regular = REGULAR_MONTHLY_PRICE_CLP[tier];
  const launch = BASE_MONTHLY_PRICE_CLP[tier];
  if (regular <= 0 || launch >= regular) return 0;
  return Math.round(((regular - launch) / regular) * 100);
}

export function computeCheckoutQuote(params: {
  targetTier: PaidSubscriptionTier;
  billingCycle?: PaymentBillingCycle;
  billingMonths?: number;
  promoDiscountPercent?: number | null;
  promoDiscountCode?: string | null;
}): CheckoutQuote {
  const isAnnual = params.billingCycle === 'annual' || params.billingMonths === 12;
  const isQuarterly3m =
    !isAnnual && (params.billingCycle === 'quarterly_3m' || params.billingMonths === 3);
  const billingCycle: PaymentBillingCycle = isAnnual
    ? 'annual'
    : isQuarterly3m
    ? 'quarterly_3m'
    : 'monthly';
  const billingMonths = isAnnual
    ? ANNUAL_ACCESS_MONTHS
    : isQuarterly3m
    ? PROMO_3M_ACCESS_MONTHS
    : 1;
  const regularMonthlyCLP = REGULAR_MONTHLY_PRICE_CLP[params.targetTier];
  const launchMonthlyCLP = BASE_MONTHLY_PRICE_CLP[params.targetTier];
  const rawPromo =
    typeof params.promoDiscountPercent === 'number' && Number.isFinite(params.promoDiscountPercent)
      ? Math.max(0, Math.min(95, Math.round(params.promoDiscountPercent)))
      : 0;

  const basePeriodCLP = isAnnual
    ? ANNUAL_LAUNCH_PRICE_CLP[params.targetTier]
    : isQuarterly3m
    ? PROMO_3M_LAUNCH_PRICE_CLP[params.targetTier]
    : launchMonthlyCLP;

  const discountedAmount =
    rawPromo > 0
      ? isAnnual || isQuarterly3m
        ? Math.max(MIN_CHECKOUT_AMOUNT_CLP, Math.round((basePeriodCLP * (100 - rawPromo)) / 100))
        : calculateDiscountedCLP(params.targetTier, rawPromo)
      : basePeriodCLP;

  const finalAmountCLP = Math.max(MIN_CHECKOUT_AMOUNT_CLP, discountedAmount);
  const pack3mSavingsCLP = isQuarterly3m
    ? Math.max(0, launchMonthlyCLP * PROMO_3M_ACCESS_MONTHS - basePeriodCLP)
    : 0;
  const annualSavingsCLP = isAnnual
    ? Math.max(0, launchMonthlyCLP * ANNUAL_ACCESS_MONTHS - basePeriodCLP)
    : 0;
  const betaSavingsMonthlyCLP = Math.max(0, regularMonthlyCLP - launchMonthlyCLP);
  const effectiveMonthlyCLP = Math.round(finalAmountCLP / billingMonths);

  return {
    targetTier: params.targetTier,
    billingCycle,
    billingMonths,
    regularMonthlyCLP,
    launchMonthlyCLP,
    basePeriodCLP,
    pack3mSavingsCLP,
    annualSavingsCLP,
    betaSavingsMonthlyCLP,
    launchDiscountPercent: computeLaunchSavingsPercent(params.targetTier),
    promoDiscountPercent: rawPromo,
    promoDiscountCode: rawPromo > 0 ? params.promoDiscountCode ?? null : null,
    finalAmountCLP,
    effectiveMonthlyCLP,
  };
}

export function validateCheckoutTarget(
  currentTier: SubscriptionTier,
  rawTarget: unknown,
  options?: { allowSameTierRenewal?: boolean }
): { valid: true; targetTier: PaidSubscriptionTier } | { valid: false; reason: string } {
  if (rawTarget !== 'plus' && rawTarget !== 'coach' && rawTarget !== 'pro') {
    return { valid: false, reason: 'Selecciona un plan válido (Plus, Entrenador o Pro).' };
  }
  const canUpgrade = canTierUpgradeTo(currentTier, rawTarget);
  const canRenewSame = Boolean(options?.allowSameTierRenewal) && currentTier === rawTarget;
  if (!canUpgrade && !canRenewSame) {
    return {
      valid: false,
      reason:
        currentTier === 'pro'
          ? 'Tu cuenta ya cuenta con el Plan PRO activo.'
          : 'Tu cuenta ya tiene este plan activo.',
    };
  }
  return { valid: true, targetTier: rawTarget };
}

export const MAX_MERCADOPAGO_REASON_LENGTH = 60;

export function buildMercadoPagoPreapprovalPayload(params: {
  targetTier: PaidSubscriptionTier;
  externalReference: string;
  payerEmail: string;
  monthlyAmountCLP: number;
  billingCycle?: PaymentBillingCycle;
  backUrl: string;
  promoDiscountPercent?: number;
}): MercadoPagoPreapprovalPayload {
  const isAnnual = params.billingCycle === 'annual';
  const isQuarterly3m = !isAnnual && params.billingCycle === 'quarterly_3m';
  const planLabel =
    params.targetTier === 'pro'
      ? 'PRO'
      : params.targetTier === 'coach'
      ? 'ENTRENADOR'
      : 'PLUS';
  const cycleLabel = isAnnual ? 'Plan Anual' : isQuarterly3m ? 'Pack 3 meses' : 'Mensual';
  const discountSuffix =
    params.promoDiscountPercent && params.promoDiscountPercent > 0
      ? ` (-${params.promoDiscountPercent}%)`
      : ' Beta';
  // Mercado Pago /preapproval strictly rejects reason > 60 characters with HTTP 400
  const reason = `PlanEFIcador ${planLabel} - ${cycleLabel}${discountSuffix}`
    .trim()
    .slice(0, MAX_MERCADOPAGO_REASON_LENGTH);
  return {
    reason,
    external_reference: params.externalReference.trim(),
    payer_email: params.payerEmail.trim().toLowerCase(),
    auto_recurring: {
      frequency: isAnnual ? 12 : isQuarterly3m ? 3 : 1,
      frequency_type: 'months',
      transaction_amount: Math.max(MIN_CHECKOUT_AMOUNT_CLP, Math.round(params.monthlyAmountCLP)),
      currency_id: 'CLP',
    },
    back_url: params.backUrl.trim(),
    status: 'pending',
  };
}

export function resolveMercadoPagoCheckoutUrl(
  mpData: { init_point?: string; sandbox_init_point?: string },
  accessToken: string
): string {
  const isSandboxToken = accessToken.trim().toUpperCase().startsWith('TEST-');
  const primary = isSandboxToken ? mpData.sandbox_init_point : mpData.init_point;
  const fallback = isSandboxToken ? mpData.init_point : mpData.sandbox_init_point;
  const candidate = String(primary || fallback || '').trim();
  return candidate.startsWith('https://') ? candidate : '';
}

export function normalizeMercadoPagoBackUrl(
  origin: string,
  orderId: string,
  fallbackHttpsOrigin = 'https://planeficador.planeficador.workers.dev'
): string {
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  const safeOrigin = /^https:\/\//i.test(cleanOrigin)
    ? cleanOrigin
    : fallbackHttpsOrigin.replace(/\/+$/, '');
  return `${safeOrigin}/app/planes?subscription_return=1&order_id=${encodeURIComponent(orderId)}`;
}

export function parseMercadoPagoReturnParams(search: string): {
  orderId?: string;
  preapprovalId?: string;
  paymentId?: string;
  hasReturnSignal: boolean;
} {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  // Mercado Pago occasionally appends "?preapproval_id=..." onto an existing query string
  const normalized = raw.replace(/\?/g, '&');
  const params = new URLSearchParams(normalized);

  const rawOrderId = (params.get('order_id') || '').trim();
  const orderId = rawOrderId ? rawOrderId.split('?')[0].trim() : undefined;
  const preapprovalId = (params.get('preapproval_id') || '').trim() || undefined;
  const paymentId =
    (params.get('payment_id') || params.get('collection_id') || '').trim() || undefined;
  const hasReturnSignal = Boolean(
    orderId || preapprovalId || paymentId || params.get('subscription_return') === '1'
  );

  return { orderId, preapprovalId, paymentId, hasReturnSignal };
}

export function formatMercadoPagoApiError(status: number, rawBody: string): string {
  let detail = '';
  let code = '';
  try {
    const parsed = JSON.parse(rawBody) as {
      message?: string;
      error?: string;
      cause?: Array<{ code?: string | number; description?: string }>;
    };
    const causeDesc = parsed.cause?.[0]?.description || '';
    const causeCode = parsed.cause?.[0]?.code ? String(parsed.cause[0].code) : '';
    detail = [parsed.message, causeDesc].filter(Boolean).join(' — ');
    code = `${parsed.error || ''} ${causeCode}`.trim().toLowerCase();
  } catch {
    detail = rawBody.slice(0, 180);
  }
  const lowered = `${code} ${detail}`.toLowerCase();

  if (status === 401 || status === 403) {
    return 'Las credenciales de Mercado Pago (MERCADOPAGO_ACCESS_TOKEN) fueron rechazadas o expiraron. Verifica el Access Token de producción en el servidor.';
  }
  if (status === 429 || lowered.includes('rate_limited') || lowered.includes('too many requests')) {
    return 'Mercado Pago limitó temporalmente los intentos seguidos. Espera unos segundos e intenta nuevamente.';
  }
  if (lowered.includes('same user') || lowered.includes('cannot operate between')) {
    return 'No puedes suscribirte usando el mismo correo que la cuenta vendedora de Mercado Pago. Ingresa otro correo de Mercado Pago para continuar.';
  }
  if (lowered.includes('payer_email') || lowered.includes('invalid email')) {
    return 'Mercado Pago rechazó el correo ingresado. Verifica que sea un correo electrónico válido para tu cuenta de Mercado Pago.';
  }
  if (lowered.includes('rejected_by_regulations') || lowered.includes('collector_non_compliant')) {
    return 'La cuenta vendedora de Mercado Pago Chile requiere completar su verificación de identidad para activar suscripciones automáticas.';
  }
  if (lowered.includes('back_url')) {
    return 'Mercado Pago rechazó la URL de retorno (back_url). Verifica que APP_URL comience con https://.';
  }
  if (detail) {
    return `Mercado Pago no pudo iniciar la suscripción: ${detail.slice(0, 160)}`;
  }
  return 'No se pudo iniciar la suscripción en Mercado Pago en este momento. Intenta nuevamente en unos segundos.';
}

export function mapMercadoPagoStatus(mpStatus: string | null | undefined): PaymentOrderStatus {
  const normalized = (mpStatus || '').trim().toLowerCase();
  switch (normalized) {
    case 'approved':
    case 'accredited':
      return 'paid';
    case 'rejected':
      return 'rejected';
    case 'cancelled':
      return 'cancelled';
    case 'refunded':
    case 'charged_back':
      return 'refunded';
    default:
      return 'pending';
  }
}

export function mapMercadoPagoPreapprovalStatus(mpStatus: string | null | undefined): {
  orderStatus: PaymentOrderStatus;
  subscriptionStatus: SubscriptionStatus;
  autoRenew: boolean;
} {
  const normalized = (mpStatus || '').trim().toLowerCase();
  switch (normalized) {
    case 'authorized':
      return { orderStatus: 'paid', subscriptionStatus: 'active', autoRenew: true };
    case 'paused':
      return { orderStatus: 'pending', subscriptionStatus: 'paused', autoRenew: false };
    case 'cancelled':
      return { orderStatus: 'cancelled', subscriptionStatus: 'cancelled', autoRenew: false };
    default:
      return { orderStatus: 'pending', subscriptionStatus: 'pending', autoRenew: false };
  }
}

export function computeNextMonthlyRenewalISO(fromIso: string, months = 1): string {
  const baseTs = Date.parse(fromIso);
  const safeDate = Number.isFinite(baseTs) ? new Date(baseTs) : new Date();
  const safeMonths = Math.max(1, Math.min(36, Math.round(months)));

  const year = safeDate.getUTCFullYear();
  const month = safeDate.getUTCMonth();
  const day = safeDate.getUTCDate();
  const targetMonthIndex = month + safeMonths;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const maxDayInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();

  const next = new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      Math.min(day, maxDayInTargetMonth),
      safeDate.getUTCHours(),
      safeDate.getUTCMinutes(),
      safeDate.getUTCSeconds(),
      safeDate.getUTCMilliseconds()
    )
  );
  return next.toISOString();
}

export function isSubscriptionExpired(
  renewsAtIso: string | null | undefined,
  nowIso: string
): boolean {
  if (!renewsAtIso) return false;
  const expiryTs = Date.parse(renewsAtIso);
  const nowTs = Date.parse(nowIso);
  if (!Number.isFinite(expiryTs) || !Number.isFinite(nowTs)) return false;
  return nowTs > expiryTs;
}

export function sanitizeTransferReferenceNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 180);
}

export function parseMercadoPagoSignatureHeader(
  headerValue: string | null
): { ts: string; v1: string } | null {
  if (!headerValue) return null;
  let ts = '';
  let v1 = '';
  for (const part of headerValue.split(',')) {
    const [k, v] = part.split('=').map((s) => s.trim());
    if (k === 'ts' && v) ts = v;
    if (k === 'v1' && v) v1 = v;
  }
  if (!ts || !v1) return null;
  return { ts, v1 };
}

export function buildMercadoPagoSignatureManifest(params: {
  dataId?: string;
  requestId?: string;
  ts?: string;
}): string {
  const parts: string[] = [];
  const dataId = params.dataId?.trim() || '';
  const requestId = params.requestId?.trim() || '';
  const ts = params.ts?.trim() || '';
  if (dataId) parts.push(`id:${dataId.toLowerCase()}`);
  if (requestId) parts.push(`request-id:${requestId}`);
  if (ts) parts.push(`ts:${ts}`);
  return `${parts.join(';')};`;
}

export function formatExactCLP(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-CL')}`;
}

export function formatShortDateEs(iso: string | null | undefined): string {
  if (!iso) return '—';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso.slice(0, 10);
  return new Date(ts).toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
