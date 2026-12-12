import type {
  PaidSubscriptionTier,
  PromoCodeKind,
  SubscriptionTier,
  UserRedeemedBenefit,
} from '../types.ts';

export const PROMO_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const BASE_MONTHLY_PRICE_CLP: Record<PaidSubscriptionTier, number> = {
  plus: 1990,
  pro: 2990,
};
export const REGULAR_MONTHLY_PRICE_CLP: Record<PaidSubscriptionTier, number> = {
  plus: 4990,
  pro: 9990,
};

export function normalizePromoCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 32);
}

export function isValidPromoCodeFormat(raw: string): boolean {
  const cleaned = raw.trim().toUpperCase();
  if (cleaned.length < 6 || cleaned.length > 32) return false;
  return /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(cleaned);
}

export function formatRandomKeyFromBytes(
  kind: PromoCodeKind,
  targetTier: PaidSubscriptionTier,
  randomBytes: Uint8Array
): string {
  const prefix =
    kind === 'discount' ? 'PE-DESC' : targetTier === 'pro' ? 'PE-PRO' : 'PE-PLUS';
  let chars = '';
  for (let i = 0; i < 8; i++) {
    const byte = randomBytes[i % randomBytes.length] ?? 0;
    chars += PROMO_CODE_ALPHABET[byte % PROMO_CODE_ALPHABET.length];
  }
  return `${prefix}-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function validateCreatePromoCodeInput(input: {
  kind: unknown;
  targetTier: unknown;
  discountPercent?: unknown;
  maxUses?: unknown;
  expiresAt?: unknown;
  customCode?: unknown;
  note?: unknown;
}):
  | {
      valid: true;
      data: {
        kind: PromoCodeKind;
        targetTier: PaidSubscriptionTier;
        discountPercent: number | null;
        maxUses: number;
        expiresAt: string | null;
        customCode: string | null;
        note: string;
      };
    }
  | { valid: false; reason: string } {
  const kind: PromoCodeKind | null =
    input.kind === 'activate_plan' || input.kind === 'discount' ? input.kind : null;
  if (!kind) {
    return { valid: false, reason: 'El tipo de código debe ser activación de plan o descuento.' };
  }

  const targetTier: PaidSubscriptionTier | null =
    input.targetTier === 'plus' || input.targetTier === 'pro' ? input.targetTier : null;
  if (!targetTier) {
    return { valid: false, reason: 'Selecciona un plan destino válido (Plus o Pro).' };
  }

  let discountPercent: number | null = null;
  if (kind === 'discount') {
    const parsedDiscount = Number(input.discountPercent);
    if (!Number.isInteger(parsedDiscount) || parsedDiscount < 5 || parsedDiscount > 95) {
      return {
        valid: false,
        reason: 'El porcentaje de descuento debe ser un número entero entre 5% y 95%.',
      };
    }
    discountPercent = parsedDiscount;
  }

  const parsedMaxUses = input.maxUses === undefined || input.maxUses === '' ? 1 : Number(input.maxUses);
  if (!Number.isInteger(parsedMaxUses) || parsedMaxUses < 1 || parsedMaxUses > 500) {
    return { valid: false, reason: 'El límite de usos debe estar entre 1 y 500.' };
  }

  let expiresAt: string | null = null;
  if (typeof input.expiresAt === 'string' && input.expiresAt.trim()) {
    const trimmed = input.expiresAt.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return { valid: false, reason: 'La fecha de expiración debe tener formato AAAA-MM-DD.' };
    }
    expiresAt = trimmed;
  }

  let customCode: string | null = null;
  if (typeof input.customCode === 'string' && input.customCode.trim()) {
    const candidate = input.customCode.trim().toUpperCase();
    if (!isValidPromoCodeFormat(candidate)) {
      return {
        valid: false,
        reason: 'El código personalizado debe tener entre 6 y 32 caracteres (letras, números y guiones).',
      };
    }
    customCode = candidate;
  }

  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 120) : '';

  return {
    valid: true,
    data: {
      kind,
      targetTier,
      discountPercent,
      maxUses: parsedMaxUses,
      expiresAt,
      customCode,
      note,
    },
  };
}

export function isPromoCodeExpired(expiresAt: string | null, todayISO: string): boolean {
  if (!expiresAt) return false;
  return todayISO > expiresAt;
}

export function canTierUpgradeTo(
  currentTier: SubscriptionTier,
  targetTier: PaidSubscriptionTier
): boolean {
  const rank: Record<SubscriptionTier, number> = { free: 0, plus: 1, pro: 2 };
  return rank[targetTier] > rank[currentTier];
}

export function calculateDiscountedCLP(
  tier: PaidSubscriptionTier,
  discountPercent: number
): number {
  const base = BASE_MONTHLY_PRICE_CLP[tier];
  const clamped = Math.max(0, Math.min(95, Math.round(discountPercent)));
  return Math.max(0, Math.round((base * (100 - clamped)) / 100));
}

export function formatCLP(amount: number): string {
  return `$${amount.toLocaleString('es-CL')} / mes`;
}

export function getBestActiveDiscountForTier(
  benefits: UserRedeemedBenefit[],
  tier: PaidSubscriptionTier
): UserRedeemedBenefit | null {
  const matching = benefits.filter(
    (b) => b.kind === 'discount' && b.targetTier === tier && (b.discountPercent ?? 0) > 0
  );
  if (matching.length === 0) return null;
  return matching.reduce((best, cur) =>
    (cur.discountPercent ?? 0) > (best.discountPercent ?? 0) ? cur : best
  );
}
