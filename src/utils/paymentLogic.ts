import type {
  PaidSubscriptionTier,
  PaymentBillingCycle,
  PaymentOrderStatus,
  SubscriptionStatus,
  SubscriptionTier,
} from '../types.ts';
import {
  BASE_MONTHLY_PRICE_CLP,
  REGULAR_MONTHLY_PRICE_CLP,
  calculateDiscountedCLP,
  canTierUpgradeTo,
} from './promoCodeLogic.ts';

export const MIN_CHECKOUT_AMOUNT_CLP = 100;
export const ANNUAL_MONTHS_CHARGED = 10; // Pay 10 months, get 12 months (2 months free)
export const ANNUAL_ACCESS_MONTHS = 12;

export const ANNUAL_LAUNCH_PRICE_CLP: Record<PaidSubscriptionTier, number> = {
  plus: BASE_MONTHLY_PRICE_CLP.plus * ANNUAL_MONTHS_CHARGED, // $24.900 / año
  coach: BASE_MONTHLY_PRICE_CLP.coach * ANNUAL_MONTHS_CHARGED, // $29.900 / año
  pro: BASE_MONTHLY_PRICE_CLP.pro * ANNUAL_MONTHS_CHARGED, // $49.900 / año
};

export interface CheckoutQuote {
  targetTier: PaidSubscriptionTier;
  billingCycle: PaymentBillingCycle;
  billingMonths: number;
  regularMonthlyCLP: number;
  launchMonthlyCLP: number;
  annualSavingsCLP: number;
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
    frequency: 1 | 12;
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
  const billingCycle: PaymentBillingCycle = isAnnual ? 'annual' : 'monthly';
  const billingMonths = isAnnual ? ANNUAL_ACCESS_MONTHS : 1;
  const regularMonthlyCLP = REGULAR_MONTHLY_PRICE_CLP[params.targetTier];
  const launchMonthlyCLP = BASE_MONTHLY_PRICE_CLP[params.targetTier];
  const rawPromo =
    typeof params.promoDiscountPercent === 'number' && Number.isFinite(params.promoDiscountPercent)
      ? Math.max(0, Math.min(95, Math.round(params.promoDiscountPercent)))
      : 0;

  const baseBeforePromo = isAnnual ? ANNUAL_LAUNCH_PRICE_CLP[params.targetTier] : launchMonthlyCLP;
  const discountedAmount =
    rawPromo > 0
      ? isAnnual
        ? Math.max(MIN_CHECKOUT_AMOUNT_CLP, Math.round((baseBeforePromo * (100 - rawPromo)) / 100))
        : calculateDiscountedCLP(params.targetTier, rawPromo)
      : baseBeforePromo;

  const finalAmountCLP = Math.max(MIN_CHECKOUT_AMOUNT_CLP, discountedAmount);
  const annualSavingsCLP = isAnnual ? launchMonthlyCLP * 2 : 0;
  const effectiveMonthlyCLP = Math.round(finalAmountCLP / billingMonths);

  return {
    targetTier: params.targetTier,
    billingCycle,
    billingMonths,
    regularMonthlyCLP,
    launchMonthlyCLP,
    annualSavingsCLP,
    launchDiscountPercent: computeLaunchSavingsPercent(params.targetTier),
    promoDiscountPercent: rawPromo,
    promoDiscountCode: rawPromo > 0 ? params.promoDiscountCode ?? null : null,
    finalAmountCLP,
    effectiveMonthlyCLP,
  };
}

export function validateCheckoutTarget(
  currentTier: SubscriptionTier,
  rawTarget: unknown
): { valid: true; targetTier: PaidSubscriptionTier } | { valid: false; reason: string } {
  if (rawTarget !== 'plus' && rawTarget !== 'coach' && rawTarget !== 'pro') {
    return { valid: false, reason: 'Selecciona un plan válido (Plus, Entrenador o Pro).' };
  }
  if (!canTierUpgradeTo(currentTier, rawTarget)) {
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
  const planLabel =
    params.targetTier === 'pro'
      ? 'PRO'
      : params.targetTier === 'coach'
      ? 'ENTRENADOR'
      : 'PLUS';
  const cycleLabel = isAnnual ? 'Suscripción anual (2 meses gratis)' : 'Suscripción mensual';
  const discountSuffix =
    params.promoDiscountPercent && params.promoDiscountPercent > 0
      ? ` (-${params.promoDiscountPercent}%)`
      : ' (Lanzamiento)';
  return {
    reason: `PlanEFIcador ${planLabel} · ${cycleLabel}${discountSuffix}`,
    external_reference: params.externalReference,
    payer_email: params.payerEmail,
    auto_recurring: {
      frequency: isAnnual ? 12 : 1,
      frequency_type: 'months',
      transaction_amount: Math.max(MIN_CHECKOUT_AMOUNT_CLP, Math.round(params.monthlyAmountCLP)),
      currency_id: 'CLP',
    },
    back_url: params.backUrl,
    status: 'pending',
  };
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
  dataId: string;
  requestId: string;
  ts: string;
}): string {
  return `id:${params.dataId.toLowerCase()};request-id:${params.requestId};ts:${params.ts};`;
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
