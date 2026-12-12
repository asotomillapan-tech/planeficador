import type {
  AuthUser,
  PaidSubscriptionTier,
  PaymentBillingCycle,
  PaymentConfigResponse,
  PaymentOrderSummary,
} from '../types';
import { getAuthHeaders } from './authClient';

async function parseJson<T>(res: Response): Promise<T> {
  const payload = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) {
    const err = new Error(payload.error || `Error ${res.status}`) as Error & { code?: string };
    err.code = payload.code;
    throw err;
  }
  return payload;
}

export async function fetchPaymentConfig(): Promise<PaymentConfigResponse> {
  const res = await fetch('/api/payments/config', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson<PaymentConfigResponse>(res);
}

export async function fetchMyPaymentOrders(): Promise<PaymentOrderSummary[]> {
  const res = await fetch('/api/payments/my-orders', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  const data = await parseJson<{ orders: PaymentOrderSummary[] }>(res);
  return data.orders ?? [];
}

export async function createOnlineCheckout(
  targetTier: PaidSubscriptionTier,
  billingCycle: PaymentBillingCycle = 'monthly'
): Promise<{ order: PaymentOrderSummary; checkoutUrl: string }> {
  const res = await fetch('/api/payments/checkout', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ targetTier, billingCycle }),
  });
  return parseJson<{ order: PaymentOrderSummary; checkoutUrl: string }>(res);
}

export async function verifyPaymentOrder(params: {
  orderId?: string;
  preapprovalId?: string;
  paymentId?: string;
}): Promise<{ order: PaymentOrderSummary; user: AuthUser; message: string }> {
  const res = await fetch('/api/payments/verify', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJson<{ order: PaymentOrderSummary; user: AuthUser; message: string }>(res);
}

export async function cancelMonthlySubscription(): Promise<{
  ok: boolean;
  user: AuthUser;
  message: string;
}> {
  const res = await fetch('/api/payments/subscription/cancel', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({}),
  });
  return parseJson<{ ok: boolean; user: AuthUser; message: string }>(res);
}

export async function createBankTransferRequest(params: {
  targetTier: PaidSubscriptionTier;
  billingCycle?: PaymentBillingCycle;
  referenceNote?: string;
}): Promise<{ order: PaymentOrderSummary; message: string }> {
  const res = await fetch('/api/payments/transfer-request', {
    method: 'POST',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify(params),
  });
  return parseJson<{ order: PaymentOrderSummary; message: string }>(res);
}

export async function fetchAdminPaymentOrders(): Promise<{
  orders: PaymentOrderSummary[];
  mercadopagoEnabled: boolean;
}> {
  const res = await fetch('/api/admin/payments', {
    method: 'GET',
    headers: getAuthHeaders(),
    credentials: 'include',
  });
  return parseJson(res);
}

export async function resolveAdminPaymentOrder(
  orderId: string,
  action: 'approve' | 'reject'
): Promise<{ ok: boolean; order: PaymentOrderSummary; message: string }> {
  const res = await fetch(`/api/admin/payments/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: getAuthHeaders(),
    credentials: 'include',
    body: JSON.stringify({ action }),
  });
  return parseJson(res);
}
