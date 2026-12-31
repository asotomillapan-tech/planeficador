import crypto from 'node:crypto';
import type { Client } from '@libsql/client';
import {
  isValidSixDigitCode,
  normalizeEmail,
} from '../src/utils/authValidation.ts';
import { computeNextMonthlyRenewalISO, isSubscriptionExpired } from '../src/utils/paymentLogic.ts';
import { getPlanCapabilities, resolveEffectiveRoleMode } from '../src/utils/subscriptionLogic.ts';
import { computeAiTokenSummary, getCurrentMonthKey } from '../src/utils/aiTokenBudget.ts';
import { extractMentionHandles } from '../src/utils/mentionsLogic.ts';
import { COLLAB_SECTION_LABELS } from '../src/utils/collabEnhancementsLogic.ts';
import { emitRealtimeEvent } from './realtimeBus.ts';
import type {
  AdminMetricsResponse,
  AiTokenUsageSummary,
  AiUsageLogEntry,
  AnnualUnit,
  AuthUser,
  CalendarEvent,
  CatalogPlanItem,
  CollabChatMessage,
  CollabInvitation,
  CollabPlanVersion,
  CollabRoom,
  CollabSectionComment,
  CollabSectionKey,
  Course,
  LessonPlan,
  NotificationsSnapshot,
  PendingFriendRequestNotification,
  PlanCollection,
  ReferralEntry,
  ReferralSummary,
  SubscriptionTier,
  UserNotificationItem,
  UserNotificationKind,
  UserRoleMode,
} from '../src/types.ts';

export const SESSION_COOKIE_NAME = 'planeficador_session';
const SESSION_COOKIE_MAX_AGE_SECONDS = 14 * 24 * 60 * 60;
const OTP_TTL_MS = 15 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

const ALLOWED_ANALYTICS_EVENTS = new Set([
  'signup',
  'login',
  'plan_created',
  'plan_saved',
  'plan_exported_pdf',
  'plan_exported_excel',
  'rubric_generated',
  'annual_unit_saved',
  'course_saved',
  'checkout_started',
  'subscription_activated',
  'catalog_cloned',
  'referral_copied',
  'account_deleted',
  'profile_onboarding_completed',
]);

export const DEFAULT_PUBLIC_APP_URL = 'https://planeficador.planeficador.workers.dev';

export interface EmailEnv {
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  EMAIL_FROM?: string;
  APP_URL?: string;
}

function jsonResp(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...(extraHeaders || {}),
    },
  });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) return proto.split(',')[0].trim().toLowerCase() === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSessionCookie(rawToken: string, secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_COOKIE_MAX_AGE_SECONDS}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function buildClearSessionCookie(secure: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function extractSessionTokenFromRequest(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer.length >= 32) return bearer;
  }

  const cookieHeader = request.headers.get('cookie') || '';
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === SESSION_COOKIE_NAME) {
      const value = decodeURIComponent(part.slice(idx + 1).trim());
      if (value.length >= 32) return value;
    }
  }
  return null;
}

export function generateReferralCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let out = 'REF-';
  for (let i = 0; i < 6; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export async function ensurePlatformExtensionsSchema(client: Client): Promise<void> {
  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS courses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        name TEXT NOT NULL,
        level TEXT NOT NULL,
        context TEXT NOT NULL DEFAULT 'escolar',
        institution TEXT NOT NULL DEFAULT '',
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_courses_user ON courses(user_id, updated_at DESC)`,
      `CREATE TABLE IF NOT EXISTS calendar_events (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        title TEXT NOT NULL,
        event_date TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'clase',
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_calendar_events_user ON calendar_events(user_id, event_date ASC)`,
      `CREATE TABLE IF NOT EXISTS annual_units (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        year INTEGER NOT NULL,
        semester INTEGER NOT NULL DEFAULT 1,
        title TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_annual_units_user ON annual_units(user_id, year DESC, semester ASC)`,
      `CREATE TABLE IF NOT EXISTS collab_rooms (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        title TEXT NOT NULL,
        collaborator_ids_json TEXT NOT NULL DEFAULT '[]',
        plan_json TEXT NOT NULL,
        last_activity TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_collab_rooms_updated ON collab_rooms(updated_at DESC)`,
      `CREATE TABLE IF NOT EXISTS collab_messages (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL,
        sender_id TEXT NOT NULL,
        text TEXT NOT NULL,
        section_tag TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (room_id) REFERENCES collab_rooms(id) ON DELETE CASCADE,
        FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_collab_messages_room ON collab_messages(room_id, created_at ASC)`,
      `CREATE TABLE IF NOT EXISTS collab_presence (
        room_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_name TEXT NOT NULL,
        avatar_initials TEXT NOT NULL DEFAULT 'PE',
        avatar_color TEXT NOT NULL DEFAULT '#0F0F0F',
        avatar_url TEXT,
        active_field TEXT,
        is_typing INTEGER NOT NULL DEFAULT 0,
        last_seen_at TEXT NOT NULL,
        PRIMARY KEY (room_id, user_id),
        FOREIGN KEY (room_id) REFERENCES collab_rooms(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_collab_presence_room_seen ON collab_presence(room_id, last_seen_at DESC)`,
      `CREATE TABLE IF NOT EXISTS email_verification_codes (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        purpose TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        expires_at TEXT NOT NULL,
        used_at TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_email_codes_lookup ON email_verification_codes(email, purpose, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS referrals (
        id TEXT PRIMARY KEY,
        referrer_user_id TEXT NOT NULL,
        referred_user_id TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'registered',
        created_at TEXT NOT NULL,
        qualified_at TEXT,
        rewarded_at TEXT,
        FOREIGN KEY (referrer_user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (referred_user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_user_id, status)`,
      `CREATE TABLE IF NOT EXISTS analytics_events (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        event_name TEXT NOT NULL,
        meta_json TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events(created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS client_error_logs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        source TEXT NOT NULL,
        message TEXT NOT NULL,
        route TEXT,
        stack_snippet TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_client_error_logs_created ON client_error_logs(created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS user_follows (
        follower_id TEXT NOT NULL,
        following_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (follower_id, following_id),
        FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_user_follows_following ON user_follows(following_id, created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_user_follows_follower ON user_follows(follower_id, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS ai_token_usage (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        month_key TEXT NOT NULL,
        action TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        thought_tokens INTEGER NOT NULL DEFAULT 0,
        total_tokens INTEGER NOT NULL DEFAULT 0,
        cached INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_ai_token_usage_user_month ON ai_token_usage(user_id, month_key, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS ai_response_cache (
        cache_key TEXT PRIMARY KEY,
        action TEXT NOT NULL,
        response_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS collab_invitations (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL,
        inviter_id TEXT NOT NULL,
        invitee_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (room_id) REFERENCES collab_rooms(id) ON DELETE CASCADE,
        FOREIGN KEY (inviter_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (invitee_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_collab_invitations_invitee ON collab_invitations(invitee_id, status, created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_collab_invitations_room ON collab_invitations(room_id, status)`,
      `CREATE TABLE IF NOT EXISTS user_notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        actor_id TEXT,
        kind TEXT NOT NULL,
        reference_id TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_user_notifications_user ON user_notifications(user_id, is_read, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS collab_plan_versions (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL,
        author_id TEXT NOT NULL,
        author_name TEXT NOT NULL,
        label TEXT NOT NULL,
        section_changed TEXT,
        plan_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (room_id) REFERENCES collab_rooms(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_collab_versions_room ON collab_plan_versions(room_id, created_at DESC)`,
      `CREATE TABLE IF NOT EXISTS collab_section_comments (
        id TEXT PRIMARY KEY,
        room_id TEXT NOT NULL,
        section_key TEXT NOT NULL,
        author_id TEXT NOT NULL,
        text TEXT NOT NULL,
        resolved INTEGER NOT NULL DEFAULT 0,
        resolved_by_name TEXT,
        resolved_at TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (room_id) REFERENCES collab_rooms(id) ON DELETE CASCADE,
        FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_collab_comments_room ON collab_section_comments(room_id, section_key, created_at ASC)`,
      `CREATE TABLE IF NOT EXISTS plan_collections (
        id TEXT PRIMARY KEY,
        owner_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        department TEXT NOT NULL DEFAULT 'Educación Física',
        level_scope TEXT NOT NULL DEFAULT '',
        semester TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '#C7FF2E',
        plan_ids_json TEXT NOT NULL DEFAULT '[]',
        room_ids_json TEXT NOT NULL DEFAULT '[]',
        shared_with_ids_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
      )`,
      `CREATE INDEX IF NOT EXISTS idx_plan_collections_owner ON plan_collections(owner_id, updated_at DESC)`,
    ],
    'write'
  );

  // Backfill referral_code for existing accounts in a single batch (max 25 per cold start)
  try {
    const missing = await client.execute({
      sql: `SELECT id FROM users WHERE referral_code IS NULL OR referral_code = '' LIMIT 25`,
      args: [],
    });
    if (missing.rows.length > 0) {
      await client.batch(
        missing.rows.map((row) => ({
          sql: `UPDATE users SET referral_code = ? WHERE id = ? AND (referral_code IS NULL OR referral_code = '')`,
          args: [generateReferralCode(), String(row.id)],
        })),
        'write'
      );
    }
  } catch {
    // Non-blocking backfill (e.g., before referral_code column exists on very first boot)
  }
}

function parseSenderIdentity(rawFrom?: string): { name: string; email: string } | null {
  const trimmed = (rawFrom || '').trim();
  if (!trimmed) return null;
  const angleMatch = trimmed.match(/^(.*?)<([^<>]+)>$/);
  if (angleMatch) {
    const email = angleMatch[2].trim().toLowerCase();
    const name = angleMatch[1].trim().replace(/^["']|["']$/g, '') || 'PlanEFIcador';
    return email.includes('@') ? { name, email } : null;
  }
  return trimmed.includes('@') ? { name: 'PlanEFIcador', email: trimmed.toLowerCase() } : null;
}

function isResendSandboxSender(rawFrom?: string): boolean {
  const sender = parseSenderIdentity(rawFrom);
  if (!sender) return true;
  return sender.email.endsWith('@resend.dev');
}

export function isTransactionalEmailConfigured(env: EmailEnv): boolean {
  const hasBrevo = Boolean(env.BREVO_API_KEY && env.BREVO_API_KEY.trim().length > 8);
  const sender = parseSenderIdentity(env.EMAIL_FROM);
  if (hasBrevo && sender && !sender.email.endsWith('@resend.dev')) {
    return true;
  }
  const hasResend = Boolean(env.RESEND_API_KEY && env.RESEND_API_KEY.trim().length > 8);
  // Resend's onboarding@resend.dev sandbox only delivers to the account owner and fails with 403 for real users
  return hasResend && !isResendSandboxSender(env.EMAIL_FROM);
}

export async function sendTransactionalEmail(
  env: EmailEnv,
  params: { to: string; subject: string; html: string; text: string }
): Promise<{ sent: boolean; configured: boolean; error?: string }> {
  const brevoKey = env.BREVO_API_KEY?.trim() || '';
  const sender = parseSenderIdentity(env.EMAIL_FROM);

  if (brevoKey.length > 8 && sender && !sender.email.endsWith('@resend.dev')) {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: sender.name, email: sender.email },
          to: [{ email: params.to }],
          subject: params.subject,
          htmlContent: params.html,
          textContent: params.text,
        }),
        signal:
          typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
            ? AbortSignal.timeout(5000)
            : undefined,
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        const errorMsg = `Brevo HTTP ${res.status}: ${errBody.slice(0, 200)}`;
        console.error('[brevo] email delivery failed', {
          status: res.status,
          from: sender.email,
          error: errBody.slice(0, 200),
        });
        return { sent: false, configured: true, error: errorMsg };
      }
      return { sent: true, configured: true };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Error de red enviando correo';
      console.error('[brevo] email delivery exception', { from: sender.email, error: errorMsg });
      return { sent: false, configured: true, error: errorMsg };
    }
  }

  const apiKey = env.RESEND_API_KEY?.trim() || '';
  if (!apiKey || isResendSandboxSender(env.EMAIL_FROM)) {
    return { sent: false, configured: false };
  }
  const from = env.EMAIL_FROM!.trim();
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
      signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(5000) : undefined,
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      const errorMsg = `Resend HTTP ${res.status}: ${errBody.slice(0, 200)}`;
      console.error('[resend] email delivery failed', {
        status: res.status,
        from,
        error: errBody.slice(0, 200),
      });
      return {
        sent: false,
        configured: true,
        error: errorMsg,
      };
    }
    return { sent: true, configured: true };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Error de red enviando correo';
    console.error('[resend] email delivery exception', { from, error: errorMsg });
    return {
      sent: false,
      configured: true,
      error: errorMsg,
    };
  }
}

function buildEmailLayout(title: string, bodyHtml: string): string {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e5e5; border-radius: 20px; overflow: hidden;">
      <div style="background: #0F0F0F; padding: 24px 28px; color: #FFFFFF;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
          <tr>
            <td style="width: 34px; height: 34px; background: #C7FF2E; border-radius: 10px; text-align: center; vertical-align: middle; font-weight: 900; font-style: italic; font-size: 20px; line-height: 34px; color: #2E2E2E;">P</td>
            <td style="padding-left: 10px; font-weight: 800; font-size: 16px; letter-spacing: -0.02em; color: #FFFFFF;">PlanEFIcador</td>
            <td style="padding-left: 8px;"><span style="display: inline-block; background: #C7FF2E; color: #0F0F0F; font-family: ui-monospace, SFMono-Regular, monospace; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 6px; letter-spacing: 0.06em;">BETA</span></td>
          </tr>
        </table>
        <h1 style="margin: 14px 0 0; font-size: 22px; line-height: 1.25; color: #FFFFFF;">${escapeHtml(title)}</h1>
      </div>
      <div style="padding: 26px 28px; color: #2E2E2E; font-size: 15px; line-height: 1.6;">
        ${bodyHtml}
      </div>
      <div style="padding: 16px 28px; background: #F4F4F4; color: #808080; font-size: 12px;">
        PlanEFIcador · Planificación docente de Educación Física y entrenamiento deportivo.
      </div>
    </div>
  `.trim();
}

export async function createAndSendEmailOtp(
  client: Client,
  env: EmailEnv,
  params: { email: string; purpose: 'register' | 'password_reset'; recipientName?: string }
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  if (!isTransactionalEmailConfigured(env)) {
    return {
      ok: false,
      status: 503,
      error:
        'El envío automático de códigos por correo requiere configurar RESEND_API_KEY (y EMAIL_FROM) en las variables del servidor.',
    };
  }

  const normalizedEmail = normalizeEmail(params.email);
  const codeNumber = crypto.randomInt(100000, 1000000);
  const rawCode = String(codeNumber);
  const salt = crypto.randomBytes(12).toString('hex');
  const codeDigest = crypto
    .createHash('sha256')
    .update(`${salt}:${normalizedEmail}:${params.purpose}:${rawCode}`)
    .digest('hex');
  const storedHash = `${salt}$${codeDigest}`;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

  await client.execute({
    sql: `INSERT INTO email_verification_codes (id, email, purpose, code_hash, attempts, expires_at, created_at)
          VALUES (?, ?, ?, ?, 0, ?, ?)`,
    args: [`otp_${crypto.randomUUID()}`, normalizedEmail, params.purpose, storedHash, expiresAt, now.toISOString()],
  });

  const isReset = params.purpose === 'password_reset';
  const subject = isReset
    ? 'Código para recuperar tu contraseña en PlanEFIcador'
    : 'Tu código de verificación en PlanEFIcador';
  const heading = isReset ? 'Recuperación de contraseña' : 'Verifica tu correo electrónico';
  const greeting = params.recipientName ? `Hola ${escapeHtml(params.recipientName)},` : 'Hola,';

  const html = buildEmailLayout(
    heading,
    `
      <p style="margin-top: 0;">${greeting}</p>
      <p>${
        isReset
          ? 'Usa este código de 6 dígitos para definir una nueva contraseña en PlanEFIcador:'
          : 'Ingresa este código de 6 dígitos para completar tu registro en PlanEFIcador:'
      }</p>
      <div style="margin: 22px 0; text-align: center; background: #0F0F0F; color: #C7FF2E; font-size: 32px; font-weight: 800; letter-spacing: 8px; padding: 18px 14px; border-radius: 14px;">
        ${rawCode}
      </div>
      <p style="font-size: 13px; color: #808080;">Este código vence en 15 minutos. Si no solicitaste este correo, puedes ignorarlo con seguridad.</p>
    `
  );

  const text = `${heading}\n\nTu código de 6 dígitos en PlanEFIcador es: ${rawCode}\nVence en 15 minutos.`;

  const delivery = await sendTransactionalEmail(env, {
    to: normalizedEmail,
    subject,
    html,
    text,
  });

  if (!delivery.sent) {
    return {
      ok: false,
      status: 502,
      error: 'No pudimos enviar el correo con tu código en este momento. Intenta nuevamente en unos segundos.',
    };
  }

  return { ok: true };
}

export async function verifyAndConsumeEmailOtp(
  client: Client,
  params: { email: string; purpose: 'register' | 'password_reset'; code: string }
): Promise<{ valid: true } | { valid: false; reason: string }> {
  const normalizedEmail = normalizeEmail(params.email);
  const cleanedCode = params.code.trim();
  if (!isValidSixDigitCode(cleanedCode)) {
    return { valid: false, reason: 'Ingresa el código numérico de 6 dígitos enviado a tu correo.' };
  }

  const nowIso = new Date().toISOString();
  const res = await client.execute({
    sql: `SELECT id, code_hash, attempts, expires_at
          FROM email_verification_codes
          WHERE email = ? AND purpose = ? AND used_at IS NULL AND expires_at > ?
          ORDER BY created_at DESC
          LIMIT 1`,
    args: [normalizedEmail, params.purpose, nowIso],
  });

  if (res.rows.length === 0) {
    return {
      valid: false,
      reason: 'El código expiró o no existe. Solicita un nuevo código de 6 dígitos.',
    };
  }

  const row = res.rows[0];
  const id = String(row.id);
  const attempts = Number(row.attempts || 0);
  if (attempts >= OTP_MAX_ATTEMPTS) {
    return {
      valid: false,
      reason: 'Superaste el máximo de intentos para este código. Solicita uno nuevo.',
    };
  }

  const stored = String(row.code_hash || '');
  const [salt, expectedHex] = stored.split('$');
  if (!salt || !expectedHex) {
    return { valid: false, reason: 'Código inválido. Solicita uno nuevo.' };
  }

  const actualHex = crypto
    .createHash('sha256')
    .update(`${salt}:${normalizedEmail}:${params.purpose}:${cleanedCode}`)
    .digest('hex');

  const isMatch =
    actualHex.length === expectedHex.length &&
    crypto.timingSafeEqual(Buffer.from(actualHex, 'hex'), Buffer.from(expectedHex, 'hex'));

  if (!isMatch) {
    await client.execute({
      sql: `UPDATE email_verification_codes SET attempts = attempts + 1 WHERE id = ?`,
      args: [id],
    });
    return { valid: false, reason: 'El código ingresado no coincide. Revisa tu correo e intenta nuevamente.' };
  }

  await client.execute({
    sql: `UPDATE email_verification_codes SET used_at = ? WHERE id = ?`,
    args: [nowIso, id],
  });
  return { valid: true };
}

export async function sendWelcomeEmailAsync(env: EmailEnv, to: string, name: string): Promise<void> {
  if (!isTransactionalEmailConfigured(env)) return;
  await sendTransactionalEmail(env, {
    to,
    subject: '¡Bienvenido/a a PlanEFIcador!',
    html: buildEmailLayout(
      `¡Te damos la bienvenida, ${name}!`,
      `
        <p style="margin-top: 0;">Tu cuenta docente en PlanEFIcador ya está activa y sincronizada en la nube.</p>
        <p>Ya puedes crear planificaciones alineadas al currículum MINEDUC, generar rúbricas con escala chilena, armar tu planificación anual y compartir recursos con colegas.</p>
      `
    ),
    text: `¡Bienvenido/a ${name} a PlanEFIcador! Tu cuenta ya está activa y sincronizada en la nube.`,
  });
}

export async function sendPaymentReceiptEmailAsync(
  env: EmailEnv,
  params: { to: string; name: string; tier: string; amountCLP: number; billingLabel: string }
): Promise<void> {
  if (!isTransactionalEmailConfigured(env)) return;
  const formatted = `$${Math.round(params.amountCLP).toLocaleString('es-CL')} CLP`;
  await sendTransactionalEmail(env, {
    to: params.to,
    subject: `Plan ${params.tier.toUpperCase()} activado en PlanEFIcador`,
    html: buildEmailLayout(
      `¡Tu Plan ${params.tier.toUpperCase()} ya está activo!`,
      `
        <p style="margin-top: 0;">Hola ${escapeHtml(params.name)},</p>
        <p>Confirmamos la activación de tu <strong>Plan ${escapeHtml(params.tier.toUpperCase())}</strong> (${escapeHtml(params.billingLabel)}) por <strong>${formatted}</strong>.</p>
        <p>Todas las funciones de tu plan ya se encuentran desbloqueadas en tu cuenta.</p>
      `
    ),
    text: `Hola ${params.name}, tu Plan ${params.tier.toUpperCase()} (${params.billingLabel}) por ${formatted} ya está activo en PlanEFIcador.`,
  });
}

export async function sendSubscriptionReminderEmailAsync(
  env: EmailEnv,
  params: { to: string; name: string; tier: string; daysLeft: number; renewsAtIso: string }
): Promise<void> {
  if (!isTransactionalEmailConfigured(env)) return;
  const appUrl = (env.APP_URL || DEFAULT_PUBLIC_APP_URL).replace(/\/+$/, '');
  const formattedDate = params.renewsAtIso.slice(0, 10);
  const expired = params.daysLeft <= 0;
  const subject = expired
    ? `Tu Plan ${params.tier.toUpperCase()} venció en PlanEFIcador`
    : `Tu Plan ${params.tier.toUpperCase()} vence en ${params.daysLeft} ${params.daysLeft === 1 ? 'día' : 'días'}`;
  const heading = expired
    ? `Tu Plan ${params.tier.toUpperCase()} pasó a Base Gratis`
    : `Renueva tu Plan ${params.tier.toUpperCase()} antes del ${formattedDate}`;
  await sendTransactionalEmail(env, {
    to: params.to,
    subject,
    html: buildEmailLayout(
      heading,
      `
        <p style="margin-top: 0;">Hola ${escapeHtml(params.name)},</p>
        <p>${
          expired
            ? `Tu suscripción <strong>${escapeHtml(params.tier.toUpperCase())}</strong> venció el ${escapeHtml(formattedDate)}. Tus planificaciones y cursos siguen guardados y puedes reactivar tu plan cuando quieras.`
            : `Te recordamos que tu suscripción <strong>${escapeHtml(params.tier.toUpperCase())}</strong> vence el <strong>${escapeHtml(formattedDate)}</strong> (en ${params.daysLeft} ${params.daysLeft === 1 ? 'día' : 'días'}).`
        }</p>
        <p><a href="${escapeHtml(appUrl)}/app/planes" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#C7FF2E;color:#0F0F0F;text-decoration:none;font-weight:700;">Gestionar mi plan →</a></p>
      `
    ),
    text: `Hola ${params.name}, ${heading}. Gestiona tu plan en ${appUrl}/app/planes`,
  });
}

export async function runDailySubscriptionMaintenance(
  client: Client,
  env: EmailEnv & { MERCADOPAGO_ACCESS_TOKEN?: string }
): Promise<{ expiredDowngraded: number; mpReconciled: number; remindersSent: number }> {
  const now = new Date();
  const nowIso = now.toISOString();
  let expiredDowngraded = 0;
  let mpReconciled = 0;
  let remindersSent = 0;

  // 1. Downgrade expired non-auto-renew paid accounts
  const expiredRes = await client.execute({
    sql: `SELECT id, email, name, subscription_tier, role_mode, subscription_renews_at
          FROM users
          WHERE system_role != 'admin'
            AND subscription_tier != 'free'
            AND COALESCE(subscription_auto_renew, 0) = 0
            AND subscription_renews_at IS NOT NULL
            AND subscription_renews_at < ?
          LIMIT 200`,
    args: [nowIso],
  });

  for (const row of expiredRes.rows) {
    const userId = String(row.id);
    const prevTier = String(row.subscription_tier || 'plus');
    const nextRole = resolveEffectiveRoleMode(
      String(row.role_mode || 'docente') as UserRoleMode,
      'free'
    );
    await client.execute({
      sql: `UPDATE users
            SET subscription_tier = 'free',
                role_mode = ?,
                subscription_status = 'expired',
                subscription_auto_renew = 0,
                updated_at = ?
            WHERE id = ?`,
      args: [nextRole, nowIso, userId],
    });
    expiredDowngraded += 1;
    await sendSubscriptionReminderEmailAsync(env, {
      to: String(row.email),
      name: String(row.name || 'Docente'),
      tier: prevTier,
      daysLeft: 0,
      renewsAtIso: String(row.subscription_renews_at || nowIso),
    }).catch(() => {});
  }

  // 2. Reconcile overdue auto-renew Mercado Pago accounts (>48h past renewal date)
  const mpToken = env.MERCADOPAGO_ACCESS_TOKEN?.trim() || '';
  if (mpToken) {
    const overdueCutoff = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
    const zombieRes = await client.execute({
      sql: `SELECT id, email, name, subscription_tier, role_mode, subscription_preapproval_id, subscription_renews_at
            FROM users
            WHERE system_role != 'admin'
              AND subscription_tier != 'free'
              AND COALESCE(subscription_auto_renew, 0) = 1
              AND subscription_renews_at IS NOT NULL
              AND subscription_renews_at < ?
            LIMIT 50`,
      args: [overdueCutoff],
    });

    for (const row of zombieRes.rows) {
      const preapprovalId = row.subscription_preapproval_id ? String(row.subscription_preapproval_id) : '';
      if (!preapprovalId) continue;
      try {
        const mpRes = await fetch(
          `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
          {
            headers: {
              Authorization: `Bearer ${mpToken}`,
              Accept: 'application/json',
            },
            signal: AbortSignal.timeout(10000),
          }
        );
        if (!mpRes.ok) continue;
        const mpData = (await mpRes.json()) as { status?: string; next_payment_date?: string };
        const st = String(mpData.status || '').toLowerCase();
        const userId = String(row.id);
        if (st === 'authorized' && mpData.next_payment_date && mpData.next_payment_date > nowIso) {
          await client.execute({
            sql: `UPDATE users SET subscription_renews_at = ?, updated_at = ? WHERE id = ?`,
            args: [mpData.next_payment_date, nowIso, userId],
          });
          mpReconciled += 1;
        } else if (st === 'cancelled' || st === 'paused') {
          const nextRole = resolveEffectiveRoleMode(
            String(row.role_mode || 'docente') as UserRoleMode,
            'free'
          );
          await client.execute({
            sql: `UPDATE users
                  SET subscription_tier = 'free',
                      role_mode = ?,
                      subscription_status = ?,
                      subscription_auto_renew = 0,
                      updated_at = ?
                  WHERE id = ?`,
            args: [nextRole, st, nowIso, userId],
          });
          mpReconciled += 1;
        }
      } catch {
        // Retry on next daily cron run
      }
    }
  }

  // 3. Send 7-day and 2-day renewal reminders for non-auto-renew paid users
  if (isTransactionalEmailConfigured(env)) {
    const inEightDays = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000).toISOString();
    const upcomingRes = await client.execute({
      sql: `SELECT id, email, name, subscription_tier, subscription_renews_at
            FROM users
            WHERE system_role != 'admin'
              AND subscription_tier != 'free'
              AND COALESCE(subscription_auto_renew, 0) = 0
              AND subscription_renews_at IS NOT NULL
              AND subscription_renews_at > ?
              AND subscription_renews_at <= ?
            LIMIT 100`,
      args: [nowIso, inEightDays],
    });

    for (const row of upcomingRes.rows) {
      const renewsAt = String(row.subscription_renews_at);
      const daysLeft = Math.ceil((Date.parse(renewsAt) - now.getTime()) / (24 * 60 * 60 * 1000));
      if (daysLeft === 7 || daysLeft === 2) {
        await sendSubscriptionReminderEmailAsync(env, {
          to: String(row.email),
          name: String(row.name || 'Docente'),
          tier: String(row.subscription_tier || 'plus'),
          daysLeft,
          renewsAtIso: renewsAt,
        }).catch(() => {});
        remindersSent += 1;
      }
    }
  }

  return { expiredDowngraded, mpReconciled, remindersSent };
}

const ANALYTICS_FLUSH_BATCH_SIZE = 15;
const ANALYTICS_FLUSH_INTERVAL_MS = 3_000;
const ANALYTICS_MAX_QUEUE = 150;

interface QueuedAnalyticsStatement {
  sql: string;
  args: (string | null)[];
}

let analyticsQueueClient: Client | null = null;
const analyticsQueue: QueuedAnalyticsStatement[] = [];
let analyticsFlushTimer: ReturnType<typeof setTimeout> | null = null;

async function flushAnalyticsQueue(): Promise<void> {
  if (analyticsFlushTimer) {
    clearTimeout(analyticsFlushTimer);
    analyticsFlushTimer = null;
  }
  const client = analyticsQueueClient;
  if (!client || analyticsQueue.length === 0) return;
  const batch = analyticsQueue.splice(0, analyticsQueue.length);
  try {
    await client.batch(batch, 'write');
  } catch {
    // Non-blocking analytics
  }
}

export async function recordAnalyticsEvent(
  client: Client,
  params: { userId?: string | null; eventName: string; meta?: Record<string, unknown> }
): Promise<void> {
  if (!ALLOWED_ANALYTICS_EVENTS.has(params.eventName)) return;
  analyticsQueueClient = client;
  if (analyticsQueue.length >= ANALYTICS_MAX_QUEUE) {
    analyticsQueue.shift();
  }
  analyticsQueue.push({
    sql: `INSERT INTO analytics_events (id, user_id, event_name, meta_json, created_at)
          VALUES (?, ?, ?, ?, ?)`,
    args: [
      `evt_${crypto.randomUUID()}`,
      params.userId || null,
      params.eventName,
      params.meta ? JSON.stringify(params.meta).slice(0, 600) : null,
      new Date().toISOString(),
    ],
  });

  if (analyticsQueue.length >= ANALYTICS_FLUSH_BATCH_SIZE) {
    void flushAnalyticsQueue();
  } else if (!analyticsFlushTimer) {
    analyticsFlushTimer = setTimeout(() => {
      void flushAnalyticsQueue();
    }, ANALYTICS_FLUSH_INTERVAL_MS);
    if (typeof analyticsFlushTimer.unref === 'function') {
      analyticsFlushTimer.unref();
    }
  }
}

export async function recordClientError(
  client: Client,
  params: {
    userId?: string | null;
    source: string;
    message: string;
    route?: string;
    stackSnippet?: string;
  }
): Promise<void> {
  try {
    await client.execute({
      sql: `INSERT INTO client_error_logs (id, user_id, source, message, route, stack_snippet, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        `err_${crypto.randomUUID()}`,
        params.userId || null,
        params.source.slice(0, 40),
        params.message.slice(0, 400),
        params.route ? params.route.slice(0, 160) : null,
        params.stackSnippet ? params.stackSnippet.slice(0, 600) : null,
        new Date().toISOString(),
      ],
    });
  } catch {
    // Never fail caller when logging errors
  }
}

const RESOLVED_REFERRAL_CACHE_MAX = 2_000;
const resolvedReferralUsers = new Set<string>();

const ROOM_SNAPSHOT_CACHE_MAX = 500;
const lastRoomSnapshotTs = new Map<string, number>();

function setRoomSnapshotTimestamp(roomId: string, tsMs: number) {
  if (lastRoomSnapshotTs.size >= ROOM_SNAPSHOT_CACHE_MAX) {
    const oldestKey = lastRoomSnapshotTs.keys().next().value;
    if (oldestKey) lastRoomSnapshotTs.delete(oldestKey);
  }
  lastRoomSnapshotTs.set(roomId, tsMs);
}

function markReferralResolved(userId: string) {
  if (resolvedReferralUsers.size >= RESOLVED_REFERRAL_CACHE_MAX) {
    const first = resolvedReferralUsers.values().next().value;
    if (first) resolvedReferralUsers.delete(first);
  }
  resolvedReferralUsers.add(userId);
}

export function clearReferralCacheForUser(userId: string): void {
  resolvedReferralUsers.delete(userId);
}

export async function maybeQualifyReferralAndReward(
  client: Client,
  referredUserId: string,
  env: EmailEnv
): Promise<void> {
  if (resolvedReferralUsers.has(referredUserId)) return;
  try {
    const refRes = await client.execute({
      sql: `SELECT id, referrer_user_id, status FROM referrals WHERE referred_user_id = ? LIMIT 1`,
      args: [referredUserId],
    });
    if (refRes.rows.length === 0) {
      markReferralResolved(referredUserId);
      return;
    }

    const row = refRes.rows[0];
    if (String(row.status) !== 'registered') {
      markReferralResolved(referredUserId);
      return;
    }

    const now = new Date().toISOString();
    const referrerId = String(row.referrer_user_id);

    await client.execute({
      sql: `UPDATE referrals SET status = 'qualified', qualified_at = ? WHERE id = ?`,
      args: [now, String(row.id)],
    });
    markReferralResolved(referredUserId);

    const unrewardedRes = await client.execute({
      sql: `SELECT id FROM referrals
            WHERE referrer_user_id = ? AND status = 'qualified'
            ORDER BY qualified_at ASC
            LIMIT 3`,
      args: [referrerId],
    });

    if (unrewardedRes.rows.length < 3) return;

    const idsToReward = unrewardedRes.rows.map((r) => String(r.id));
    const userRes = await client.execute({
      sql: `SELECT id, email, name, subscription_tier, role_mode, subscription_renews_at FROM users WHERE id = ? LIMIT 1`,
      args: [referrerId],
    });
    if (userRes.rows.length === 0) return;

    const u = userRes.rows[0];
    const currentTier = String(u.subscription_tier || 'free') as SubscriptionTier;
    const targetTier: SubscriptionTier =
      currentTier === 'pro' ? 'pro' : currentTier === 'coach' ? 'coach' : 'plus';
    const currentRenewsAt = u.subscription_renews_at ? String(u.subscription_renews_at) : null;
    const baseFrom =
      currentRenewsAt && !isSubscriptionExpired(currentRenewsAt, now) ? currentRenewsAt : now;
    const nextRenewsAt = computeNextMonthlyRenewalISO(baseFrom, 1);
    const nextRole = resolveEffectiveRoleMode(
      String(u.role_mode || 'docente') as UserRoleMode,
      targetTier
    );

    const claimRes = await client.execute({
      sql: `UPDATE referrals
            SET status = 'rewarded', rewarded_at = ?
            WHERE id IN (?, ?, ?) AND status = 'qualified'`,
      args: [now, idsToReward[0], idsToReward[1], idsToReward[2]],
    });
    if (Number(claimRes.rowsAffected || 0) < 3) {
      return;
    }

    await client.execute({
      sql: `UPDATE users
            SET subscription_tier = ?,
                role_mode = ?,
                subscription_status = 'active',
                subscription_provider = COALESCE(subscription_provider, 'referral_reward'),
                subscription_renews_at = ?,
                updated_at = ?
            WHERE id = ?`,
      args: [targetTier, nextRole, nextRenewsAt, now, referrerId],
    });

    await sendPaymentReceiptEmailAsync(env, {
      to: String(u.email),
      name: String(u.name || 'Docente'),
      tier: targetTier,
      amountCLP: 0,
      billingLabel: 'Recompensa por 3 colegas referidos (+1 mes gratis)',
    }).catch(() => {});
  } catch {
    // Never interrupt plan saving on referral bonus errors
  }
}

export async function handlePublicCatalogRequest(
  request: Request,
  client: Client,
  pathname: string
): Promise<Response | null> {
  const url = new URL(request.url);
  if (pathname === '/api/public/catalog' && request.method.toUpperCase() === 'GET') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 80);
    const level = (url.searchParams.get('level') || '').trim();
    const context = (url.searchParams.get('context') || '').trim();

    const res = await client.execute({
      sql: `SELECT p.id, p.user_id AS author_id, p.payload_json, p.updated_at,
                   u.name AS author_name, u.handle AS author_handle, u.institution AS author_institution,
                   u.avatar_initials AS author_initials, u.avatar_color AS author_color, u.avatar_url AS author_avatar_url
            FROM lesson_plans p
            INNER JOIN users u ON u.id = p.user_id
            WHERE p.is_public = 1
            ORDER BY p.updated_at DESC
            LIMIT 120`,
      args: [],
    });

    const items: CatalogPlanItem[] = [];
    const seenKeys = new Set<string>();
    for (const row of res.rows) {
      try {
        const plan = JSON.parse(String(row.payload_json || '{}')) as LessonPlan;
        plan.id = String(row.id);
        plan.isPublic = true;
        plan.updatedAt = String(row.updated_at || plan.updatedAt || '');

        if (level && level !== 'Todos' && plan.level !== level) continue;
        if (context && context !== 'todos' && plan.context !== context) continue;
        if (q) {
          const hay = [
            plan.title,
            plan.level,
            plan.subject,
            plan.unidad,
            plan.objetivoClase,
            plan.oaCodes.join(' '),
            String(row.author_name || ''),
            String(row.author_institution || ''),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }

        const dedupKey = `${(plan.title || '').trim().toLowerCase()}::${(plan.objetivoClase || '').trim().toLowerCase().slice(0, 80)}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);

        items.push({
          id: plan.id,
          plan,
          authorId: String(row.author_id || ''),
          authorName: String(row.author_name || 'Docente'),
          authorHandle: String(row.author_handle || '@docente'),
          authorInstitution: String(row.author_institution || 'PlanEFIcador'),
          authorInitials: String(row.author_initials || 'PE'),
          authorColor: String(row.author_color || '#0F0F0F'),
          authorAvatarUrl: row.author_avatar_url ? String(row.author_avatar_url) : null,
          updatedAt: plan.updatedAt,
        });
      } catch {
        // Skip invalid payload
      }
    }

    return jsonResp({ items: items.slice(0, 60) });
  }

  const singleMatch = pathname.match(/^\/api\/public\/catalog\/([^/]+)$/);
  if (singleMatch && request.method.toUpperCase() === 'GET') {
    const planId = decodeURIComponent(singleMatch[1]).trim();
    const res = await client.execute({
      sql: `SELECT p.id, p.user_id AS author_id, p.payload_json, p.updated_at,
                   u.name AS author_name, u.handle AS author_handle, u.institution AS author_institution,
                   u.avatar_initials AS author_initials, u.avatar_color AS author_color, u.avatar_url AS author_avatar_url
            FROM lesson_plans p
            INNER JOIN users u ON u.id = p.user_id
            WHERE p.id = ? AND p.is_public = 1
            LIMIT 1`,
      args: [planId],
    });
    if (res.rows.length === 0) {
      return jsonResp({ error: 'Planificación pública no encontrada.' }, 404);
    }
    const row = res.rows[0];
    const plan = JSON.parse(String(row.payload_json || '{}')) as LessonPlan;
    plan.id = String(row.id);
    plan.isPublic = true;
    plan.updatedAt = String(row.updated_at || plan.updatedAt || '');

    const item: CatalogPlanItem = {
      id: plan.id,
      plan,
      authorId: String(row.author_id || ''),
      authorName: String(row.author_name || 'Docente'),
      authorHandle: String(row.author_handle || '@docente'),
      authorInstitution: String(row.author_institution || 'PlanEFIcador'),
      authorInitials: String(row.author_initials || 'PE'),
      authorColor: String(row.author_color || '#0F0F0F'),
      authorAvatarUrl: row.author_avatar_url ? String(row.author_avatar_url) : null,
      updatedAt: plan.updatedAt,
    };
    return jsonResp({ item });
  }

  return null;
}

export async function handleSitemapRequest(
  request: Request,
  client: Client,
  appUrl?: string
): Promise<Response> {
  let origin = DEFAULT_PUBLIC_APP_URL;
  const configured = (appUrl || '').trim();
  if (configured && /^https?:\/\//i.test(configured) && !configured.startsWith('MY_')) {
    try {
      origin = new URL(configured).origin;
    } catch {
      origin = new URL(request.url).origin;
    }
  } else {
    try {
      origin = new URL(request.url).origin;
    } catch {
      // keep default
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    { loc: `${origin}/`, lastmod: today, changefreq: 'weekly', priority: '1.0' },
    { loc: `${origin}/catalogo`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${origin}/privacidad`, lastmod: today, changefreq: 'monthly', priority: '0.4' },
    { loc: `${origin}/terminos`, lastmod: today, changefreq: 'monthly', priority: '0.4' },
  ];

  try {
    const [plansRes, profilesRes] = await Promise.all([
      client.execute({
        sql: `SELECT id, updated_at FROM lesson_plans WHERE is_public = 1 ORDER BY updated_at DESC LIMIT 200`,
        args: [],
      }),
      client.execute({
        sql: `SELECT DISTINCT u.handle, u.updated_at
              FROM users u
              INNER JOIN lesson_plans p ON p.user_id = u.id AND p.is_public = 1
              ORDER BY u.updated_at DESC
              LIMIT 100`,
        args: [],
      }),
    ]);

    for (const row of plansRes.rows) {
      const id = encodeURIComponent(String(row.id));
      const lastmod = String(row.updated_at || today).slice(0, 10);
      urls.push({
        loc: `${origin}/catalogo/${id}`,
        lastmod,
        changefreq: 'weekly',
        priority: '0.8',
      });
    }

    for (const row of profilesRes.rows) {
      const slug = String(row.handle || '').replace(/^@/, '');
      if (!slug) continue;
      const lastmod = String(row.updated_at || today).slice(0, 10);
      urls.push({
        loc: `${origin}/u/${encodeURIComponent(slug)}`,
        lastmod,
        changefreq: 'weekly',
        priority: '0.6',
      });
    }
  } catch {
    // Still return core static URLs if DB query fails
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=600',
    },
  });
}

function sanitizeCourse(raw: Partial<Course>, fallbackId: string): Course {
  return {
    id: String(raw.id || fallbackId).slice(0, 120),
    name: String(raw.name || 'Curso sin nombre').trim().slice(0, 100),
    level: (raw.level || '5° Básico') as Course['level'],
    context: raw.context === 'academia' ? 'academia' : 'escolar',
    institution: String(raw.institution || '').trim().slice(0, 120),
    schedule: Array.isArray(raw.schedule)
      ? raw.schedule.slice(0, 30).map((slot, idx) => {
          const day = Number(slot?.dayOfWeek);
          const safeDay = (day >= 1 && day <= 7 ? Math.round(day) : 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
          return {
            id: String(slot?.id || `slot-${idx}`).slice(0, 80),
            dayOfWeek: safeDay,
            startTime: String(slot?.startTime || '08:00').slice(0, 16),
            endTime: String(slot?.endTime || '09:30').slice(0, 16),
            location: String(slot?.location || '').slice(0, 120),
          };
        })
      : [],
    students: Array.isArray(raw.students)
      ? raw.students.slice(0, 120).map((s, idx) => {
          const rawCode = String(s?.publicCode || '').trim().toUpperCase();
          const safePublicCode = /^[A-Z]{2,4}-[A-Z0-9]{4,6}$/.test(rawCode) ? rawCode : undefined;
          const hp = s?.healthProfile && typeof s.healthProfile === 'object' ? s.healthProfile : undefined;
          const safeHealthProfile = hp
            ? {
                weightKg:
                  typeof hp.weightKg === 'number' && Number.isFinite(hp.weightKg)
                    ? Math.max(10, Math.min(300, hp.weightKg))
                    : null,
                heightCm:
                  typeof hp.heightCm === 'number' && Number.isFinite(hp.heightCm)
                    ? Math.max(50, Math.min(250, Math.round(hp.heightCm)))
                    : null,
                allergies: hp.allergies ? String(hp.allergies).slice(0, 300) : '',
                injuries: hp.injuries ? String(hp.injuries).slice(0, 300) : '',
                trainingGoal: hp.trainingGoal ? String(hp.trainingGoal).slice(0, 200) : '',
                emergencyContact: hp.emergencyContact ? String(hp.emergencyContact).slice(0, 160) : '',
                consentStatus:
                  hp.consentStatus === 'autorizado' ||
                  hp.consentStatus === 'pendiente' ||
                  hp.consentStatus === 'no_aplica'
                    ? hp.consentStatus
                    : undefined,
                consentHolderName: hp.consentHolderName
                  ? String(hp.consentHolderName).slice(0, 100)
                  : undefined,
                consentRecordedAt: hp.consentRecordedAt
                  ? String(hp.consentRecordedAt).slice(0, 40)
                  : undefined,
                updatedAt: hp.updatedAt ? String(hp.updatedAt).slice(0, 40) : undefined,
              }
            : undefined;

          return {
            id: String(s?.id || `st-${idx}`).slice(0, 80),
            name: String(s?.name || 'Estudiante').slice(0, 100),
            identifier: String(s?.identifier || '').slice(0, 40),
            publicCode: safePublicCode,
            attendancePct: Math.max(0, Math.min(100, Number(s?.attendancePct ?? 100))),
            notes: String(s?.notes || '').slice(0, 400),
            grades: Array.isArray(s?.grades)
              ? s.grades.slice(0, 40).map((g, gi) => ({
                  id: String(g?.id || `g-${gi}`).slice(0, 80),
                  title: String(g?.title || 'Evaluación').slice(0, 100),
                  date: String(g?.date || '').slice(0, 30),
                  score: Math.max(1, Math.min(7, Number(g?.score ?? 4))),
                  category:
                    g?.category === 'Teórica' ||
                    g?.category === 'Actitudinal' ||
                    g?.category === 'Test Físico'
                      ? g.category
                      : 'Práctica',
                }))
              : [],
            healthProfile: safeHealthProfile,
            monthlyFeeCLP:
              typeof s?.monthlyFeeCLP === 'number' && Number.isFinite(s.monthlyFeeCLP)
                ? Math.max(0, Math.min(5_000_000, Math.round(s.monthlyFeeCLP)))
                : null,
            paymentStatus:
              s?.paymentStatus === 'al_dia' ||
              s?.paymentStatus === 'pendiente' ||
              s?.paymentStatus === 'vencido'
                ? s.paymentStatus
                : undefined,
            nextPaymentDue: s?.nextPaymentDue ? String(s.nextPaymentDue).slice(0, 20) : null,
            paymentHistory: Array.isArray(s?.paymentHistory)
              ? s.paymentHistory.slice(0, 24).map((p, pi) => ({
                  id: String(p?.id || `pay-${pi}`).slice(0, 80),
                  monthKey: String(p?.monthKey || '').slice(0, 10),
                  amountCLP: Math.max(0, Math.min(5_000_000, Math.round(Number(p?.amountCLP || 0)))),
                  status:
                    p?.status === 'al_dia' || p?.status === 'pendiente' || p?.status === 'vencido'
                      ? p.status
                      : 'al_dia',
                  paidAt: p?.paidAt ? String(p.paidAt).slice(0, 20) : null,
                  note: p?.note ? String(p.note).slice(0, 160) : undefined,
                }))
              : undefined,
          };
        })
      : [],
    fitnessAssessments: Array.isArray(raw.fitnessAssessments)
      ? raw.fitnessAssessments.slice(0, 500).map((f, fi) => ({
          id: String(f?.id || `fit-${fi}`).slice(0, 80),
          studentId: String(f?.studentId || '').slice(0, 80),
          testId: f?.testId || 'circuito_oa',
          phase:
            f?.phase === 'intermedia' || f?.phase === 'final' ? f.phase : 'diagnostica',
          value: Number.isFinite(Number(f?.value)) ? Number(f.value) : 0,
          grade: Math.max(1, Math.min(7, Number(f?.grade ?? 4))),
          date: String(f?.date || '').slice(0, 20),
          notes: f?.notes ? String(f.notes).slice(0, 200) : undefined,
        }))
      : undefined,
    attendanceSessions:
      raw.attendanceSessions && typeof raw.attendanceSessions === 'object'
        ? Object.fromEntries(
            Object.entries(raw.attendanceSessions)
              .slice(0, 180)
              .map(([dateKey, ids]) => [
                String(dateKey).slice(0, 20),
                Array.isArray(ids) ? ids.slice(0, 120).map((id) => String(id).slice(0, 80)) : [],
              ])
          )
        : undefined,
    rpeSessions: Array.isArray(raw.rpeSessions)
      ? raw.rpeSessions.slice(0, 150).map((r, ri) => ({
          id: String(r?.id || `rpe-${ri}`).slice(0, 80),
          date: String(r?.date || '').slice(0, 20),
          title: String(r?.title || 'Sesión').slice(0, 120),
          durationMinutes: Math.max(5, Math.min(300, Math.round(Number(r?.durationMinutes || 60)))),
          rpe: Math.max(1, Math.min(10, Number(r?.rpe || 6))),
          mesocycleName: r?.mesocycleName ? String(r.mesocycleName).slice(0, 80) : undefined,
          notes: r?.notes ? String(r.notes).slice(0, 240) : undefined,
        }))
      : undefined,
  };
}

function sanitizeCalendarEvent(raw: Partial<CalendarEvent>, fallbackId: string): CalendarEvent {
  return {
    id: String(raw.id || fallbackId).slice(0, 120),
    title: String(raw.title || 'Actividad').trim().slice(0, 160),
    date: String(raw.date || new Date().toISOString().slice(0, 10)).slice(0, 30),
    startTime: String(raw.startTime || '09:00').slice(0, 16),
    endTime: String(raw.endTime || '10:30').slice(0, 16),
    courseId: raw.courseId ? String(raw.courseId).slice(0, 120) : undefined,
    planId: raw.planId ? String(raw.planId).slice(0, 120) : undefined,
    type:
      raw.type === 'examen' ||
      raw.type === 'entrenamiento' ||
      raw.type === 'recordatorio'
        ? raw.type
        : 'clase',
    notes: String(raw.notes || '').slice(0, 1000),
    reminderDaysBefore: Math.max(0, Math.min(30, Math.round(Number(raw.reminderDaysBefore ?? 1)))),
    completed: Boolean(raw.completed),
  };
}

function sanitizeAnnualUnit(raw: Partial<AnnualUnit>, fallbackId: string): AnnualUnit {
  const year = Number(raw.year);
  const startMonth = Math.max(1, Math.min(12, Math.round(Number(raw.startMonth || 3))));
  const endMonth = Math.max(startMonth, Math.min(12, Math.round(Number(raw.endMonth || startMonth))));
  const planned = Math.max(1, Math.min(80, Math.round(Number(raw.plannedSessions || 8))));
  const now = new Date().toISOString();

  return {
    id: String(raw.id || fallbackId).slice(0, 120),
    year: Number.isFinite(year) && year >= 2020 && year <= 2035 ? Math.round(year) : new Date().getFullYear(),
    semester: raw.semester === 2 ? 2 : 1,
    title: String(raw.title || 'Unidad sin título').trim().slice(0, 140),
    level: (raw.level || '5° Básico') as AnnualUnit['level'],
    subject: (raw.subject || 'Educación Física y Salud') as AnnualUnit['subject'],
    courseId: raw.courseId ? String(raw.courseId).slice(0, 120) : '',
    startMonth,
    endMonth,
    oaCodes: Array.isArray(raw.oaCodes)
      ? raw.oaCodes.map((c) => String(c).slice(0, 40)).slice(0, 20)
      : [],
    objectivesSummary: String(raw.objectivesSummary || '').slice(0, 1200),
    assessmentStrategy: String(raw.assessmentStrategy || '').slice(0, 400),
    plannedSessions: planned,
    linkedPlanIds: Array.isArray(raw.linkedPlanIds)
      ? raw.linkedPlanIds.map((p) => String(p).slice(0, 120)).slice(0, 50)
      : [],
    color: String(raw.color || '#C7FF2E').slice(0, 20),
    updatedAt: now,
  };
}

export async function handleWorkspaceCloudRequest(params: {
  request: Request;
  client: Client;
  user: AuthUser;
  pathname: string;
  readJsonBody: (req: Request) => Promise<Record<string, unknown>>;
  formatRelativeTimeEs: (iso: string) => string;
}): Promise<Response | null> {
  const { request, client, user, pathname, readJsonBody, formatRelativeTimeEs } = params;
  const method = request.method.toUpperCase();
  const planCaps = getPlanCapabilities(user.subscriptionTier);
  const isAdminUser = Boolean(user.isAdmin);

  // --- COURSES CRUD ---
  if (pathname === '/api/courses' && method === 'GET') {
    const res = await client.execute({
      sql: `SELECT id, payload_json FROM courses WHERE user_id = ? ORDER BY updated_at DESC LIMIT 100`,
      args: [user.id],
    });
    const courses: Course[] = [];
    for (const row of res.rows) {
      try {
        const parsed = JSON.parse(String(row.payload_json || '{}')) as Course;
        parsed.id = String(row.id);
        courses.push(parsed);
      } catch {
        // skip
      }
    }
    return jsonResp({ courses });
  }

  const courseMatch = pathname.match(/^\/api\/courses\/([^/]+)$/);
  if (courseMatch && method === 'PUT') {
    const courseId = decodeURIComponent(courseMatch[1]).trim();
    const body = await readJsonBody(request);
    const rawCourse = (body.course && typeof body.course === 'object' ? body.course : body) as Partial<Course>;
    const course = sanitizeCourse(rawCourse, courseId);
    course.id = courseId;

    // Enforce backend paywall on premium course/client fields while preserving free roster/attendance access
    if (!isAdminUser && !planCaps.canUseCoursesAndGrades) {
      course.evaluations = [];
      course.schedule = [];
      course.students = course.students.map((st) => ({
        ...st,
        grades: {},
        evaluationIndicators: {},
        fitnessAssessments: [],
        rpeSessions: [],
        paymentHistory: [],
        healthProfile: undefined,
      }));
    } else if (!isAdminUser && !planCaps.canUseClientBillingAndHealth) {
      course.students = course.students.map((st) => ({
        ...st,
        rpeSessions: [],
        paymentHistory: [],
        healthProfile: undefined,
        monthlyFeeCLP: undefined,
      }));
    }

    const now = new Date().toISOString();
    const upsertRes = await client.execute({
      sql: `INSERT INTO courses (id, user_id, name, level, context, institution, payload_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              level = excluded.level,
              context = excluded.context,
              institution = excluded.institution,
              payload_json = excluded.payload_json,
              updated_at = excluded.updated_at
            WHERE courses.user_id = excluded.user_id`,
      args: [course.id, user.id, course.name, course.level, course.context, course.institution, JSON.stringify(course), now, now],
    });
    if (Number(upsertRes.rowsAffected || 0) === 0) {
      return jsonResp({ error: 'No tienes permiso para editar este curso.' }, 403);
    }
    void recordAnalyticsEvent(client, { userId: user.id, eventName: 'course_saved' });
    return jsonResp({ course });
  }

  if (courseMatch && method === 'DELETE') {
    const courseId = decodeURIComponent(courseMatch[1]).trim();
    await client.execute({
      sql: `DELETE FROM courses WHERE id = ? AND user_id = ?`,
      args: [courseId, user.id],
    });
    return jsonResp({ ok: true, id: courseId });
  }

  // --- CALENDAR EVENTS CRUD ---
  if (pathname === '/api/events' && method === 'GET') {
    const res = await client.execute({
      sql: `SELECT id, payload_json FROM calendar_events WHERE user_id = ? ORDER BY event_date ASC LIMIT 250`,
      args: [user.id],
    });
    const events: CalendarEvent[] = [];
    for (const row of res.rows) {
      try {
        const parsed = JSON.parse(String(row.payload_json || '{}')) as CalendarEvent;
        parsed.id = String(row.id);
        events.push(parsed);
      } catch {
        // skip
      }
    }
    return jsonResp({ events });
  }

  const eventMatch = pathname.match(/^\/api\/events\/([^/]+)$/);
  if (eventMatch && method === 'PUT') {
    if (!isAdminUser && !planCaps.canUseCalendar) {
      return jsonResp(
        { error: 'El calendario docente requiere Plan Plus, Entrenador o Pro.' },
        403
      );
    }
    const eventId = decodeURIComponent(eventMatch[1]).trim();
    const body = await readJsonBody(request);
    const rawEvent = (body.event && typeof body.event === 'object' ? body.event : body) as Partial<CalendarEvent>;
    const event = sanitizeCalendarEvent(rawEvent, eventId);
    event.id = eventId;
    const now = new Date().toISOString();
    const upsertRes = await client.execute({
      sql: `INSERT INTO calendar_events (id, user_id, title, event_date, type, payload_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              title = excluded.title,
              event_date = excluded.event_date,
              type = excluded.type,
              payload_json = excluded.payload_json,
              updated_at = excluded.updated_at
            WHERE calendar_events.user_id = excluded.user_id`,
      args: [event.id, user.id, event.title, event.date, event.type, JSON.stringify(event), now, now],
    });
    if (Number(upsertRes.rowsAffected || 0) === 0) {
      return jsonResp({ error: 'No tienes permiso para editar este evento.' }, 403);
    }
    return jsonResp({ event });
  }

  if (eventMatch && method === 'DELETE') {
    const eventId = decodeURIComponent(eventMatch[1]).trim();
    await client.execute({
      sql: `DELETE FROM calendar_events WHERE id = ? AND user_id = ?`,
      args: [eventId, user.id],
    });
    return jsonResp({ ok: true, id: eventId });
  }

  // --- ANNUAL UNITS CRUD ---
  if (pathname === '/api/annual-units' && method === 'GET') {
    const res = await client.execute({
      sql: `SELECT id, payload_json, updated_at FROM annual_units WHERE user_id = ? ORDER BY year DESC, semester ASC, updated_at DESC LIMIT 120`,
      args: [user.id],
    });
    const units: AnnualUnit[] = [];
    for (const row of res.rows) {
      try {
        const parsed = JSON.parse(String(row.payload_json || '{}')) as AnnualUnit;
        parsed.id = String(row.id);
        parsed.updatedAt = String(row.updated_at || parsed.updatedAt || '');
        units.push(parsed);
      } catch {
        // skip
      }
    }
    return jsonResp({ units });
  }

  const unitMatch = pathname.match(/^\/api\/annual-units\/([^/]+)$/);
  if (unitMatch && method === 'PUT') {
    const unitId = decodeURIComponent(unitMatch[1]).trim();
    const body = await readJsonBody(request);
    const rawUnit = (body.unit && typeof body.unit === 'object' ? body.unit : body) as Partial<AnnualUnit>;
    const unit = sanitizeAnnualUnit(rawUnit, unitId);
    unit.id = unitId;
    const upsertRes = await client.execute({
      sql: `INSERT INTO annual_units (id, user_id, year, semester, title, payload_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              year = excluded.year,
              semester = excluded.semester,
              title = excluded.title,
              payload_json = excluded.payload_json,
              updated_at = excluded.updated_at
            WHERE annual_units.user_id = excluded.user_id`,
      args: [unit.id, user.id, unit.year, unit.semester, unit.title, JSON.stringify(unit), unit.updatedAt, unit.updatedAt],
    });
    if (Number(upsertRes.rowsAffected || 0) === 0) {
      return jsonResp({ error: 'No tienes permiso para editar esta unidad anual.' }, 403);
    }
    void recordAnalyticsEvent(client, { userId: user.id, eventName: 'annual_unit_saved' });
    return jsonResp({ unit });
  }

  if (unitMatch && method === 'DELETE') {
    const unitId = decodeURIComponent(unitMatch[1]).trim();
    await client.execute({
      sql: `DELETE FROM annual_units WHERE id = ? AND user_id = ?`,
      args: [unitId, user.id],
    });
    return jsonResp({ ok: true, id: unitId });
  }

  // --- MULTI-USER COLLABORATIVE ROOMS ---
  const ALLOWED_REACTIONS = new Set(['👍', '✅', '💡', '❤️']);

  const mapCollabMsgRow = (m: Record<string, unknown>): CollabChatMessage => {
    let reactions: Record<string, string[]> = {};
    try {
      const parsed = JSON.parse(String(m.reactions_json || '{}'));
      if (parsed && typeof parsed === 'object') {
        reactions = parsed as Record<string, string[]>;
      }
    } catch {
      reactions = {};
    }
    const createdAtIso = String(m.created_at || new Date().toISOString());
    return {
      id: String(m.id),
      senderId: String(m.sender_id),
      senderName: String(m.sender_name || 'Docente'),
      senderInitials: String(m.sender_initials || 'PE'),
      senderColor: String(m.sender_color || '#0F0F0F'),
      senderAvatarUrl: m.sender_avatar_url ? String(m.sender_avatar_url) : null,
      text: String(m.text),
      sectionTag: m.section_tag ? String(m.section_tag) : undefined,
      replyToId: m.reply_to_id ? String(m.reply_to_id) : null,
      replyToAuthor: m.reply_to_author ? String(m.reply_to_author) : null,
      replyToSnippet: m.reply_to_snippet ? String(m.reply_to_snippet) : null,
      isPinned: Number(m.is_pinned || 0) === 1,
      reactions,
      createdAt: formatRelativeTimeEs(createdAtIso),
      createdAtIso,
    };
  };

  const fetchRoomMessages = async (roomId: string): Promise<CollabChatMessage[]> => {
    const msgRes = await client.execute({
      sql: `SELECT m.id, m.sender_id, m.text, m.section_tag, m.reply_to_id,
                   m.reply_to_author, m.reply_to_snippet, m.is_pinned, m.reactions_json,
                   m.created_at,
                   u.name AS sender_name, u.avatar_initials AS sender_initials,
                   u.avatar_color AS sender_color, u.avatar_url AS sender_avatar_url
            FROM collab_messages m
            INNER JOIN users u ON u.id = m.sender_id
            WHERE m.room_id = ?
            ORDER BY m.created_at ASC
            LIMIT 150`,
      args: [roomId],
    });
    return msgRes.rows.map((row) => mapCollabMsgRow(row as unknown as Record<string, unknown>));
  };

  const fetchMessagesForRooms = async (
    roomIds: string[]
  ): Promise<Map<string, CollabChatMessage[]>> => {
    const grouped = new Map<string, CollabChatMessage[]>();
    if (roomIds.length === 0) return grouped;
    const placeholders = roomIds.map(() => '?').join(', ');
    const msgRes = await client.execute({
      sql: `SELECT m.id, m.room_id, m.sender_id, m.text, m.section_tag, m.reply_to_id,
                   m.reply_to_author, m.reply_to_snippet, m.is_pinned, m.reactions_json,
                   m.created_at,
                   u.name AS sender_name, u.avatar_initials AS sender_initials,
                   u.avatar_color AS sender_color, u.avatar_url AS sender_avatar_url
            FROM collab_messages m
            INNER JOIN users u ON u.id = m.sender_id
            WHERE m.room_id IN (${placeholders})
            ORDER BY m.created_at ASC`,
      args: roomIds,
    });
    for (const row of msgRes.rows) {
      const rec = row as unknown as Record<string, unknown>;
      const rId = String(rec.room_id || '');
      if (!rId) continue;
      const list = grouped.get(rId) ?? [];
      if (list.length < 150) {
        list.push(mapCollabMsgRow(rec));
        grouped.set(rId, list);
      }
    }
    return grouped;
  };

  const ALLOWED_PLAN_PATCH_KEYS = new Set<string>([
    'title',
    'context',
    'templateId',
    'courseId',
    'date',
    'status',
    'unidad',
    'level',
    'subject',
    'oaCodes',
    'oaText',
    'studentCount',
    'durationMinutes',
    'inicioMinutes',
    'desarrolloMinutes',
    'cierreMinutes',
    'objetivoClase',
    'aptitudesHabilidades',
    'actitudes',
    'inicio',
    'desarrollo',
    'cierre',
    'evaluacion',
    'instrumentoEvaluacion',
    'recursos',
    'adaptacionesDUA',
    'customFields',
    'lastGeminiVerdict',
    'trainingSpec',
  ]);

  if (pathname === '/api/collab/rooms' && method === 'GET') {
    const roomsRes = await client.execute({
      sql: `SELECT id, owner_id, title, collaborator_ids_json, plan_json, last_activity, updated_at
            FROM collab_rooms
            WHERE owner_id = ? OR collaborator_ids_json LIKE ?
            ORDER BY updated_at DESC
            LIMIT 40`,
      args: [user.id, `%"${user.id}"%`],
    });

    const eligibleRows: Array<{
      roomId: string;
      ownerId: string;
      title: string;
      collaboratorIds: string[];
      plan: LessonPlan;
      updatedAtIso: string;
    }> = [];

    for (const row of roomsRes.rows) {
      try {
        const roomId = String(row.id);
        const ownerId = String(row.owner_id);
        const collaboratorIds = JSON.parse(String(row.collaborator_ids_json || '[]')) as string[];
        if (ownerId !== user.id && !collaboratorIds.includes(user.id)) continue;

        const plan = JSON.parse(String(row.plan_json || '{}')) as LessonPlan;
        const updatedAtIso = String(row.updated_at || row.last_activity || new Date().toISOString());
        eligibleRows.push({
          roomId,
          ownerId,
          title: String(row.title),
          collaboratorIds,
          plan,
          updatedAtIso,
        });
      } catch {
        // skip malformed room
      }
    }

    const messagesByRoom = await fetchMessagesForRooms(eligibleRows.map((r) => r.roomId));
    const rooms: CollabRoom[] = eligibleRows.map((entry) => ({
      id: entry.roomId,
      ownerId: entry.ownerId,
      title: entry.title,
      collaboratorIds: entry.collaboratorIds,
      plan: entry.plan,
      messages: messagesByRoom.get(entry.roomId) ?? [],
      updatedAt: entry.updatedAtIso,
      lastActivity: formatRelativeTimeEs(entry.updatedAtIso),
    }));

    return jsonResp({ rooms });
  }

  if (pathname === '/api/collab/rooms' && method === 'POST') {
    if (!isAdminUser && !planCaps.canUseCollaborate) {
      return jsonResp(
        { error: 'Crear salas colaborativas requiere Plan Plus o Pro.' },
        403
      );
    }
    const body = await readJsonBody(request);
    const title = String(body.title || '').trim().slice(0, 140);
    const rawPlan = body.plan as LessonPlan | undefined;
    const requestedInviteIds = Array.isArray(body.collaboratorIds)
      ? Array.from(
          new Set(
            body.collaboratorIds
              .map((c) => String(c).trim().slice(0, 120))
              .filter((id) => id && id !== user.id)
          )
        ).slice(0, 20)
      : [];

    if (!title || !rawPlan) {
      return jsonResp({ error: 'Ingresa un título y una planificación base para crear la sala.' }, 400);
    }

    const roomId = `room_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    // Collaborators join after accepting their real-time collaboration invitation
    await client.execute({
      sql: `INSERT INTO collab_rooms (id, owner_id, title, collaborator_ids_json, plan_json, last_activity, created_at, updated_at)
            VALUES (?, ?, ?, '[]', ?, ?, ?, ?)`,
      args: [roomId, user.id, title, JSON.stringify(rawPlan), now, now, now],
    });

    const introMsgId = `cmsg_${crypto.randomUUID()}`;
    const initVerId = `cver_${crypto.randomUUID()}`;
    await client.batch(
      [
        {
          sql: `INSERT INTO collab_messages (id, room_id, sender_id, text, section_tag, is_pinned, reactions_json, created_at)
                VALUES (?, ?, ?, ?, 'Sala creada', 0, '{}', ?)`,
          args: [introMsgId, roomId, user.id, `Sala creada para planificar "${title}" en conjunto.`, now],
        },
        {
          sql: `INSERT INTO collab_plan_versions (id, room_id, author_id, author_name, label, section_changed, plan_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [initVerId, roomId, user.id, user.name, 'Versión inicial', 'Sala creada', JSON.stringify(rawPlan), now],
        },
      ],
      'write'
    );

    const pendingInvites: CollabInvitation[] = [];
    for (const targetUserId of requestedInviteIds) {
      const targetRes = await client.execute({
        sql: `SELECT id, name, handle FROM users WHERE id = ? LIMIT 1`,
        args: [targetUserId],
      });
      if (targetRes.rows.length === 0) continue;
      const targetRow = targetRes.rows[0];
      const invId = `cinv_${crypto.randomUUID()}`;
      await client.execute({
        sql: `INSERT INTO collab_invitations (id, room_id, inviter_id, invitee_id, status, created_at, updated_at)
              VALUES (?, ?, ?, ?, 'pending', ?, ?)`,
        args: [invId, roomId, user.id, targetUserId, now, now],
      });

      const invitation: CollabInvitation = {
        id: invId,
        roomId,
        roomTitle: title,
        inviterId: user.id,
        inviterName: user.name,
        inviterHandle: user.handle,
        inviterInitials: user.avatarInitials,
        inviterColor: user.avatarColor,
        inviterAvatarUrl: user.avatarUrl || null,
        inviteeId: targetUserId,
        inviteeName: String(targetRow.name || 'Colega'),
        inviteeHandle: String(targetRow.handle || ''),
        status: 'pending',
        createdAt: 'Ahora',
        createdAtIso: now,
      };
      pendingInvites.push(invitation);

      const notif = await createUserNotification(client, {
        userId: targetUserId,
        actor: user,
        kind: 'collab_invite',
        referenceId: invId,
        title: `${user.name} te invitó a colaborar`,
        body: `Sala "${title}"`,
        createdAtIso: now,
      });

      emitRealtimeEvent([targetUserId], {
        type: 'collab:invite_received',
        invitation,
        notification: notif,
      });
      emitRealtimeEvent([user.id], {
        type: 'collab:invite_sent',
        invitation,
      });
    }

    const room: CollabRoom = {
      id: roomId,
      ownerId: user.id,
      title,
      collaboratorIds: [],
      plan: rawPlan,
      messages: [
        {
          id: introMsgId,
          senderId: user.id,
          senderName: user.name,
          senderInitials: user.avatarInitials,
          senderColor: user.avatarColor,
          senderAvatarUrl: user.avatarUrl || null,
          text: `Sala creada para planificar "${title}" en conjunto.`,
          sectionTag: 'Sala creada',
          replyToId: null,
          replyToAuthor: null,
          replyToSnippet: null,
          isPinned: false,
          reactions: {},
          createdAt: 'Ahora',
          createdAtIso: now,
        },
      ],
      updatedAt: now,
      lastActivity: 'Ahora',
    };
    return jsonResp({ room, pendingInvites }, 201);
  }

  const collabRoomMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)$/);
  if (collabRoomMatch && method === 'GET') {
    const roomId = decodeURIComponent(collabRoomMatch[1]).trim();
    const existing = await client.execute({
      sql: `SELECT id, owner_id, title, collaborator_ids_json, plan_json, last_activity, updated_at
            FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (existing.rows.length === 0) {
      return jsonResp({ error: 'Sala colaborativa no encontrada.' }, 404);
    }
    const row = existing.rows[0];
    const collaboratorIds = JSON.parse(String(row.collaborator_ids_json || '[]')) as string[];
    if (String(row.owner_id) !== user.id && !collaboratorIds.includes(user.id)) {
      return jsonResp({ error: 'No eres participante de esta sala colaborativa.' }, 403);
    }
    const plan = JSON.parse(String(row.plan_json || '{}')) as LessonPlan;
    const messages = await fetchRoomMessages(roomId);
    const updatedAtIso = String(row.updated_at || row.last_activity || new Date().toISOString());
    const room: CollabRoom = {
      id: roomId,
      ownerId: String(row.owner_id),
      title: String(row.title),
      collaboratorIds,
      plan,
      messages,
      updatedAt: updatedAtIso,
      lastActivity: formatRelativeTimeEs(updatedAtIso),
    };
    return jsonResp({ room });
  }

  if (collabRoomMatch && method === 'PUT') {
    const roomId = decodeURIComponent(collabRoomMatch[1]).trim();
    const existing = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json, title, plan_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (existing.rows.length === 0) {
      return jsonResp({ error: 'Sala colaborativa no encontrada.' }, 404);
    }
    const row = existing.rows[0];
    const ownerId = String(row.owner_id);
    const currentCollabs = JSON.parse(String(row.collaborator_ids_json || '[]')) as string[];
    const isOwner = ownerId === user.id;
    const isMember = isOwner || currentCollabs.includes(user.id);
    if (!isMember) {
      return jsonResp({ error: 'No eres participante de esta sala colaborativa.' }, 403);
    }

    const body = await readJsonBody(request);
    const nextTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 140)
        : String(row.title);

    const existingPlan = JSON.parse(String(row.plan_json || '{}')) as LessonPlan;
    const rawChangedFields =
      body.changedFields && typeof body.changedFields === 'object'
        ? (body.changedFields as Record<string, unknown>)
        : null;

    let nextPlan: LessonPlan = existingPlan;
    const sanitizedPatch: Partial<LessonPlan> = {};

    if (rawChangedFields && Object.keys(rawChangedFields).length > 0) {
      // Field-level delta merge prevents concurrent users editing different sections from overwriting each other
      const merged: Record<string, unknown> = { ...(existingPlan as unknown as Record<string, unknown>) };
      for (const [key, val] of Object.entries(rawChangedFields)) {
        if (!ALLOWED_PLAN_PATCH_KEYS.has(key) || val === undefined) continue;
        merged[key] = val;
        (sanitizedPatch as unknown as Record<string, unknown>)[key] = val;
      }
      nextPlan = merged as unknown as LessonPlan;
    } else if (body.plan && typeof body.plan === 'object') {
      nextPlan = body.plan as LessonPlan;
      for (const key of ALLOWED_PLAN_PATCH_KEYS) {
        const prevVal = (existingPlan as unknown as Record<string, unknown>)[key];
        const nextVal = (nextPlan as unknown as Record<string, unknown>)[key];
        if (JSON.stringify(prevVal) !== JSON.stringify(nextVal) && nextVal !== undefined) {
          (sanitizedPatch as unknown as Record<string, unknown>)[key] = nextVal;
        }
      }
    }

    const nextCollabs =
      isOwner && Array.isArray(body.collaboratorIds)
        ? body.collaboratorIds.map((c) => String(c).slice(0, 120)).slice(0, 20)
        : currentCollabs;
    const membersChanged =
      isOwner &&
      Array.isArray(body.collaboratorIds) &&
      JSON.stringify(nextCollabs) !== JSON.stringify(currentCollabs);
    const sectionChanged =
      typeof body.sectionChanged === 'string' ? body.sectionChanged.trim().slice(0, 80) : undefined;
    const now = new Date().toISOString();

    await client.execute({
      sql: `UPDATE collab_rooms
            SET title = ?, collaborator_ids_json = ?, plan_json = ?, last_activity = ?, updated_at = ?
            WHERE id = ?`,
      args: [nextTitle, JSON.stringify(nextCollabs), JSON.stringify(nextPlan), now, now, roomId],
    });

    const participantIds = Array.from(new Set([ownerId, ...currentCollabs, ...nextCollabs]));
    const explicitSnapshot = body.createSnapshot === true;
    const snapshotLabel =
      typeof body.snapshotLabel === 'string' && body.snapshotLabel.trim()
        ? body.snapshotLabel.trim().slice(0, 100)
        : sectionChanged
        ? `Edición en ${sectionChanged}`
        : 'Actualización de planificación';

    if (Object.keys(sanitizedPatch).length > 0 || nextTitle !== String(row.title)) {
      // Emit realtime plan patch immediately so peer editors receive zero-latency updates
      emitRealtimeEvent(participantIds, {
        type: 'collab:plan_patched',
        roomId,
        patch: sanitizedPatch,
        title: nextTitle !== String(row.title) ? nextTitle : undefined,
        sectionChanged,
        actorId: user.id,
        actorName: user.name,
        updatedAt: now,
      });

      // Record auto-snapshot in background with in-memory cooldown cache to skip redundant SELECTs
      const nowMs = Date.now();
      const cachedLastSnap = lastRoomSnapshotTs.get(roomId);
      const cooldownStillActive =
        !explicitSnapshot &&
        typeof cachedLastSnap === 'number' &&
        nowMs - cachedLastSnap < 3 * 60 * 1000;

      if (!cooldownStillActive) {
        try {
          let shouldRecordSnapshot = explicitSnapshot;
          if (!shouldRecordSnapshot) {
            const latestVer = await client.execute({
              sql: `SELECT created_at FROM collab_plan_versions WHERE room_id = ? ORDER BY created_at DESC LIMIT 1`,
              args: [roomId],
            });
            if (latestVer.rows.length === 0) {
              shouldRecordSnapshot = true;
            } else {
              const latestTs = new Date(String(latestVer.rows[0].created_at)).getTime();
              if (!Number.isFinite(latestTs) || nowMs - latestTs >= 3 * 60 * 1000) {
                shouldRecordSnapshot = true;
              } else {
                setRoomSnapshotTimestamp(roomId, latestTs);
              }
            }
          }

          if (shouldRecordSnapshot) {
            setRoomSnapshotTimestamp(roomId, nowMs);
            const verId = `cver_${crypto.randomUUID()}`;
            await client.execute({
              sql: `INSERT INTO collab_plan_versions (id, room_id, author_id, author_name, label, section_changed, plan_json, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              args: [verId, roomId, user.id, user.name, snapshotLabel, sectionChanged || null, JSON.stringify(nextPlan), now],
            });
            const createdVersion: CollabPlanVersion = {
              id: verId,
              roomId,
              authorId: user.id,
              authorName: user.name,
              label: snapshotLabel,
              sectionChanged: sectionChanged || null,
              planSnapshot: nextPlan,
              createdAt: 'Ahora',
              createdAtIso: now,
            };
            emitRealtimeEvent(participantIds, {
              type: 'collab:version_created',
              roomId,
              version: createdVersion,
            });
          }
        } catch {
          // Non-blocking snapshot persistence
        }
      }
    }
    if (membersChanged) {
      emitRealtimeEvent(participantIds, {
        type: 'collab:room_members_updated',
        roomId,
        collaboratorIds: nextCollabs,
        updatedAt: now,
      });
    }

    return jsonResp({ ok: true, id: roomId, updatedAt: now });
  }

  if (collabRoomMatch && method === 'DELETE') {
    const roomId = decodeURIComponent(collabRoomMatch[1]).trim();
    const existing = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (existing.rows.length > 0 && String(existing.rows[0].owner_id) === user.id) {
      const collabs = JSON.parse(String(existing.rows[0].collaborator_ids_json || '[]')) as string[];
      await client.execute({
        sql: `DELETE FROM collab_rooms WHERE id = ? AND owner_id = ?`,
        args: [roomId, user.id],
      });
      emitRealtimeEvent([user.id, ...collabs], {
        type: 'collab:room_deleted',
        roomId,
      });
    }
    return jsonResp({ ok: true, id: roomId });
  }

  const collabLiveMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/live$/);
  if (collabLiveMatch && method === 'GET') {
    const roomId = decodeURIComponent(collabLiveMatch[1]).trim();
    const reqUrl = new URL(request.url);
    const since = (reqUrl.searchParams.get('since') || '').trim();
    const includePlan = reqUrl.searchParams.get('includePlan') !== '0';
    const activeCutoff = new Date(Date.now() - 25_000).toISOString();

    const [roomRes, presenceRes] = await client.batch(
      [
        {
          sql: `SELECT id, owner_id, title, collaborator_ids_json, plan_json, last_activity, updated_at
                FROM collab_rooms
                WHERE id = ?
                LIMIT 1`,
          args: [roomId],
        },
        {
          sql: `SELECT user_id, user_name, avatar_initials, avatar_color, avatar_url,
                       active_field, is_typing, last_seen_at
                FROM collab_presence
                WHERE room_id = ? AND last_seen_at >= ?
                ORDER BY last_seen_at DESC
                LIMIT 25`,
          args: [roomId, activeCutoff],
        },
      ],
      'read'
    );

    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const row = roomRes.rows[0];
    const ownerId = String(row.owner_id);
    const collabs = JSON.parse(String(row.collaborator_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }

    const updatedAt = String(row.updated_at || '');
    const lastActivity = formatRelativeTimeEs(String(row.last_activity || updatedAt));
    const presence = presenceRes.rows.map((p) => ({
      userId: String(p.user_id),
      name: String(p.user_name || 'Docente'),
      initials: String(p.avatar_initials || 'PE'),
      color: String(p.avatar_color || '#0F0F0F'),
      avatarUrl: p.avatar_url ? String(p.avatar_url) : null,
      activeField: p.active_field ? String(p.active_field) : null,
      isTyping: Number(p.is_typing || 0) === 1,
      lastSeenAt: String(p.last_seen_at),
    }));

    // Fast 0-payload path when nothing changed since the client's last sync cursor
    if (since && updatedAt && updatedAt <= since) {
      return jsonResp({
        unchanged: true,
        updatedAt,
        lastActivity,
        presence,
      });
    }

    const [messages, liveExtras] = await Promise.all([
      fetchRoomMessages(roomId),
      client
        .batch(
          [
            {
              sql: `SELECT c.id, c.room_id, c.section_key, c.author_id, c.text,
                           c.resolved, c.resolved_by_name, c.resolved_at, c.created_at,
                           u.name AS author_name, u.avatar_initials, u.avatar_color, u.avatar_url
                    FROM collab_section_comments c
                    INNER JOIN users u ON u.id = c.author_id
                    WHERE c.room_id = ?
                    ORDER BY c.created_at ASC
                    LIMIT 200`,
              args: [roomId],
            },
            {
              sql: `SELECT id, room_id, author_id, author_name, label, section_changed, plan_json, created_at
                    FROM collab_plan_versions
                    WHERE room_id = ?
                    ORDER BY created_at DESC
                    LIMIT 40`,
              args: [roomId],
            },
          ],
          'read'
        )
        .catch(() => null),
    ]);

    const comments: CollabSectionComment[] | undefined = liveExtras
      ? liveExtras[0].rows.map((r) => ({
          id: String(r.id),
          roomId: String(r.room_id),
          sectionKey: String(r.section_key) as CollabSectionKey,
          authorId: String(r.author_id),
          authorName: String(r.author_name || 'Docente'),
          authorInitials: String(r.avatar_initials || 'EF'),
          authorColor: String(r.avatar_color || '#0F0F0F'),
          authorAvatarUrl: r.avatar_url ? String(r.avatar_url) : null,
          text: String(r.text || ''),
          resolved: Number(r.resolved || 0) === 1,
          resolvedByName: r.resolved_by_name ? String(r.resolved_by_name) : null,
          resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
          createdAt: formatRelativeTimeEs(String(r.created_at)),
          createdAtIso: String(r.created_at),
        }))
      : undefined;

    const versions: CollabPlanVersion[] | undefined = liveExtras
      ? liveExtras[1].rows.map((r) => {
          let parsedSnap = {} as LessonPlan;
          try {
            parsedSnap = JSON.parse(String(r.plan_json || '{}')) as LessonPlan;
          } catch {
            parsedSnap = {} as LessonPlan;
          }
          return {
            id: String(r.id),
            roomId: String(r.room_id),
            authorId: String(r.author_id),
            authorName: String(r.author_name || 'Docente'),
            label: String(r.label || 'Versión guardada'),
            sectionChanged: r.section_changed ? String(r.section_changed) : null,
            planSnapshot: parsedSnap,
            createdAt: formatRelativeTimeEs(String(r.created_at)),
            createdAtIso: String(r.created_at),
          };
        })
      : undefined;

    let plan: LessonPlan | undefined;
    if (includePlan) {
      try {
        plan = JSON.parse(String(row.plan_json || '{}')) as LessonPlan;
      } catch {
        plan = undefined;
      }
    }

    return jsonResp({
      unchanged: false,
      updatedAt,
      lastActivity,
      title: String(row.title || 'Sala colaborativa'),
      collaboratorIds: collabs,
      presence,
      messages,
      ...(comments ? { comments } : {}),
      ...(versions ? { versions } : {}),
      ...(plan ? { plan } : {}),
    });
  }

  const collabPresenceMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/presence$/);
  if (collabPresenceMatch && method === 'POST') {
    const roomId = decodeURIComponent(collabPresenceMatch[1]).trim();
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }

    const body = await readJsonBody(request);
    const leaving = Boolean(body.leaving);
    const isTyping = body.isTyping ? 1 : 0;
    const activeField =
      typeof body.activeField === 'string' && body.activeField.trim()
        ? body.activeField.trim().slice(0, 60)
        : null;
    const now = new Date().toISOString();
    const activeCutoff = new Date(Date.now() - 25_000).toISOString();

    if (leaving) {
      await client.execute({
        sql: `DELETE FROM collab_presence WHERE room_id = ? AND user_id = ?`,
        args: [roomId, user.id],
      });
    } else {
      await client.execute({
        sql: `INSERT OR REPLACE INTO collab_presence (
                room_id, user_id, user_name, avatar_initials, avatar_color, avatar_url,
                active_field, is_typing, last_seen_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          roomId,
          user.id,
          user.name,
          user.avatarInitials || 'PE',
          user.avatarColor || '#0F0F0F',
          user.avatarUrl || null,
          activeField,
          isTyping,
          now,
        ],
      });
    }

    const presenceRes = await client.execute({
      sql: `SELECT user_id, user_name, avatar_initials, avatar_color, avatar_url,
                   active_field, is_typing, last_seen_at
            FROM collab_presence
            WHERE room_id = ? AND last_seen_at >= ?
            ORDER BY last_seen_at DESC
            LIMIT 25`,
      args: [roomId, activeCutoff],
    });
    const presence = presenceRes.rows.map((p) => ({
      userId: String(p.user_id),
      name: String(p.user_name || 'Docente'),
      initials: String(p.avatar_initials || 'PE'),
      color: String(p.avatar_color || '#0F0F0F'),
      avatarUrl: p.avatar_url ? String(p.avatar_url) : null,
      activeField: p.active_field ? String(p.active_field) : null,
      isTyping: Number(p.is_typing || 0) === 1,
      lastSeenAt: String(p.last_seen_at),
    }));

    return jsonResp({ presence });
  }

  const collabMsgMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/messages$/);
  if (collabMsgMatch && method === 'POST') {
    const roomId = decodeURIComponent(collabMsgMatch[1]).trim();
    const existing = await client.execute({
      sql: `SELECT owner_id, title, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (existing.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const row = existing.rows[0];
    const collabs = JSON.parse(String(row.collaborator_ids_json || '[]')) as string[];
    if (String(row.owner_id) !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }

    const body = await readJsonBody(request);
    const text = String(body.text || '').trim().slice(0, 1000);
    const sectionTag = body.sectionTag ? String(body.sectionTag).trim().slice(0, 60) : undefined;
    const rawReplyToId = typeof body.replyToId === 'string' ? body.replyToId.trim() : '';
    if (!text) {
      return jsonResp({ error: 'Escribe un mensaje antes de enviar.' }, 400);
    }

    let replyToId: string | null = null;
    let replyToAuthor: string | null = null;
    let replyToSnippet: string | null = null;
    if (rawReplyToId) {
      const targetMsgRes = await client.execute({
        sql: `SELECT m.id, m.text, u.name AS sender_name
              FROM collab_messages m
              INNER JOIN users u ON u.id = m.sender_id
              WHERE m.id = ? AND m.room_id = ?
              LIMIT 1`,
        args: [rawReplyToId, roomId],
      });
      if (targetMsgRes.rows.length > 0) {
        replyToId = String(targetMsgRes.rows[0].id);
        replyToAuthor = String(targetMsgRes.rows[0].sender_name || 'Docente');
        replyToSnippet = String(targetMsgRes.rows[0].text || '').slice(0, 120);
      }
    }

    const msgId = `cmsg_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    await client.batch(
      [
        {
          sql: `INSERT INTO collab_messages (
                  id, room_id, sender_id, text, section_tag,
                  reply_to_id, reply_to_author, reply_to_snippet,
                  is_pinned, reactions_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, '{}', ?)`,
          args: [
            msgId,
            roomId,
            user.id,
            text,
            sectionTag || null,
            replyToId,
            replyToAuthor,
            replyToSnippet,
            now,
          ],
        },
        {
          sql: `UPDATE collab_rooms SET last_activity = ?, updated_at = ? WHERE id = ?`,
          args: [now, now, roomId],
        },
        {
          sql: `INSERT OR REPLACE INTO collab_presence (
                  room_id, user_id, user_name, avatar_initials, avatar_color, avatar_url,
                  active_field, is_typing, last_seen_at
                ) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?)`,
          args: [
            roomId,
            user.id,
            user.name,
            user.avatarInitials || 'PE',
            user.avatarColor || '#0F0F0F',
            user.avatarUrl || null,
            now,
          ],
        },
      ],
      'write'
    );

    const message: CollabChatMessage = {
      id: msgId,
      senderId: user.id,
      senderName: user.name,
      senderInitials: user.avatarInitials,
      senderColor: user.avatarColor,
      senderAvatarUrl: user.avatarUrl || null,
      text,
      sectionTag,
      replyToId,
      replyToAuthor,
      replyToSnippet,
      isPinned: false,
      reactions: {},
      createdAt: 'Ahora',
      createdAtIso: now,
    };

    const participantIds = Array.from(new Set([String(row.owner_id), ...collabs]));
    emitRealtimeEvent(participantIds, {
      type: 'collab:message_created',
      roomId,
      message,
      updatedAt: now,
    });

    // Notify any @mentioned colleagues with direct link to room + section
    const roomTitleForMention = String(row.title || 'Sala colaborativa');
    await notifyMentionedUsers(client, {
      actor: user,
      text,
      kind: 'mention_collab',
      referenceId: sectionTag ? `${roomId}::${sectionTag}` : roomId,
      contextLabel: sectionTag
        ? `en "${roomTitleForMention}" (${sectionTag})`
        : `en "${roomTitleForMention}"`,
      allowedUserIds: participantIds,
      createdAtIso: now,
    });

    return jsonResp({ message, updatedAt: now }, 201);
  }

  const collabPinMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/messages\/([^/]+)\/pin$/);
  if (collabPinMatch && method === 'POST') {
    const roomId = decodeURIComponent(collabPinMatch[1]).trim();
    const msgId = decodeURIComponent(collabPinMatch[2]).trim();
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }
    const msgRes = await client.execute({
      sql: `SELECT is_pinned FROM collab_messages WHERE id = ? AND room_id = ? LIMIT 1`,
      args: [msgId, roomId],
    });
    if (msgRes.rows.length === 0) {
      return jsonResp({ error: 'Mensaje no encontrado.' }, 404);
    }
    const nextPinned = Number(msgRes.rows[0].is_pinned || 0) === 1 ? 0 : 1;
    const now = new Date().toISOString();
    await client.batch(
      [
        {
          sql: `UPDATE collab_messages SET is_pinned = ? WHERE id = ? AND room_id = ?`,
          args: [nextPinned, msgId, roomId],
        },
        {
          sql: `UPDATE collab_rooms SET updated_at = ? WHERE id = ?`,
          args: [now, roomId],
        },
      ],
      'write'
    );

    emitRealtimeEvent([ownerId, ...collabs], {
      type: 'collab:message_pinned',
      roomId,
      messageId: msgId,
      isPinned: nextPinned === 1,
    });

    return jsonResp({ messageId: msgId, isPinned: nextPinned === 1, updatedAt: now });
  }

  const collabReactMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/messages\/([^/]+)\/react$/);
  if (collabReactMatch && method === 'POST') {
    const roomId = decodeURIComponent(collabReactMatch[1]).trim();
    const msgId = decodeURIComponent(collabReactMatch[2]).trim();
    const body = await readJsonBody(request);
    const emoji = String(body.emoji || '').trim();
    if (!ALLOWED_REACTIONS.has(emoji)) {
      return jsonResp({ error: 'Reacción no permitida.' }, 400);
    }
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }
    const msgRes = await client.execute({
      sql: `SELECT reactions_json FROM collab_messages WHERE id = ? AND room_id = ? LIMIT 1`,
      args: [msgId, roomId],
    });
    if (msgRes.rows.length === 0) {
      return jsonResp({ error: 'Mensaje no encontrado.' }, 404);
    }
    let reactions: Record<string, string[]> = {};
    try {
      const parsed = JSON.parse(String(msgRes.rows[0].reactions_json || '{}'));
      if (parsed && typeof parsed === 'object') reactions = parsed as Record<string, string[]>;
    } catch {
      reactions = {};
    }
    const list = Array.isArray(reactions[emoji]) ? Array.from(new Set(reactions[emoji])) : [];
    if (list.includes(user.id)) {
      const filtered = list.filter((uid) => uid !== user.id);
      if (filtered.length > 0) reactions[emoji] = filtered;
      else delete reactions[emoji];
    } else {
      reactions[emoji] = [...list, user.id];
    }
    const now = new Date().toISOString();
    await client.batch(
      [
        {
          sql: `UPDATE collab_messages SET reactions_json = ? WHERE id = ? AND room_id = ?`,
          args: [JSON.stringify(reactions), msgId, roomId],
        },
        {
          sql: `UPDATE collab_rooms SET updated_at = ? WHERE id = ?`,
          args: [now, roomId],
        },
      ],
      'write'
    );

    emitRealtimeEvent([ownerId, ...collabs], {
      type: 'collab:message_reacted',
      roomId,
      messageId: msgId,
      reactions,
    });

    return jsonResp({ messageId: msgId, reactions, updatedAt: now });
  }

  const collabDeleteMsgMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/messages\/([^/]+)$/);
  if (collabDeleteMsgMatch && method === 'DELETE') {
    const roomId = decodeURIComponent(collabDeleteMsgMatch[1]).trim();
    const msgId = decodeURIComponent(collabDeleteMsgMatch[2]).trim();
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    const isRoomOwner = ownerId === user.id;
    const msgRes = await client.execute({
      sql: `SELECT sender_id FROM collab_messages WHERE id = ? AND room_id = ? LIMIT 1`,
      args: [msgId, roomId],
    });
    if (msgRes.rows.length === 0) {
      return jsonResp({ error: 'Mensaje no encontrado.' }, 404);
    }
    if (!isRoomOwner && String(msgRes.rows[0].sender_id) !== user.id) {
      return jsonResp({ error: 'Solo puedes eliminar tus propios mensajes.' }, 403);
    }
    const now = new Date().toISOString();
    await client.batch(
      [
        {
          sql: `DELETE FROM collab_messages WHERE id = ? AND room_id = ?`,
          args: [msgId, roomId],
        },
        {
          sql: `UPDATE collab_rooms SET updated_at = ? WHERE id = ?`,
          args: [now, roomId],
        },
      ],
      'write'
    );

    emitRealtimeEvent([ownerId, ...collabs], {
      type: 'collab:message_deleted',
      roomId,
      messageId: msgId,
    });

    return jsonResp({ ok: true, messageId: msgId, updatedAt: now });
  }

  // --- COLLABORATIVE VERSION HISTORY & RESTORE ---
  const collabVersionsMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/versions$/);
  if (collabVersionsMatch && (method === 'GET' || method === 'POST')) {
    const roomId = decodeURIComponent(collabVersionsMatch[1]).trim();
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json, plan_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }

    if (method === 'GET') {
      const verRes = await client.execute({
        sql: `SELECT id, room_id, author_id, author_name, label, section_changed, plan_json, created_at
              FROM collab_plan_versions
              WHERE room_id = ?
              ORDER BY created_at DESC
              LIMIT 40`,
        args: [roomId],
      });
      const versions: CollabPlanVersion[] = verRes.rows.map((r) => ({
        id: String(r.id),
        roomId: String(r.room_id),
        authorId: String(r.author_id),
        authorName: String(r.author_name || 'Docente'),
        label: String(r.label || 'Versión guardada'),
        sectionChanged: r.section_changed ? String(r.section_changed) : null,
        planSnapshot: JSON.parse(String(r.plan_json || '{}')) as LessonPlan,
        createdAt: formatRelativeTimeEs(String(r.created_at)),
        createdAtIso: String(r.created_at),
      }));
      return jsonResp({ versions });
    }

    const body = await readJsonBody(request);
    const label = String(body.label || 'Punto de control guardado').trim().slice(0, 100) || 'Punto de control';
    const sectionChanged = body.sectionChanged ? String(body.sectionChanged).trim().slice(0, 80) : null;
    const planSnapshot =
      body.plan && typeof body.plan === 'object'
        ? (body.plan as LessonPlan)
        : (JSON.parse(String(roomRes.rows[0].plan_json || '{}')) as LessonPlan);
    const verId = `cver_${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    await client.batch(
      [
        {
          sql: `INSERT INTO collab_plan_versions (id, room_id, author_id, author_name, label, section_changed, plan_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [verId, roomId, user.id, user.name, label, sectionChanged, JSON.stringify(planSnapshot), now],
        },
        {
          sql: `UPDATE collab_rooms SET updated_at = ? WHERE id = ?`,
          args: [now, roomId],
        },
      ],
      'write'
    );

    const version: CollabPlanVersion = {
      id: verId,
      roomId,
      authorId: user.id,
      authorName: user.name,
      label,
      sectionChanged,
      planSnapshot,
      createdAt: 'Ahora',
      createdAtIso: now,
    };

    emitRealtimeEvent([ownerId, ...collabs], {
      type: 'collab:version_created',
      roomId,
      version,
    });

    return jsonResp({ version }, 201);
  }

  const collabRestoreVersionMatch = pathname.match(
    /^\/api\/collab\/rooms\/([^/]+)\/versions\/([^/]+)\/restore$/
  );
  if (collabRestoreVersionMatch && method === 'POST') {
    const roomId = decodeURIComponent(collabRestoreVersionMatch[1]).trim();
    const versionId = decodeURIComponent(collabRestoreVersionMatch[2]).trim();
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json, plan_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }

    const targetVerRes = await client.execute({
      sql: `SELECT id, label, plan_json FROM collab_plan_versions WHERE id = ? AND room_id = ? LIMIT 1`,
      args: [versionId, roomId],
    });
    if (targetVerRes.rows.length === 0) {
      return jsonResp({ error: 'Versión no encontrada.' }, 404);
    }

    const currentPlan = JSON.parse(String(roomRes.rows[0].plan_json || '{}')) as LessonPlan;
    const restoredPlan = JSON.parse(String(targetVerRes.rows[0].plan_json || '{}')) as LessonPlan;
    const targetLabel = String(targetVerRes.rows[0].label || 'versión anterior');
    const now = new Date().toISOString();
    const safetyVerId = `cver_${crypto.randomUUID()}`;
    const safetyLabel = `Respaldo antes de restaurar "${targetLabel.slice(0, 48)}"`;

    await client.batch(
      [
        {
          sql: `INSERT INTO collab_plan_versions (id, room_id, author_id, author_name, label, section_changed, plan_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            safetyVerId,
            roomId,
            user.id,
            user.name,
            safetyLabel,
            'Restauración',
            JSON.stringify(currentPlan),
            now,
          ],
        },
        {
          sql: `UPDATE collab_rooms SET plan_json = ?, last_activity = ?, updated_at = ? WHERE id = ?`,
          args: [JSON.stringify(restoredPlan), now, now, roomId],
        },
      ],
      'write'
    );

    const participantIds = Array.from(new Set([ownerId, ...collabs]));
    const safetyVersion: CollabPlanVersion = {
      id: safetyVerId,
      roomId,
      authorId: user.id,
      authorName: user.name,
      label: safetyLabel,
      sectionChanged: 'Restauración',
      planSnapshot: currentPlan,
      createdAt: 'Ahora',
      createdAtIso: now,
    };

    const fullPatch: Partial<LessonPlan> = {};
    for (const key of ALLOWED_PLAN_PATCH_KEYS) {
      const val = (restoredPlan as unknown as Record<string, unknown>)[key];
      if (val !== undefined) {
        (fullPatch as unknown as Record<string, unknown>)[key] = val;
      }
    }

    emitRealtimeEvent(participantIds, {
      type: 'collab:version_created',
      roomId,
      version: safetyVersion,
    });
    emitRealtimeEvent(participantIds, {
      type: 'collab:plan_patched',
      roomId,
      patch: fullPatch,
      sectionChanged: `Restauró: ${targetLabel}`,
      actorId: user.id,
      actorName: user.name,
      updatedAt: now,
    });

    return jsonResp({ ok: true, plan: restoredPlan, safetyVersion, updatedAt: now });
  }

  // --- COLLABORATIVE INLINE SECTION REVIEW COMMENTS ---
  const ALLOWED_SECTION_KEYS = new Set<string>([
    'objetivoClase',
    'inicio',
    'desarrollo',
    'cierre',
    'evaluacion',
    'adaptacionesDUA',
  ]);

  const collabCommentsMatch = pathname.match(/^\/api\/collab\/rooms\/([^/]+)\/comments$/);
  if (collabCommentsMatch && (method === 'GET' || method === 'POST')) {
    const roomId = decodeURIComponent(collabCommentsMatch[1]).trim();
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json, title FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    const roomTitle = String(roomRes.rows[0].title || 'Sala colaborativa');
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }

    if (method === 'GET') {
      const res = await client.execute({
        sql: `SELECT c.id, c.room_id, c.section_key, c.author_id, c.text,
                     c.resolved, c.resolved_by_name, c.resolved_at, c.created_at,
                     u.name AS author_name, u.avatar_initials, u.avatar_color, u.avatar_url
              FROM collab_section_comments c
              INNER JOIN users u ON u.id = c.author_id
              WHERE c.room_id = ?
              ORDER BY c.created_at ASC
              LIMIT 200`,
        args: [roomId],
      });
      const comments: CollabSectionComment[] = res.rows.map((r) => ({
        id: String(r.id),
        roomId: String(r.room_id),
        sectionKey: String(r.section_key) as CollabSectionKey,
        authorId: String(r.author_id),
        authorName: String(r.author_name || 'Docente'),
        authorInitials: String(r.avatar_initials || 'EF'),
        authorColor: String(r.avatar_color || '#0F0F0F'),
        authorAvatarUrl: r.avatar_url ? String(r.avatar_url) : null,
        text: String(r.text || ''),
        resolved: Number(r.resolved || 0) === 1,
        resolvedByName: r.resolved_by_name ? String(r.resolved_by_name) : null,
        resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
        createdAt: formatRelativeTimeEs(String(r.created_at)),
        createdAtIso: String(r.created_at),
      }));
      return jsonResp({ comments });
    }

    const body = await readJsonBody(request);
    const sectionKey = String(body.sectionKey || '').trim();
    const text = String(body.text || '').trim().slice(0, 700);
    if (!ALLOWED_SECTION_KEYS.has(sectionKey)) {
      return jsonResp({ error: 'Sección del plan no válida.' }, 400);
    }
    if (!text) {
      return jsonResp({ error: 'Escribe una nota de revisión antes de guardar.' }, 400);
    }

    const commentId = `ccmt_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    await client.batch(
      [
        {
          sql: `INSERT INTO collab_section_comments (id, room_id, section_key, author_id, text, resolved, created_at)
                VALUES (?, ?, ?, ?, ?, 0, ?)`,
          args: [commentId, roomId, sectionKey, user.id, text, now],
        },
        {
          sql: `UPDATE collab_rooms SET last_activity = ?, updated_at = ? WHERE id = ?`,
          args: [now, now, roomId],
        },
      ],
      'write'
    );

    const comment: CollabSectionComment = {
      id: commentId,
      roomId,
      sectionKey: sectionKey as CollabSectionKey,
      authorId: user.id,
      authorName: user.name,
      authorInitials: user.avatarInitials,
      authorColor: user.avatarColor,
      authorAvatarUrl: user.avatarUrl || null,
      text,
      resolved: false,
      resolvedByName: null,
      resolvedAt: null,
      createdAt: 'Ahora',
      createdAtIso: now,
    };

    const participantIds = Array.from(new Set([ownerId, ...collabs]));
    emitRealtimeEvent(participantIds, {
      type: 'collab:comment_created',
      roomId,
      comment,
    });

    const sectionLabel = COLLAB_SECTION_LABELS[sectionKey as CollabSectionKey] || sectionKey;
    const mentionedIds = await notifyMentionedUsers(client, {
      actor: user,
      text,
      kind: 'mention_collab',
      referenceId: `${roomId}::${sectionKey}`,
      contextLabel: `en nota de ${sectionLabel} ("${roomTitle}")`,
      allowedUserIds: participantIds,
      createdAtIso: now,
    });

    // Notify other room participants about the review note if they weren't already notified via @mention
    for (const pid of participantIds) {
      if (pid === user.id || mentionedIds.has(pid)) continue;
      const notif = await createUserNotification(client, {
        userId: pid,
        actor: user,
        kind: 'collab_section_comment',
        referenceId: `${roomId}::${sectionKey}`,
        title: `${user.name} dejó una nota en ${sectionLabel}`,
        body: `"${roomTitle}": ${text.slice(0, 120)}`,
        createdAtIso: now,
      });
      emitRealtimeEvent([pid], { type: 'notification:created', notification: notif });
    }

    return jsonResp({ comment }, 201);
  }

  const collabCommentItemMatch = pathname.match(
    /^\/api\/collab\/rooms\/([^/]+)\/comments\/([^/]+)$/
  );
  if (collabCommentItemMatch && (method === 'PATCH' || method === 'DELETE')) {
    const roomId = decodeURIComponent(collabCommentItemMatch[1]).trim();
    const commentId = decodeURIComponent(collabCommentItemMatch[2]).trim();
    const roomRes = await client.execute({
      sql: `SELECT owner_id, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala no encontrada.' }, 404);
    }
    const ownerId = String(roomRes.rows[0].owner_id);
    const collabs = JSON.parse(String(roomRes.rows[0].collaborator_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !collabs.includes(user.id)) {
      return jsonResp({ error: 'No tienes acceso a esta sala.' }, 403);
    }

    const existingCmt = await client.execute({
      sql: `SELECT c.id, c.room_id, c.section_key, c.author_id, c.text, c.resolved, c.created_at,
                   u.name AS author_name, u.avatar_initials, u.avatar_color, u.avatar_url
            FROM collab_section_comments c
            INNER JOIN users u ON u.id = c.author_id
            WHERE c.id = ? AND c.room_id = ?
            LIMIT 1`,
      args: [commentId, roomId],
    });
    if (existingCmt.rows.length === 0) {
      return jsonResp({ error: 'Nota de revisión no encontrada.' }, 404);
    }
    const row = existingCmt.rows[0];
    const participantIds = Array.from(new Set([ownerId, ...collabs]));

    if (method === 'DELETE') {
      if (ownerId !== user.id && String(row.author_id) !== user.id) {
        return jsonResp({ error: 'Solo el autor o dueño de la sala puede eliminar esta nota.' }, 403);
      }
      const deletedAt = new Date().toISOString();
      await client.batch(
        [
          {
            sql: `DELETE FROM collab_section_comments WHERE id = ? AND room_id = ?`,
            args: [commentId, roomId],
          },
          {
            sql: `UPDATE collab_rooms SET updated_at = ? WHERE id = ?`,
            args: [deletedAt, roomId],
          },
        ],
        'write'
      );
      emitRealtimeEvent(participantIds, {
        type: 'collab:comment_deleted',
        roomId,
        commentId,
      });
      return jsonResp({ ok: true, commentId });
    }

    const body = await readJsonBody(request);
    const nextResolved =
      typeof body.resolved === 'boolean'
        ? body.resolved
        : Number(row.resolved || 0) !== 1;
    const nowUpdate = new Date().toISOString();
    const resolvedAt = nextResolved ? nowUpdate : null;
    const resolvedByName = nextResolved ? user.name : null;

    await client.batch(
      [
        {
          sql: `UPDATE collab_section_comments
                SET resolved = ?, resolved_by_name = ?, resolved_at = ?
                WHERE id = ? AND room_id = ?`,
          args: [nextResolved ? 1 : 0, resolvedByName, resolvedAt, commentId, roomId],
        },
        {
          sql: `UPDATE collab_rooms SET updated_at = ? WHERE id = ?`,
          args: [nowUpdate, roomId],
        },
      ],
      'write'
    );

    const updated: CollabSectionComment = {
      id: commentId,
      roomId,
      sectionKey: String(row.section_key) as CollabSectionKey,
      authorId: String(row.author_id),
      authorName: String(row.author_name || 'Docente'),
      authorInitials: String(row.avatar_initials || 'EF'),
      authorColor: String(row.avatar_color || '#0F0F0F'),
      authorAvatarUrl: row.avatar_url ? String(row.avatar_url) : null,
      text: String(row.text || ''),
      resolved: nextResolved,
      resolvedByName,
      resolvedAt,
      createdAt: formatRelativeTimeEs(String(row.created_at)),
      createdAtIso: String(row.created_at),
    };

    emitRealtimeEvent(participantIds, {
      type: 'collab:comment_updated',
      roomId,
      comment: updated,
    });

    return jsonResp({ comment: updated });
  }

  // --- SHARED DEPARTMENT COLLECTIONS / FOLDERS ---
  const mapCollectionRow = async (row: Record<string, unknown>): Promise<PlanCollection> => {
    const planIds = (() => {
      try {
        const parsed = JSON.parse(String(row.plan_ids_json || '[]'));
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    })();
    const roomIds = (() => {
      try {
        const parsed = JSON.parse(String(row.room_ids_json || '[]'));
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    })();
    const sharedWithIds = (() => {
      try {
        const parsed = JSON.parse(String(row.shared_with_ids_json || '[]'));
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    })();

    const ownerId = String(row.owner_id);
    const isSharedWithMe = ownerId !== user.id;

    let plansPreview: LessonPlan[] | undefined;
    if (isSharedWithMe && planIds.length > 0) {
      const placeholders = planIds.map(() => '?').join(', ');
      const previewRes = await client.execute({
        sql: `SELECT payload_json FROM lesson_plans WHERE user_id = ? AND id IN (${placeholders}) LIMIT 40`,
        args: [ownerId, ...planIds],
      });
      plansPreview = previewRes.rows
        .map((r) => {
          try {
            return JSON.parse(String(r.payload_json || '{}')) as LessonPlan;
          } catch {
            return null;
          }
        })
        .filter((p): p is LessonPlan => Boolean(p && p.id));
    }

    return {
      id: String(row.id),
      ownerId,
      ownerName: String(row.owner_name || 'Docente'),
      ownerHandle: row.owner_handle ? String(row.owner_handle) : undefined,
      name: String(row.name || 'Carpeta sin nombre'),
      description: String(row.description || ''),
      department: String(row.department || 'Educación Física'),
      levelScope: String(row.level_scope || ''),
      semester: String(row.semester || ''),
      color: String(row.color || '#C7FF2E'),
      planIds,
      roomIds,
      sharedWithIds,
      plansPreview,
      isSharedWithMe,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  };

  if (pathname === '/api/collections' && method === 'GET') {
    const res = await client.execute({
      sql: `SELECT c.id, c.owner_id, c.name, c.description, c.department, c.level_scope,
                   c.semester, c.color, c.plan_ids_json, c.room_ids_json, c.shared_with_ids_json,
                   c.created_at, c.updated_at,
                   u.name AS owner_name, u.handle AS owner_handle
            FROM plan_collections c
            INNER JOIN users u ON u.id = c.owner_id
            WHERE c.owner_id = ? OR c.shared_with_ids_json LIKE ?
            ORDER BY c.updated_at DESC
            LIMIT 80`,
      args: [user.id, `%"${user.id}"%`],
    });
    const mappedAll = await Promise.all(
      res.rows.map((row) => mapCollectionRow(row as Record<string, unknown>))
    );
    const collections = mappedAll.filter(
      (mapped) => mapped.ownerId === user.id || mapped.sharedWithIds.includes(user.id)
    );
    return jsonResp({ collections });
  }

  if (pathname === '/api/collections' && method === 'POST') {
    const body = await readJsonBody(request);
    const name = String(body.name || '').trim().slice(0, 120);
    if (!name) {
      return jsonResp({ error: 'Ingresa un nombre para la carpeta o colección.' }, 400);
    }
    const description = String(body.description || '').trim().slice(0, 360);
    const department = String(body.department || 'Educación Física').trim().slice(0, 80) || 'Educación Física';
    const levelScope = String(body.levelScope || '').trim().slice(0, 80);
    const semester = String(body.semester || '').trim().slice(0, 40);
    const color = /^#[0-9a-fA-F]{6}$/.test(String(body.color || '')) ? String(body.color) : '#C7FF2E';
    const planIds = Array.isArray(body.planIds)
      ? Array.from(new Set(body.planIds.map((v) => String(v).trim().slice(0, 120)).filter(Boolean))).slice(0, 100)
      : [];
    const roomIds = Array.isArray(body.roomIds)
      ? Array.from(new Set(body.roomIds.map((v) => String(v).trim().slice(0, 120)).filter(Boolean))).slice(0, 50)
      : [];
    const sharedWithIds = Array.isArray(body.sharedWithIds)
      ? Array.from(
          new Set(
            body.sharedWithIds
              .map((v) => String(v).trim().slice(0, 120))
              .filter((id) => id && id !== user.id)
          )
        ).slice(0, 30)
      : [];

    const colId = `col_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    await client.execute({
      sql: `INSERT INTO plan_collections (
              id, owner_id, name, description, department, level_scope, semester, color,
              plan_ids_json, room_ids_json, shared_with_ids_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        colId,
        user.id,
        name,
        description,
        department,
        levelScope,
        semester,
        color,
        JSON.stringify(planIds),
        JSON.stringify(roomIds),
        JSON.stringify(sharedWithIds),
        now,
        now,
      ],
    });

    const collection: PlanCollection = {
      id: colId,
      ownerId: user.id,
      ownerName: user.name,
      ownerHandle: user.handle,
      name,
      description,
      department,
      levelScope,
      semester,
      color,
      planIds,
      roomIds,
      sharedWithIds,
      isSharedWithMe: false,
      createdAt: now,
      updatedAt: now,
    };

    for (const targetId of sharedWithIds) {
      const notif = await createUserNotification(client, {
        userId: targetId,
        actor: user,
        kind: 'collection_shared',
        referenceId: colId,
        title: `${user.name} compartió una carpeta contigo`,
        body: `Carpeta "${name}" (${department}${levelScope ? ` · ${levelScope}` : ''}).`,
        createdAtIso: now,
      });
      emitRealtimeEvent([targetId], {
        type: 'collection:shared',
        collection: { ...collection, isSharedWithMe: true },
        notification: notif,
      });
    }

    return jsonResp({ collection }, 201);
  }

  const collectionItemMatch = pathname.match(/^\/api\/collections\/([^/]+)$/);
  if (collectionItemMatch && (method === 'PUT' || method === 'DELETE')) {
    const colId = decodeURIComponent(collectionItemMatch[1]).trim();
    const existingRes = await client.execute({
      sql: `SELECT c.*, u.name AS owner_name, u.handle AS owner_handle
            FROM plan_collections c
            INNER JOIN users u ON u.id = c.owner_id
            WHERE c.id = ? LIMIT 1`,
      args: [colId],
    });
    if (existingRes.rows.length === 0) {
      return jsonResp({ error: 'Carpeta no encontrada.' }, 404);
    }
    const existingRow = existingRes.rows[0];
    if (String(existingRow.owner_id) !== user.id) {
      return jsonResp({ error: 'Solo quien creó la carpeta puede modificarla o eliminarla.' }, 403);
    }
    const prevSharedIds: string[] = (() => {
      try {
        return JSON.parse(String(existingRow.shared_with_ids_json || '[]'));
      } catch {
        return [];
      }
    })();

    if (method === 'DELETE') {
      await client.execute({
        sql: `DELETE FROM plan_collections WHERE id = ? AND owner_id = ?`,
        args: [colId, user.id],
      });
      emitRealtimeEvent([user.id, ...prevSharedIds], {
        type: 'collection:deleted',
        collectionId: colId,
      });
      return jsonResp({ ok: true, id: colId });
    }

    const body = await readJsonBody(request);
    const name =
      typeof body.name === 'string' && body.name.trim()
        ? body.name.trim().slice(0, 120)
        : String(existingRow.name);
    const description =
      typeof body.description === 'string'
        ? body.description.trim().slice(0, 360)
        : String(existingRow.description || '');
    const department =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim().slice(0, 80)
        : String(existingRow.department || 'Educación Física');
    const levelScope =
      typeof body.levelScope === 'string'
        ? body.levelScope.trim().slice(0, 80)
        : String(existingRow.level_scope || '');
    const semester =
      typeof body.semester === 'string'
        ? body.semester.trim().slice(0, 40)
        : String(existingRow.semester || '');
    const color =
      typeof body.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.color)
        ? body.color
        : String(existingRow.color || '#C7FF2E');
    const planIds = Array.isArray(body.planIds)
      ? Array.from(new Set(body.planIds.map((v) => String(v).trim().slice(0, 120)).filter(Boolean))).slice(0, 100)
      : (JSON.parse(String(existingRow.plan_ids_json || '[]')) as string[]);
    const roomIds = Array.isArray(body.roomIds)
      ? Array.from(new Set(body.roomIds.map((v) => String(v).trim().slice(0, 120)).filter(Boolean))).slice(0, 50)
      : (JSON.parse(String(existingRow.room_ids_json || '[]')) as string[]);
    const sharedWithIds = Array.isArray(body.sharedWithIds)
      ? Array.from(
          new Set(
            body.sharedWithIds
              .map((v) => String(v).trim().slice(0, 120))
              .filter((id) => id && id !== user.id)
          )
        ).slice(0, 30)
      : prevSharedIds;

    const now = new Date().toISOString();
    await client.execute({
      sql: `UPDATE plan_collections
            SET name = ?, description = ?, department = ?, level_scope = ?, semester = ?, color = ?,
                plan_ids_json = ?, room_ids_json = ?, shared_with_ids_json = ?, updated_at = ?
            WHERE id = ? AND owner_id = ?`,
      args: [
        name,
        description,
        department,
        levelScope,
        semester,
        color,
        JSON.stringify(planIds),
        JSON.stringify(roomIds),
        JSON.stringify(sharedWithIds),
        now,
        colId,
        user.id,
      ],
    });

    const collection: PlanCollection = {
      id: colId,
      ownerId: user.id,
      ownerName: user.name,
      ownerHandle: user.handle,
      name,
      description,
      department,
      levelScope,
      semester,
      color,
      planIds,
      roomIds,
      sharedWithIds,
      isSharedWithMe: false,
      createdAt: String(existingRow.created_at),
      updatedAt: now,
    };

    const newlyShared = sharedWithIds.filter((id) => !prevSharedIds.includes(id));
    for (const targetId of newlyShared) {
      const notif = await createUserNotification(client, {
        userId: targetId,
        actor: user,
        kind: 'collection_shared',
        referenceId: colId,
        title: `${user.name} compartió una carpeta contigo`,
        body: `Carpeta "${name}" (${department}${levelScope ? ` · ${levelScope}` : ''}).`,
        createdAtIso: now,
      });
      emitRealtimeEvent([targetId], {
        type: 'collection:shared',
        collection: { ...collection, isSharedWithMe: true },
        notification: notif,
      });
    }
    const existingShared = sharedWithIds.filter((id) => prevSharedIds.includes(id));
    if (existingShared.length > 0) {
      emitRealtimeEvent(existingShared, {
        type: 'collection:updated',
        collection: { ...collection, isSharedWithMe: true },
      });
    }

    return jsonResp({ collection });
  }

  const collectionCloneMatch = pathname.match(/^\/api\/collections\/([^/]+)\/clone$/);
  if (collectionCloneMatch && method === 'POST') {
    const colId = decodeURIComponent(collectionCloneMatch[1]).trim();
    const res = await client.execute({
      sql: `SELECT * FROM plan_collections WHERE id = ? LIMIT 1`,
      args: [colId],
    });
    if (res.rows.length === 0) {
      return jsonResp({ error: 'Carpeta no encontrada.' }, 404);
    }
    const row = res.rows[0];
    const ownerId = String(row.owner_id);
    const sharedWithIds = JSON.parse(String(row.shared_with_ids_json || '[]')) as string[];
    if (ownerId !== user.id && !sharedWithIds.includes(user.id)) {
      return jsonResp({ error: 'No tienes permiso para clonar esta carpeta.' }, 403);
    }
    const planIds = JSON.parse(String(row.plan_ids_json || '[]')) as string[];
    if (planIds.length === 0) {
      return jsonResp({ clonedPlans: [] });
    }
    const placeholders = planIds.map(() => '?').join(', ');
    const srcPlansRes = await client.execute({
      sql: `SELECT payload_json FROM lesson_plans WHERE user_id = ? AND id IN (${placeholders}) LIMIT 40`,
      args: [ownerId, ...planIds],
    });
    const now = new Date().toISOString();
    const clonedPlans: LessonPlan[] = [];
    for (const pr of srcPlansRes.rows) {
      try {
        const src = JSON.parse(String(pr.payload_json || '{}')) as LessonPlan;
        const clonedId = `${user.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12)}_${crypto.randomUUID()}`.slice(0, 120);
        const cloned: LessonPlan = {
          ...src,
          id: clonedId,
          courseId: '',
          isPublic: false,
          status: 'borrador',
          createdAt: now,
          updatedAt: now,
        };
        await client.execute({
          sql: `INSERT INTO lesson_plans (id, user_id, title, level, subject, context, status, is_public, payload_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
          args: [
            cloned.id,
            user.id,
            cloned.title || 'Planificación clonada',
            cloned.level || '5° Básico',
            cloned.subject || 'Educación Física y Salud',
            cloned.context || 'escolar',
            'borrador',
            JSON.stringify(cloned),
            now,
            now,
          ],
        });
        clonedPlans.push(cloned);
      } catch {
        // skip malformed row
      }
    }
    return jsonResp({ clonedPlans }, 201);
  }

  // --- REFERRALS SUMMARY ---
  if (pathname === '/api/referrals/me' && method === 'GET') {
    let referralCode = user.referralCode || '';
    if (!referralCode) {
      referralCode = generateReferralCode();
      await client.execute({
        sql: `UPDATE users SET referral_code = ? WHERE id = ?`,
        args: [referralCode, user.id],
      });
    }

    const res = await client.execute({
      sql: `SELECT r.id, r.status, r.created_at, r.qualified_at,
                   u.name AS referred_name, u.handle AS referred_handle
            FROM referrals r
            INNER JOIN users u ON u.id = r.referred_user_id
            WHERE r.referrer_user_id = ?
            ORDER BY r.created_at DESC
            LIMIT 50`,
      args: [user.id],
    });

    const entries: ReferralEntry[] = res.rows.map((r) => ({
      id: String(r.id),
      referredName: String(r.referred_name || 'Colega'),
      referredHandle: String(r.referred_handle || '@docente'),
      status:
        r.status === 'rewarded'
          ? 'rewarded'
          : r.status === 'qualified'
          ? 'qualified'
          : 'registered',
      createdAt: String(r.created_at),
      qualifiedAt: r.qualified_at ? String(r.qualified_at) : null,
    }));

    const qualifiedOnly = entries.filter((e) => e.status === 'qualified').length;
    const rewardedCount = entries.filter((e) => e.status === 'rewarded').length;
    const summary: ReferralSummary = {
      referralCode,
      totalInvited: entries.length,
      qualifiedCount: qualifiedOnly + rewardedCount,
      rewardsEarned: Math.floor(rewardedCount / 3),
      progressTowardNext: qualifiedOnly % 3,
      nextRewardThreshold: 3,
      referrals: entries,
    };
    return jsonResp(summary);
  }

  // --- TELEMETRY & PRODUCT METRICS (ADMIN DASHBOARD ONLY) ---
  if (pathname === '/api/telemetry/event' && method === 'POST') {
    const body = await readJsonBody(request);
    const eventName = String(body.eventName || '').trim();
    const meta = body.meta && typeof body.meta === 'object' ? (body.meta as Record<string, unknown>) : undefined;
    await recordAnalyticsEvent(client, { userId: user.id, eventName, meta });
    return jsonResp({ ok: true });
  }

  if (pathname === '/api/admin/metrics' && method === 'GET') {
    if (user.systemRole !== 'admin') {
      return jsonResp({ error: 'Acceso restringido solo a cuentas administradoras.' }, 403);
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const [
      usersCountRes,
      paidCountRes,
      plansCountRes,
      publicPlansRes,
      annualUnitsRes,
      coursesRes,
      calEventsRes,
      collabRoomsRes,
      referralsRes,
      eventsRes,
      errorsRes,
    ] = await Promise.all([
      client.execute({ sql: `SELECT COUNT(*) AS cnt FROM users`, args: [] }),
      client.execute({
        sql: `SELECT COUNT(*) AS cnt FROM users WHERE subscription_tier IN ('plus', 'coach', 'pro')`,
        args: [],
      }),
      client.execute({ sql: `SELECT COUNT(*) AS cnt FROM lesson_plans`, args: [] }),
      client.execute({ sql: `SELECT COUNT(*) AS cnt FROM lesson_plans WHERE is_public = 1`, args: [] }),
      client.execute({ sql: `SELECT COUNT(*) AS cnt FROM annual_units`, args: [] }),
      client.execute({ sql: `SELECT COUNT(*) AS cnt FROM courses`, args: [] }),
      client.execute({ sql: `SELECT COUNT(*) AS cnt FROM calendar_events`, args: [] }),
      client.execute({ sql: `SELECT COUNT(*) AS cnt FROM collab_rooms`, args: [] }),
      client.execute({
        sql: `SELECT COUNT(*) AS cnt FROM referrals WHERE status IN ('qualified', 'rewarded')`,
        args: [],
      }),
      client.execute({
        sql: `SELECT event_name, COUNT(*) AS cnt
              FROM analytics_events
              WHERE created_at >= ?
              GROUP BY event_name
              ORDER BY cnt DESC`,
        args: [thirtyDaysAgo],
      }),
      client.execute({
        sql: `SELECT id, source, message, route, created_at
              FROM client_error_logs
              ORDER BY created_at DESC
              LIMIT 30`,
        args: [],
      }),
    ]);

    const funnelLast30Days: Record<string, number> = {};
    for (const r of eventsRes.rows) {
      funnelLast30Days[String(r.event_name)] = Number(r.cnt || 0);
    }

    const payload: AdminMetricsResponse = {
      totals: {
        users: Number(usersCountRes.rows[0]?.cnt || 0),
        paidUsers: Number(paidCountRes.rows[0]?.cnt || 0),
        plans: Number(plansCountRes.rows[0]?.cnt || 0),
        publicPlans: Number(publicPlansRes.rows[0]?.cnt || 0),
        annualUnits: Number(annualUnitsRes.rows[0]?.cnt || 0),
        courses: Number(coursesRes.rows[0]?.cnt || 0),
        events: Number(calEventsRes.rows[0]?.cnt || 0),
        collabRooms: Number(collabRoomsRes.rows[0]?.cnt || 0),
        referralsQualified: Number(referralsRes.rows[0]?.cnt || 0),
      },
      funnelLast30Days,
      recentErrors: errorsRes.rows.map((r) => ({
        id: String(r.id),
        source: String(r.source),
        message: String(r.message),
        route: r.route ? String(r.route) : '',
        createdAt: String(r.created_at),
      })),
    };

    return jsonResp(payload);
  }

  // -------------------------------------------------------------------------
  // REAL-TIME NOTIFICATIONS & COLLABORATION INVITATIONS
  // -------------------------------------------------------------------------
  if (pathname === '/api/notifications' && method === 'GET') {
    const [friendReqRes, incomingCollabRes, outgoingCollabRes, recentRes] = await Promise.all([
      client.execute({
        sql: `SELECT f.id, f.requester_id, f.created_at,
                     u.name, u.handle, u.institution, u.role_title,
                     u.avatar_initials, u.avatar_color, u.avatar_url
              FROM friendships f
              INNER JOIN users u ON u.id = f.requester_id
              WHERE f.addressee_id = ? AND f.status = 'pending'
              ORDER BY f.created_at DESC
              LIMIT 30`,
        args: [user.id],
      }),
      client.execute({
        sql: `SELECT ci.id, ci.room_id, ci.inviter_id, ci.invitee_id, ci.status, ci.created_at,
                     r.title AS room_title,
                     u.name AS inviter_name, u.handle AS inviter_handle,
                     u.avatar_initials AS inviter_initials, u.avatar_color AS inviter_color,
                     u.avatar_url AS inviter_avatar_url
              FROM collab_invitations ci
              INNER JOIN collab_rooms r ON r.id = ci.room_id
              INNER JOIN users u ON u.id = ci.inviter_id
              WHERE ci.invitee_id = ? AND ci.status = 'pending'
              ORDER BY ci.created_at DESC
              LIMIT 30`,
        args: [user.id],
      }),
      client.execute({
        sql: `SELECT ci.id, ci.room_id, ci.inviter_id, ci.invitee_id, ci.status, ci.created_at,
                     r.title AS room_title,
                     u.name AS invitee_name, u.handle AS invitee_handle
              FROM collab_invitations ci
              INNER JOIN collab_rooms r ON r.id = ci.room_id
              INNER JOIN users u ON u.id = ci.invitee_id
              WHERE ci.inviter_id = ? AND ci.status = 'pending'
              ORDER BY ci.created_at DESC
              LIMIT 40`,
        args: [user.id],
      }),
      client.execute({
        sql: `SELECT n.id, n.kind, n.reference_id, n.actor_id, n.title, n.body, n.is_read, n.created_at,
                     u.name AS actor_name, u.handle AS actor_handle,
                     u.avatar_initials AS actor_initials, u.avatar_color AS actor_color,
                     u.avatar_url AS actor_avatar_url
              FROM user_notifications n
              LEFT JOIN users u ON u.id = n.actor_id
              WHERE n.user_id = ?
                AND n.kind NOT IN ('friend_request', 'collab_invite')
              ORDER BY n.created_at DESC
              LIMIT 25`,
        args: [user.id],
      }),
    ]);

    const pendingFriendRequests: PendingFriendRequestNotification[] = friendReqRes.rows.map((r) => {
      const iso = String(r.created_at || new Date().toISOString());
      return {
        id: String(r.id),
        userId: String(r.requester_id),
        name: String(r.name || 'Docente'),
        handle: String(r.handle || ''),
        institution: String(r.institution || ''),
        roleTitle: String(r.role_title || 'Profesor de Educación Física'),
        avatarInitials: String(r.avatar_initials || 'PE'),
        avatarColor: String(r.avatar_color || '#0F0F0F'),
        avatarUrl: r.avatar_avatar_url ? String(r.avatar_avatar_url) : r.avatar_url ? String(r.avatar_url) : null,
        createdAt: formatRelativeTimeEs(iso),
        createdAtIso: iso,
      };
    });

    const pendingCollabInvites: CollabInvitation[] = incomingCollabRes.rows.map((r) => {
      const iso = String(r.created_at || new Date().toISOString());
      return {
        id: String(r.id),
        roomId: String(r.room_id),
        roomTitle: String(r.room_title || 'Sala colaborativa'),
        inviterId: String(r.inviter_id),
        inviterName: String(r.inviter_name || 'Docente'),
        inviterHandle: String(r.inviter_handle || ''),
        inviterInitials: String(r.inviter_initials || 'PE'),
        inviterColor: String(r.inviter_color || '#0F0F0F'),
        inviterAvatarUrl: r.inviter_avatar_url ? String(r.inviter_avatar_url) : null,
        inviteeId: String(r.invitee_id),
        status: 'pending',
        createdAt: formatRelativeTimeEs(iso),
        createdAtIso: iso,
      };
    });

    const outgoingCollabInvites: CollabInvitation[] = outgoingCollabRes.rows.map((r) => {
      const iso = String(r.created_at || new Date().toISOString());
      return {
        id: String(r.id),
        roomId: String(r.room_id),
        roomTitle: String(r.room_title || 'Sala colaborativa'),
        inviterId: user.id,
        inviterName: user.name,
        inviterHandle: user.handle,
        inviterInitials: user.avatarInitials,
        inviterColor: user.avatarColor,
        inviterAvatarUrl: user.avatarUrl || null,
        inviteeId: String(r.invitee_id),
        inviteeName: String(r.invitee_name || 'Colega'),
        inviteeHandle: String(r.invitee_handle || ''),
        status: 'pending',
        createdAt: formatRelativeTimeEs(iso),
        createdAtIso: iso,
      };
    });

    const recentActivity: UserNotificationItem[] = recentRes.rows.map((r) => {
      const iso = String(r.created_at || new Date().toISOString());
      return {
        id: String(r.id),
        kind: String(r.kind) as UserNotificationKind,
        referenceId: String(r.reference_id || ''),
        actorId: r.actor_id ? String(r.actor_id) : null,
        actorName: r.actor_name ? String(r.actor_name) : null,
        actorHandle: r.actor_handle ? String(r.actor_handle) : null,
        actorInitials: r.actor_initials ? String(r.actor_initials) : null,
        actorColor: r.actor_color ? String(r.actor_color) : null,
        actorAvatarUrl: r.actor_avatar_url ? String(r.actor_avatar_url) : null,
        title: String(r.title || ''),
        body: String(r.body || ''),
        isRead: Number(r.is_read || 0) === 1,
        createdAt: formatRelativeTimeEs(iso),
        createdAtIso: iso,
      };
    });

    const unreadRecent = recentActivity.filter((n) => !n.isRead).length;
    const snapshot: NotificationsSnapshot = {
      pendingFriendRequests,
      pendingCollabInvites,
      outgoingCollabInvites,
      recentActivity,
      unreadCount: pendingFriendRequests.length + pendingCollabInvites.length + unreadRecent,
    };

    return jsonResp(snapshot);
  }

  if (pathname === '/api/notifications/read' && method === 'POST') {
    const body = await readJsonBody(request);
    const notificationId = typeof body.notificationId === 'string' ? body.notificationId.trim() : '';
    if (notificationId) {
      await client.execute({
        sql: `UPDATE user_notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
        args: [notificationId, user.id],
      });
    } else {
      await client.execute({
        sql: `UPDATE user_notifications SET is_read = 1 WHERE user_id = ?`,
        args: [user.id],
      });
    }
    return jsonResp({ ok: true });
  }

  if (pathname === '/api/collab/invitations' && method === 'POST') {
    const body = await readJsonBody(request);
    const roomId = String(body.roomId || '').trim();
    const targetUserId = String(body.targetUserId || '').trim();
    if (!roomId || !targetUserId || targetUserId === user.id) {
      return jsonResp({ error: 'Sala o usuario destino inválido.' }, 400);
    }

    const roomRes = await client.execute({
      sql: `SELECT id, owner_id, title, collaborator_ids_json FROM collab_rooms WHERE id = ? LIMIT 1`,
      args: [roomId],
    });
    if (roomRes.rows.length === 0) {
      return jsonResp({ error: 'Sala colaborativa no encontrada.' }, 404);
    }
    const roomRow = roomRes.rows[0];
    const currentCollabs = JSON.parse(String(roomRow.collaborator_ids_json || '[]')) as string[];
    const isOwnerOrMember =
      String(roomRow.owner_id) === user.id || currentCollabs.includes(user.id);
    if (!isOwnerOrMember) {
      return jsonResp({ error: 'No tienes permiso para invitar a esta sala.' }, 403);
    }
    if (String(roomRow.owner_id) === targetUserId || currentCollabs.includes(targetUserId)) {
      return jsonResp({ error: 'Esta persona ya forma parte de la sala.' }, 409);
    }

    const targetRes = await client.execute({
      sql: `SELECT id, name, handle FROM users WHERE id = ? LIMIT 1`,
      args: [targetUserId],
    });
    if (targetRes.rows.length === 0) {
      return jsonResp({ error: 'Usuario destino no encontrado.' }, 404);
    }

    const existingInvite = await client.execute({
      sql: `SELECT id FROM collab_invitations WHERE room_id = ? AND invitee_id = ? AND status = 'pending' LIMIT 1`,
      args: [roomId, targetUserId],
    });
    if (existingInvite.rows.length > 0) {
      return jsonResp({ ok: true, alreadyPending: true, invitationId: String(existingInvite.rows[0].id) });
    }

    const invId = `cinv_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const roomTitle = String(roomRow.title || 'Sala colaborativa');
    await client.execute({
      sql: `INSERT INTO collab_invitations (id, room_id, inviter_id, invitee_id, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'pending', ?, ?)`,
      args: [invId, roomId, user.id, targetUserId, now, now],
    });

    const invitation: CollabInvitation = {
      id: invId,
      roomId,
      roomTitle,
      inviterId: user.id,
      inviterName: user.name,
      inviterHandle: user.handle,
      inviterInitials: user.avatarInitials,
      inviterColor: user.avatarColor,
      inviterAvatarUrl: user.avatarUrl || null,
      inviteeId: targetUserId,
      inviteeName: String(targetRes.rows[0].name || 'Colega'),
      inviteeHandle: String(targetRes.rows[0].handle || ''),
      status: 'pending',
      createdAt: 'Ahora',
      createdAtIso: now,
    };

    const notif = await createUserNotification(client, {
      userId: targetUserId,
      actor: user,
      kind: 'collab_invite',
      referenceId: invId,
      title: `${user.name} te invitó a colaborar`,
      body: `Sala "${roomTitle}"`,
      createdAtIso: now,
    });

    emitRealtimeEvent([targetUserId], {
      type: 'collab:invite_received',
      invitation,
      notification: notif,
    });
    emitRealtimeEvent([user.id], {
      type: 'collab:invite_sent',
      invitation,
    });

    return jsonResp({ ok: true, invitation }, 201);
  }

  const respondCollabInviteMatch = pathname.match(/^\/api\/collab\/invitations\/([^/]+)\/respond$/);
  if (respondCollabInviteMatch && method === 'POST') {
    const invitationId = decodeURIComponent(respondCollabInviteMatch[1]).trim();
    const body = await readJsonBody(request);
    const action = String(body.action || '');
    if (action !== 'accept' && action !== 'decline') {
      return jsonResp({ error: 'Acción inválida.' }, 400);
    }

    const invRes = await client.execute({
      sql: `SELECT ci.id, ci.room_id, ci.inviter_id, ci.invitee_id, ci.status,
                   r.title AS room_title, r.owner_id, r.collaborator_ids_json
            FROM collab_invitations ci
            INNER JOIN collab_rooms r ON r.id = ci.room_id
            WHERE ci.id = ? AND ci.invitee_id = ? AND ci.status = 'pending'
            LIMIT 1`,
      args: [invitationId, user.id],
    });
    if (invRes.rows.length === 0) {
      return jsonResp({ error: 'No encontramos esta invitación pendiente.' }, 404);
    }

    const row = invRes.rows[0];
    const roomId = String(row.room_id);
    const roomTitle = String(row.room_title || 'Sala colaborativa');
    const inviterId = String(row.inviter_id);
    const ownerId = String(row.owner_id);
    const currentCollabs = JSON.parse(String(row.collaborator_ids_json || '[]')) as string[];
    const now = new Date().toISOString();

    if (action === 'accept') {
      const nextCollabs = Array.from(new Set([...currentCollabs, user.id]));
      const joinMsgId = `cmsg_${crypto.randomUUID()}`;
      await client.batch(
        [
          {
            sql: `UPDATE collab_invitations SET status = 'accepted', updated_at = ? WHERE id = ?`,
            args: [now, invitationId],
          },
          {
            sql: `UPDATE collab_rooms SET collaborator_ids_json = ?, last_activity = ?, updated_at = ? WHERE id = ?`,
            args: [JSON.stringify(nextCollabs), now, now, roomId],
          },
          {
            sql: `INSERT INTO collab_messages (id, room_id, sender_id, text, section_tag, is_pinned, reactions_json, created_at)
                  VALUES (?, ?, ?, ?, 'Colaboración', 0, '{}', ?)`,
            args: [joinMsgId, roomId, user.id, `${user.name} aceptó la invitación y se unió a la sala.`, now],
          },
          {
            sql: `UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND kind = 'collab_invite' AND reference_id = ?`,
            args: [user.id, invitationId],
          },
        ],
        'write'
      );

      const notif = await createUserNotification(client, {
        userId: inviterId,
        actor: user,
        kind: 'collab_accepted',
        referenceId: roomId,
        title: `${user.name} aceptó colaborar`,
        body: `Ya participa en la sala "${roomTitle}".`,
        createdAtIso: now,
      });

      const targetUsers = Array.from(new Set([inviterId, ownerId, user.id, ...nextCollabs]));
      emitRealtimeEvent(targetUsers, {
        type: 'collab:invite_accepted',
        invitationId,
        roomId,
        roomTitle,
        acceptedByUserId: user.id,
        acceptedByName: user.name,
        notification: notif,
      });

      return jsonResp({ ok: true, status: 'accepted', roomId, roomTitle });
    }

    await client.batch(
      [
        {
          sql: `UPDATE collab_invitations SET status = 'declined', updated_at = ? WHERE id = ?`,
          args: [now, invitationId],
        },
        {
          sql: `UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND kind = 'collab_invite' AND reference_id = ?`,
          args: [user.id, invitationId],
        },
      ],
      'write'
    );

    const declineNotif = await createUserNotification(client, {
      userId: inviterId,
      actor: user,
      kind: 'collab_declined',
      referenceId: roomId,
      title: `${user.name} rechazó la invitación`,
      body: `Sala "${roomTitle}"`,
      createdAtIso: now,
    });

    emitRealtimeEvent([inviterId, user.id], {
      type: 'collab:invite_declined',
      invitationId,
      roomId,
      roomTitle,
      declinedByUserId: user.id,
      declinedByName: user.name,
      notification: declineNotif,
    });

    return jsonResp({ ok: true, status: 'declined', roomId });
  }

  return null;
}

export async function createUserNotification(
  client: Client,
  params: {
    userId: string;
    actor?: AuthUser | null;
    kind: UserNotificationKind;
    referenceId: string;
    title: string;
    body: string;
    createdAtIso?: string;
  }
): Promise<UserNotificationItem> {
  const id = `ntf_${crypto.randomUUID()}`;
  const now = params.createdAtIso || new Date().toISOString();
  await client.execute({
    sql: `INSERT INTO user_notifications (id, user_id, actor_id, kind, reference_id, title, body, is_read, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    args: [
      id,
      params.userId,
      params.actor?.id || null,
      params.kind,
      params.referenceId,
      params.title.slice(0, 140),
      params.body.slice(0, 260),
      now,
    ],
  });
  return {
    id,
    kind: params.kind,
    referenceId: params.referenceId,
    actorId: params.actor?.id || null,
    actorName: params.actor?.name || null,
    actorHandle: params.actor?.handle || null,
    actorInitials: params.actor?.avatarInitials || null,
    actorColor: params.actor?.avatarColor || null,
    actorAvatarUrl: params.actor?.avatarUrl || null,
    title: params.title,
    body: params.body,
    isRead: false,
    createdAt: 'Ahora',
    createdAtIso: now,
  };
}

/**
 * Resolves `@handle` mentions in text, creates persisted notifications, and pushes them in real time.
 * Returns the set of user IDs that received a mention notification.
 */
export async function notifyMentionedUsers(
  client: Client,
  params: {
    actor: AuthUser;
    text: string;
    kind: 'mention_collab' | 'mention_feed';
    referenceId: string;
    contextLabel: string;
    allowedUserIds?: string[];
    createdAtIso?: string;
  }
): Promise<Set<string>> {
  const notifiedIds = new Set<string>();
  const handles = extractMentionHandles(params.text, 5);
  if (handles.length === 0) return notifiedIds;

  const placeholders = handles.map(() => '?').join(', ');
  const res = await client.execute({
    sql: `SELECT id, LOWER(handle) AS lower_handle FROM users WHERE LOWER(handle) IN (${placeholders})`,
    args: handles,
  });

  const allowedSet = params.allowedUserIds ? new Set(params.allowedUserIds) : null;
  const now = params.createdAtIso || new Date().toISOString();

  for (const row of res.rows) {
    const targetId = String(row.id || '');
    if (!targetId || targetId === params.actor.id) continue;
    if (allowedSet && !allowedSet.has(targetId)) continue;
    if (notifiedIds.has(targetId)) continue;
    notifiedIds.add(targetId);

    const notif = await createUserNotification(client, {
      userId: targetId,
      actor: params.actor,
      kind: params.kind,
      referenceId: params.referenceId,
      title: `${params.actor.name} te mencionó ${params.contextLabel}`,
      body: params.text.slice(0, 140),
      createdAtIso: now,
    });
    emitRealtimeEvent([targetId], {
      type: 'notification:created',
      notification: notif,
    });
  }

  return notifiedIds;
}

export async function getUserAiTokenSummary(
  client: Client,
  user: AuthUser,
  includeLogs = false
): Promise<AiTokenUsageSummary> {
  const monthKey = getCurrentMonthKey();
  const aggRes = await client.execute({
    sql: `SELECT
            COALESCE(SUM(CASE WHEN cached = 0 THEN total_tokens ELSE 0 END), 0) AS tokens_used,
            COALESCE(SUM(CASE WHEN cached = 0 AND action != 'autocomplete' THEN 1 ELSE 0 END), 0) AS requests_used,
            COALESCE(SUM(CASE WHEN cached = 1 THEN 1 ELSE 0 END), 0) AS cache_hits
          FROM ai_token_usage
          WHERE user_id = ? AND month_key = ?`,
    args: [user.id, monthKey],
  });

  let recentLogs: AiUsageLogEntry[] | undefined;
  if (includeLogs) {
    const logsRes = await client.execute({
      sql: `SELECT id, action, model, total_tokens, cached, created_at
            FROM ai_token_usage
            WHERE user_id = ? AND month_key = ?
            ORDER BY created_at DESC
            LIMIT 10`,
      args: [user.id, monthKey],
    });
    recentLogs = logsRes.rows.map((r) => ({
      id: String(r.id),
      action: String(r.action) as AiUsageLogEntry['action'],
      model: String(r.model),
      totalTokens: Number(r.total_tokens || 0),
      cached: Number(r.cached || 0) === 1,
      createdAt: String(r.created_at),
    }));
  }

  return computeAiTokenSummary({
    tier: user.subscriptionTier,
    isAdmin: user.systemRole === 'admin',
    monthKey,
    tokensUsed: Number(aggRes.rows[0]?.tokens_used || 0),
    requestsUsed: Number(aggRes.rows[0]?.requests_used || 0),
    cacheHits: Number(aggRes.rows[0]?.cache_hits || 0),
    recentLogs,
  });
}

export async function recordAiTokenUsage(
  client: Client,
  params: {
    userId: string;
    action: AiUsageLogEntry['action'];
    model: string;
    promptTokens?: number;
    outputTokens?: number;
    thoughtTokens?: number;
    totalTokens?: number;
    cached?: boolean;
  }
): Promise<void> {
  const now = new Date().toISOString();
  const monthKey = getCurrentMonthKey();
  const promptTokens = Math.max(0, Math.round(params.promptTokens ?? 0));
  const outputTokens = Math.max(0, Math.round(params.outputTokens ?? 0));
  const thoughtTokens = Math.max(0, Math.round(params.thoughtTokens ?? 0));
  const totalTokens = Math.max(
    0,
    Math.round(params.totalTokens ?? promptTokens + outputTokens + thoughtTokens)
  );
  await client.execute({
    sql: `INSERT INTO ai_token_usage (
            id, user_id, month_key, action, model,
            prompt_tokens, output_tokens, thought_tokens, total_tokens, cached, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      `aiu-${crypto.randomUUID()}`,
      params.userId,
      monthKey,
      params.action,
      params.model,
      promptTokens,
      outputTokens,
      thoughtTokens,
      params.cached ? 0 : totalTokens,
      params.cached ? 1 : 0,
      now,
    ],
  });
}

export async function getCachedAiResponse(
  client: Client,
  cacheKey: string
): Promise<unknown | null> {
  const res = await client.execute({
    sql: `SELECT response_json, created_at FROM ai_response_cache WHERE cache_key = ? LIMIT 1`,
    args: [cacheKey],
  });
  const row = res.rows[0];
  if (!row || !row.response_json) return null;

  // Cache entries stay valid for 14 days
  const ageMs = Date.now() - new Date(String(row.created_at)).getTime();
  if (Number.isFinite(ageMs) && ageMs > 14 * 24 * 60 * 60 * 1000) {
    return null;
  }
  try {
    return JSON.parse(String(row.response_json));
  } catch {
    return null;
  }
}

export async function saveCachedAiResponse(
  client: Client,
  cacheKey: string,
  action: string,
  data: unknown
): Promise<void> {
  try {
    await client.execute({
      sql: `INSERT INTO ai_response_cache (cache_key, action, response_json, created_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(cache_key) DO UPDATE SET
              response_json = excluded.response_json,
              created_at = excluded.created_at`,
      args: [cacheKey, action, JSON.stringify(data), new Date().toISOString()],
    });
  } catch {
    // Non-blocking cache write
  }
}

