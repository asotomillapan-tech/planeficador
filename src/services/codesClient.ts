import type {
  AdminPromoCode,
  PaidSubscriptionTier,
  PromoCodeKind,
  RedeemCodeResponse,
  UserRedeemedBenefit,
} from '../types';
import { getAuthHeaders } from './authClient';

async function parseJson<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `Error ${res.status}`);
  }
  return payload;
}

export async function fetchAdminPromoCodes(): Promise<AdminPromoCode[]> {
  const res = await fetch('/api/admin/codes', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ codes: AdminPromoCode[] }>(res);
  return data.codes ?? [];
}

export async function createAdminPromoCode(params: {
  kind: PromoCodeKind;
  targetTier: PaidSubscriptionTier;
  discountPercent?: number;
  durationMonths?: number | null;
  maxUses?: number;
  expiresAt?: string;
  customCode?: string;
  note?: string;
}): Promise<AdminPromoCode> {
  const res = await fetch('/api/admin/codes', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  const data = await parseJson<{ code: AdminPromoCode }>(res);
  return data.code;
}

export async function toggleAdminPromoCode(
  codeId: string,
  isActive: boolean
): Promise<{ ok: boolean; id: string; isActive: boolean }> {
  const res = await fetch(`/api/admin/codes/${encodeURIComponent(codeId)}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ isActive }),
  });
  return parseJson(res);
}

export async function deleteAdminPromoCode(codeId: string): Promise<void> {
  const res = await fetch(`/api/admin/codes/${encodeURIComponent(codeId)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  await parseJson(res);
}

export async function fetchMyRedeemedBenefits(): Promise<UserRedeemedBenefit[]> {
  const res = await fetch('/api/codes/my-benefits', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ benefits: UserRedeemedBenefit[] }>(res);
  return data.benefits ?? [];
}

export async function redeemPromoCode(code: string): Promise<RedeemCodeResponse> {
  const res = await fetch('/api/codes/redeem', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ code }),
  });
  return parseJson<RedeemCodeResponse>(res);
}
