import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import type { Client } from '@libsql/client';
import { GoogleGenAI } from '@google/genai';
import {
  formatGeminiCorrectionResult,
  formatGeminiRealtimeTips,
  formatPlanFieldText,
} from '../src/utils/planTextFormatter.ts';
import { extractHashtags } from '../src/utils/socialLogic.ts';
import {
  ADMIN_EMAIL,
  ALLOWED_REGISTRATION_DOMAIN,
  ALLOWED_REGISTRATION_DOMAINS,
  ALLOWED_REGISTRATION_DOMAINS_LABEL,
  deriveHandleFromEmail,
  deriveInitialsFromName,
  formatPublicHandle,
  isAllowedRegistrationEmail,
  isTestAccountEmail,
  isTestAccountProfile,
  isUfroInstitutionalEmail,
  isValidEmailFormat,
  isValidPublicHandle,
  isValidReferralCode,
  normalizeEmail,
  normalizePublicHandle,
  normalizeReferralCode,
  validatePasswordRotation,
  validatePasswordStrength,
} from '../src/utils/authValidation.ts';
import {
  isValidSafeImageDataUrl,
  MAX_AVATAR_DATA_URL_BYTES,
  MAX_LOGO_DATA_URL_BYTES,
} from '../src/utils/imageUpload.ts';
import { getPlanCapabilities, resolveEffectiveRoleMode } from '../src/utils/subscriptionLogic.ts';
import {
  resolveInitialRoleFromContexts,
  resolvePersonalizedOffer,
  sanitizeClientVolume,
  sanitizeInterests,
  sanitizeOptionalAge,
  sanitizeProfileContexts,
  sanitizeWorkContext,
} from '../src/utils/profileOnboardingLogic.ts';
import {
  BASE_MONTHLY_PRICE_CLP,
  REGULAR_MONTHLY_PRICE_CLP,
  canRedeemActivationKey,
  canTierUpgradeTo,
  formatPromoDurationLabel,
  formatRandomKeyFromBytes,
  isPromoCodeExpired,
  isValidPromoCodeFormat,
  normalizePromoCode,
  validateCreatePromoCodeInput,
} from '../src/utils/promoCodeLogic.ts';
import {
  validateCreateFeedbackInput,
  validateUpdateFeedbackInput,
} from '../src/utils/feedbackLogic.ts';
import {
  PROMO_3M_LAUNCH_PRICE_CLP,
  buildMercadoPagoPreapprovalPayload,
  buildMercadoPagoSignatureManifest,
  computeCheckoutQuote,
  computeNextMonthlyRenewalISO,
  isSubscriptionExpired,
  mapMercadoPagoPreapprovalStatus,
  mapMercadoPagoStatus,
  parseMercadoPagoSignatureHeader,
  sanitizeTransferReferenceNote,
  validateCheckoutTarget,
} from '../src/utils/paymentLogic.ts';
import {
  MIN_AUTOCOMPLETE_CHARS,
  sanitizeAutocompleteSuggestion,
} from '../src/utils/autocompleteLogic.ts';
import { buildAiCacheFingerprint } from '../src/utils/aiTokenBudget.ts';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  clearReferralCacheForUser,
  createAndSendEmailOtp,
  createUserNotification,
  ensurePlatformExtensionsSchema,
  extractSessionTokenFromRequest,
  generateReferralCode,
  getCachedAiResponse,
  getUserAiTokenSummary,
  handlePublicCatalogRequest,
  handleSitemapRequest,
  handleWorkspaceCloudRequest,
  isHttpsRequest,
  isTransactionalEmailConfigured,
  maybeQualifyReferralAndReward,
  notifyMentionedUsers,
  recordAiTokenUsage,
  recordAnalyticsEvent,
  recordClientError,
  saveCachedAiResponse,
  sendPaymentReceiptEmailAsync,
  sendWelcomeEmailAsync,
  verifyAndConsumeEmailOtp,
} from './platformExtensions.ts';
import { broadcastRealtimeEvent, emitRealtimeEvent } from './realtimeBus.ts';
import {
  buildPersonalDataExport,
  deleteUserAndRelatedData,
} from './routes/accountPrivacyRoutes.ts';
import {
  handleAuthenticatedProgressPortalRoutes,
  handlePublicProgressPortalRoute,
} from './routes/progressPortalRoutes.ts';
import type {
  AdminPromoCode,
  AuthUser,
  FeedComment,
  FeedPost,
  FeedRepostOrigin,
  FollowUserSummary,
  FriendConnection,
  FriendStatus,
  LessonPlan,
  PaidSubscriptionTier,
  PaymentBillingCycle,
  PaymentBillingMode,
  PaymentOrderStatus,
  PaymentOrderSummary,
  PaymentProvider,
  PromoCodeKind,
  PublicProfileData,
  SubscriptionProvider,
  SubscriptionStatus,
  SubscriptionTier,
  SystemRole,
  UserFeedbackCategory,
  UserFeedbackItem,
  UserFeedbackStatus,
  UserRedeemedBenefit,
  UserRoleMode,
} from '../src/types.ts';

export { handleSitemapRequest };

export type StorageEngine = 'turso' | 'local-sqlite';

export interface ApiEnv {
  GEMINI_API_KEY?: string;
  ADMIN_INITIAL_PASSWORD?: string;
  ADMIN_SETUP_TOKEN?: string;
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  APP_URL?: string;
  MERCADOPAGO_ACCESS_TOKEN?: string;
  MERCADOPAGO_WEBHOOK_SECRET?: string;
  PAYMENT_BANK_INFO?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  GOOGLE_CLIENT_ID?: string;
}

export interface ApiRuntimeContext {
  getDb: () => Client;
  storageEngine: StorageEngine;
  env: ApiEnv;
  clientIp: string;
}

const MODEL_NAME = 'gemini-helium';
const FAST_MODEL_NAME = 'gemini-3.5-flash-lite';
const MODEL_FALLBACK_CHAIN = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;
const FAST_FALLBACK_CHAIN = ['gemini-3.5-flash-lite', 'gemini-helium', 'gemini-4-hydrogen'] as const;
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 25;
const ALLOWED_AVATAR_COLORS = new Set([
  '#0F0F0F',
  '#2E2E2E',
  '#808080',
  '#C7FF2E',
  '#111214',
  '#F26666',
  '#9884F4',
  '#7CD4FA',
  '#85E8A8',
  '#0057FF',
]);

const attemptBuckets = new Map<string, { count: number; resetAt: number }>();
const initializedClients = new WeakSet<Client>();
const initPromises = new WeakMap<Client, Promise<void>>();
const initializedTursoUrls = new Set<string>();

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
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

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const text = await request.text();
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(plainPassword: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plainPassword, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function checkRateLimit(bucketKey: string, maxAttempts = RATE_LIMIT_MAX_ATTEMPTS): boolean {
  const now = Date.now();
  const entry = attemptBuckets.get(bucketKey);
  if (!entry || entry.resetAt <= now) {
    attemptBuckets.set(bucketKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= maxAttempts;
}

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, '\\$&');
}

function defaultRoleTitleForMode(roleMode: UserRoleMode): string {
  if (roleMode === 'estudiante') return 'Estudiante de Pedagogía en EF';
  if (roleMode === 'entrenador') return 'Entrenador Deportivo';
  return 'Profesor de Educación Física';
}

function mapUserRow(row: Record<string, unknown>): AuthUser {
  const subscriptionTier = (
    row.subscription_tier === 'plus' ||
    row.subscription_tier === 'coach' ||
    row.subscription_tier === 'pro'
      ? row.subscription_tier
      : 'free'
  ) as SubscriptionTier;
  const rawRoleMode = (
    row.role_mode === 'estudiante' || row.role_mode === 'entrenador'
      ? row.role_mode
      : 'docente'
  ) as UserRoleMode;
  const effectiveRole = resolveEffectiveRoleMode(rawRoleMode, subscriptionTier);

  const rawSubStatus = String(row.subscription_status || 'none');
  const subscriptionStatus: SubscriptionStatus =
    rawSubStatus === 'active' ||
    rawSubStatus === 'pending' ||
    rawSubStatus === 'paused' ||
    rawSubStatus === 'cancelled' ||
    rawSubStatus === 'expired'
      ? rawSubStatus
      : subscriptionTier !== 'free'
      ? 'active'
      : 'none';

  const rawSubProvider = row.subscription_provider ? String(row.subscription_provider) : null;
  const subscriptionProvider: SubscriptionProvider | null =
    rawSubProvider === 'mercadopago' ||
    rawSubProvider === 'bank_transfer' ||
    rawSubProvider === 'promo_key' ||
    rawSubProvider === 'referral_reward' ||
    rawSubProvider === 'admin'
      ? rawSubProvider
      : null;

  let parsedContexts: unknown = [];
  if (typeof row.profile_contexts_json === 'string' && row.profile_contexts_json.trim()) {
    try {
      parsedContexts = JSON.parse(row.profile_contexts_json);
    } catch {
      parsedContexts = [];
    }
  }
  let parsedInterests: unknown = [];
  if (typeof row.interests_json === 'string' && row.interests_json.trim()) {
    try {
      parsedInterests = JSON.parse(row.interests_json);
    } catch {
      parsedInterests = [];
    }
  }
  const rawOffer = row.personalized_offer ? String(row.personalized_offer) : null;
  const personalizedOffer =
    rawOffer === 'coach_3m_2990' || rawOffer === 'student_beta' || rawOffer === 'teacher_plus'
      ? rawOffer
      : null;

  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    handle: String(row.handle),
    roleTitle: String(row.role_title || defaultRoleTitleForMode(effectiveRole)),
    institution: String(row.institution || ''),
    city: String(row.city || ''),
    specialty: String(row.specialty || ''),
    bio: String(row.bio || ''),
    avatarInitials: String(row.avatar_initials || 'PE'),
    avatarColor: String(row.avatar_color || '#0F0F0F'),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    institutionSubtitle: String(row.institution_subtitle || ''),
    institutionLogoUrl: row.institution_logo_url ? String(row.institution_logo_url) : null,
    institutionAccentColor: String(row.institution_accent_color || '#C7FF2E'),
    referralCode: row.referral_code ? String(row.referral_code) : undefined,
    emailVerified: row.email_verified === undefined ? true : Number(row.email_verified) === 1,
    systemRole: (row.system_role === 'admin' ? 'admin' : 'user') as SystemRole,
    roleMode: effectiveRole,
    subscriptionTier,
    subscriptionStatus,
    subscriptionProvider,
    subscriptionRenewsAt: row.subscription_renews_at ? String(row.subscription_renews_at) : null,
    subscriptionAutoRenew: Number(row.subscription_auto_renew || 0) === 1,
    mustChangePassword: Number(row.must_change_password) === 1,
    profileCompleted:
      row.profile_completed === undefined ? true : Number(row.profile_completed) === 1,
    profileContexts: sanitizeProfileContexts(parsedContexts),
    age: sanitizeOptionalAge(row.age),
    workContext: sanitizeWorkContext(row.work_context),
    clientVolume: sanitizeClientVolume(row.client_volume),
    interests: sanitizeInterests(parsedInterests),
    personalizedOffer,
    createdAt: String(row.created_at),
  };
}

function formatRelativeTimeEs(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 30) return `Hace ${diffDays} d`;
  return iso.slice(0, 10);
}

export async function ensureDatabaseReady(client: Client, env: ApiEnv): Promise<void> {
  const tursoUrlKey = (env.TURSO_DATABASE_URL || '').trim();
  if (initializedClients.has(client) || (tursoUrlKey && initializedTursoUrls.has(tursoUrlKey))) {
    return;
  }
  const existing = initPromises.get(client);
  if (existing) {
    await existing;
    return;
  }

  const run = (async () => {
    await client.batch(
      [
        `CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT,
          name TEXT NOT NULL,
          handle TEXT NOT NULL,
          role_title TEXT NOT NULL DEFAULT '',
          institution TEXT NOT NULL DEFAULT '',
          city TEXT NOT NULL DEFAULT '',
          specialty TEXT NOT NULL DEFAULT '',
          bio TEXT NOT NULL DEFAULT '',
          avatar_initials TEXT NOT NULL,
          avatar_color TEXT NOT NULL DEFAULT '#111214',
          system_role TEXT NOT NULL DEFAULT 'user',
          role_mode TEXT NOT NULL DEFAULT 'docente',
          subscription_tier TEXT NOT NULL DEFAULT 'free',
          must_change_password INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )`,
        `CREATE INDEX IF NOT EXISTS idx_users_handle ON users(LOWER(handle))`,
        `CREATE INDEX IF NOT EXISTS idx_users_name ON users(LOWER(name))`,
        `CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)`,
        `CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at)`,
        `CREATE TABLE IF NOT EXISTS lesson_plans (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          context TEXT NOT NULL DEFAULT 'escolar',
          level TEXT NOT NULL,
          subject TEXT NOT NULL,
          course_id TEXT NOT NULL DEFAULT '',
          plan_date TEXT NOT NULL DEFAULT '',
          duration_minutes INTEGER NOT NULL DEFAULT 90,
          status TEXT NOT NULL DEFAULT 'borrador',
          is_public INTEGER NOT NULL DEFAULT 0,
          oa_codes_json TEXT NOT NULL DEFAULT '[]',
          payload_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_lesson_plans_user_updated
          ON lesson_plans(user_id, updated_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_lesson_plans_public
          ON lesson_plans(is_public, updated_at DESC)`,
        `CREATE TABLE IF NOT EXISTS friendships (
          id TEXT PRIMARY KEY,
          requester_id TEXT NOT NULL,
          addressee_id TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          UNIQUE(requester_id, addressee_id),
          FOREIGN KEY (requester_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (addressee_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_friendships_requester ON friendships(requester_id, status)`,
        `CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON friendships(addressee_id, status)`,
        `CREATE TABLE IF NOT EXISTS feed_posts (
          id TEXT PRIMARY KEY,
          author_id TEXT NOT NULL,
          plan_id TEXT NOT NULL DEFAULT '',
          commentary TEXT NOT NULL DEFAULT '',
          plan_snapshot_json TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_feed_posts_created ON feed_posts(created_at DESC)`,
        `CREATE TABLE IF NOT EXISTS feed_likes (
          post_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (post_id, user_id),
          FOREIGN KEY (post_id) REFERENCES feed_posts(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE TABLE IF NOT EXISTS feed_comments (
          id TEXT PRIMARY KEY,
          post_id TEXT NOT NULL,
          author_id TEXT NOT NULL,
          text TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (post_id) REFERENCES feed_posts(id) ON DELETE CASCADE,
          FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_feed_comments_post ON feed_comments(post_id, created_at ASC)`,
        `CREATE TABLE IF NOT EXISTS promo_codes (
          id TEXT PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          kind TEXT NOT NULL,
          target_tier TEXT NOT NULL,
          discount_percent INTEGER,
          duration_months INTEGER,
          max_uses INTEGER NOT NULL DEFAULT 1,
          uses_count INTEGER NOT NULL DEFAULT 0,
          is_active INTEGER NOT NULL DEFAULT 1,
          expires_at TEXT,
          note TEXT NOT NULL DEFAULT '',
          created_by_id TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (created_by_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_promo_codes_code ON promo_codes(code)`,
        `CREATE TABLE IF NOT EXISTS code_redemptions (
          id TEXT PRIMARY KEY,
          code_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          target_tier TEXT NOT NULL,
          discount_percent INTEGER,
          duration_months INTEGER,
          redeemed_at TEXT NOT NULL,
          UNIQUE(code_id, user_id),
          FOREIGN KEY (code_id) REFERENCES promo_codes(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_code_redemptions_user ON code_redemptions(user_id, redeemed_at DESC)`,
        `CREATE TABLE IF NOT EXISTS user_feedback (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          user_name TEXT NOT NULL DEFAULT '',
          user_email TEXT NOT NULL DEFAULT '',
          category TEXT NOT NULL,
          section TEXT NOT NULL DEFAULT 'Otro / General',
          subject TEXT NOT NULL,
          description TEXT NOT NULL,
          page_path TEXT NOT NULL DEFAULT '/app',
          status TEXT NOT NULL DEFAULT 'nuevo',
          admin_note TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_user_feedback_created ON user_feedback(created_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_user_feedback_user ON user_feedback(user_id, created_at DESC)`,
        `CREATE TABLE IF NOT EXISTS progress_share_links (
          token TEXT PRIMARY KEY,
          owner_user_id TEXT NOT NULL,
          course_id TEXT NOT NULL,
          student_id TEXT NOT NULL,
          student_name TEXT NOT NULL,
          course_name TEXT NOT NULL,
          include_grades INTEGER NOT NULL DEFAULT 1,
          include_fitness INTEGER NOT NULL DEFAULT 1,
          include_attendance INTEGER NOT NULL DEFAULT 1,
          snapshot_json TEXT NOT NULL,
          pin_hash TEXT,
          created_at TEXT NOT NULL,
          expires_at TEXT,
          revoked_at TEXT,
          FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_progress_links_owner ON progress_share_links(owner_user_id, created_at DESC)`,
        `CREATE TABLE IF NOT EXISTS payment_orders (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          target_tier TEXT NOT NULL,
          billing_months INTEGER NOT NULL DEFAULT 1,
          billing_mode TEXT NOT NULL DEFAULT 'recurring_monthly',
          base_amount_clp INTEGER NOT NULL,
          discount_code TEXT,
          discount_percent INTEGER NOT NULL DEFAULT 0,
          final_amount_clp INTEGER NOT NULL,
          provider TEXT NOT NULL DEFAULT 'mercadopago',
          status TEXT NOT NULL DEFAULT 'pending',
          external_reference TEXT NOT NULL UNIQUE,
          provider_preference_id TEXT,
          provider_preapproval_id TEXT,
          provider_payment_id TEXT,
          next_payment_date TEXT,
          checkout_url TEXT,
          reference_note TEXT NOT NULL DEFAULT '',
          payer_email TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          paid_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id, created_at DESC)`,
        `CREATE INDEX IF NOT EXISTS idx_payment_orders_ext_ref ON payment_orders(external_reference)`,
        `CREATE TABLE IF NOT EXISTS mp_webhook_events (
          event_key TEXT PRIMARY KEY,
          topic TEXT NOT NULL,
          resource_id TEXT NOT NULL,
          processed_at TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS payment_ledger (
          id TEXT PRIMARY KEY,
          order_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          provider TEXT NOT NULL,
          provider_event_id TEXT,
          target_tier TEXT NOT NULL,
          amount_clp INTEGER NOT NULL,
          status TEXT NOT NULL,
          recorded_at TEXT NOT NULL
        )`,
        `CREATE INDEX IF NOT EXISTS idx_payment_ledger_recorded ON payment_ledger(recorded_at DESC)`,
      ],
      'write'
    );

    // Create extension tables in 1 batch BEFORE checking columns across all tables
    await ensurePlatformExtensionsSchema(client);

    // Single HTTP roundtrip to inspect existing columns across all migrated tables
    // (avoids exceeding Cloudflare Workers Free Tier's 50-subrequest cap on cold start)
    const migratedTables = [
      'users',
      'payment_orders',
      'promo_codes',
      'code_redemptions',
      'feed_posts',
      'progress_share_links',
      'collab_messages',
    ] as const;

    const existingColsByTable = new Map<string, Set<string>>();
    const pragmaResults = await client.batch(
      migratedTables.map((tbl) => `SELECT name FROM pragma_table_info('${tbl}')`),
      'read'
    );
    migratedTables.forEach((tbl, idx) => {
      const cols = new Set<string>();
      const rows = pragmaResults[idx]?.rows || [];
      for (const row of rows) {
        const name = String((row as Record<string, unknown>).name || '').toLowerCase();
        if (name) cols.add(name);
      }
      existingColsByTable.set(tbl, cols);
    });

    const columnMigrations: Array<{ table: (typeof migratedTables)[number]; column: string; sql: string }> = [
      { table: 'users', column: 'role_title', sql: `ALTER TABLE users ADD COLUMN role_title TEXT NOT NULL DEFAULT ''` },
      { table: 'users', column: 'institution', sql: `ALTER TABLE users ADD COLUMN institution TEXT NOT NULL DEFAULT ''` },
      { table: 'users', column: 'city', sql: `ALTER TABLE users ADD COLUMN city TEXT NOT NULL DEFAULT ''` },
      { table: 'users', column: 'specialty', sql: `ALTER TABLE users ADD COLUMN specialty TEXT NOT NULL DEFAULT ''` },
      { table: 'users', column: 'bio', sql: `ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT ''` },
      { table: 'users', column: 'subscription_status', sql: `ALTER TABLE users ADD COLUMN subscription_status TEXT NOT NULL DEFAULT 'none'` },
      { table: 'users', column: 'subscription_provider', sql: `ALTER TABLE users ADD COLUMN subscription_provider TEXT` },
      { table: 'users', column: 'subscription_preapproval_id', sql: `ALTER TABLE users ADD COLUMN subscription_preapproval_id TEXT` },
      { table: 'users', column: 'subscription_renews_at', sql: `ALTER TABLE users ADD COLUMN subscription_renews_at TEXT` },
      { table: 'users', column: 'subscription_auto_renew', sql: `ALTER TABLE users ADD COLUMN subscription_auto_renew INTEGER NOT NULL DEFAULT 0` },
      { table: 'users', column: 'profile_completed', sql: `ALTER TABLE users ADD COLUMN profile_completed INTEGER NOT NULL DEFAULT 1` },
      { table: 'users', column: 'profile_contexts_json', sql: `ALTER TABLE users ADD COLUMN profile_contexts_json TEXT NOT NULL DEFAULT '[]'` },
      { table: 'users', column: 'age', sql: `ALTER TABLE users ADD COLUMN age INTEGER` },
      { table: 'users', column: 'work_context', sql: `ALTER TABLE users ADD COLUMN work_context TEXT` },
      { table: 'users', column: 'client_volume', sql: `ALTER TABLE users ADD COLUMN client_volume TEXT` },
      { table: 'users', column: 'interests_json', sql: `ALTER TABLE users ADD COLUMN interests_json TEXT NOT NULL DEFAULT '[]'` },
      { table: 'users', column: 'personalized_offer', sql: `ALTER TABLE users ADD COLUMN personalized_offer TEXT` },
      { table: 'users', column: 'avatar_url', sql: `ALTER TABLE users ADD COLUMN avatar_url TEXT` },
      { table: 'users', column: 'institution_subtitle', sql: `ALTER TABLE users ADD COLUMN institution_subtitle TEXT NOT NULL DEFAULT ''` },
      { table: 'users', column: 'institution_logo_url', sql: `ALTER TABLE users ADD COLUMN institution_logo_url TEXT` },
      { table: 'users', column: 'institution_accent_color', sql: `ALTER TABLE users ADD COLUMN institution_accent_color TEXT NOT NULL DEFAULT '#C7FF2E'` },
      { table: 'users', column: 'referral_code', sql: `ALTER TABLE users ADD COLUMN referral_code TEXT` },
      { table: 'users', column: 'referred_by_user_id', sql: `ALTER TABLE users ADD COLUMN referred_by_user_id TEXT` },
      { table: 'users', column: 'email_verified', sql: `ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1` },
      { table: 'payment_orders', column: 'billing_mode', sql: `ALTER TABLE payment_orders ADD COLUMN billing_mode TEXT NOT NULL DEFAULT 'recurring_monthly'` },
      { table: 'payment_orders', column: 'provider_preapproval_id', sql: `ALTER TABLE payment_orders ADD COLUMN provider_preapproval_id TEXT` },
      { table: 'payment_orders', column: 'next_payment_date', sql: `ALTER TABLE payment_orders ADD COLUMN next_payment_date TEXT` },
      { table: 'promo_codes', column: 'duration_months', sql: `ALTER TABLE promo_codes ADD COLUMN duration_months INTEGER` },
      { table: 'code_redemptions', column: 'duration_months', sql: `ALTER TABLE code_redemptions ADD COLUMN duration_months INTEGER` },
      { table: 'code_redemptions', column: 'consumed_order_id', sql: `ALTER TABLE code_redemptions ADD COLUMN consumed_order_id TEXT` },
      { table: 'feed_posts', column: 'post_type', sql: `ALTER TABLE feed_posts ADD COLUMN post_type TEXT NOT NULL DEFAULT 'plan'` },
      { table: 'feed_posts', column: 'topics_json', sql: `ALTER TABLE feed_posts ADD COLUMN topics_json TEXT NOT NULL DEFAULT '[]'` },
      { table: 'feed_posts', column: 'repost_of_id', sql: `ALTER TABLE feed_posts ADD COLUMN repost_of_id TEXT` },
      { table: 'progress_share_links', column: 'pin_hash', sql: `ALTER TABLE progress_share_links ADD COLUMN pin_hash TEXT` },
      { table: 'collab_messages', column: 'reply_to_id', sql: `ALTER TABLE collab_messages ADD COLUMN reply_to_id TEXT` },
      { table: 'collab_messages', column: 'reply_to_author', sql: `ALTER TABLE collab_messages ADD COLUMN reply_to_author TEXT` },
      { table: 'collab_messages', column: 'reply_to_snippet', sql: `ALTER TABLE collab_messages ADD COLUMN reply_to_snippet TEXT` },
      { table: 'collab_messages', column: 'is_pinned', sql: `ALTER TABLE collab_messages ADD COLUMN is_pinned INTEGER NOT NULL DEFAULT 0` },
      { table: 'collab_messages', column: 'reactions_json', sql: `ALTER TABLE collab_messages ADD COLUMN reactions_json TEXT NOT NULL DEFAULT '{}'` },
    ];

    const missingAlterStatements = columnMigrations
      .filter((m) => !(existingColsByTable.get(m.table)?.has(m.column.toLowerCase())))
      .map((m) => m.sql);

    if (missingAlterStatements.length > 0) {
      try {
        await client.batch(missingAlterStatements, 'write');
      } catch {
        // Fallback if another Worker isolate concurrently added one of the columns
        for (const stmt of missingAlterStatements) {
          try {
            await client.execute(stmt);
          } catch {
            // Column already exists
          }
        }
      }
    }

    // Create all post-column indexes in 1 single batch
    try {
      await client.batch(
        [
          `CREATE INDEX IF NOT EXISTS idx_payment_orders_preapproval ON payment_orders(provider_preapproval_id)`,
          `CREATE INDEX IF NOT EXISTS idx_feed_posts_author ON feed_posts(author_id, created_at DESC)`,
          `CREATE INDEX IF NOT EXISTS idx_feed_posts_repost ON feed_posts(repost_of_id)`,
          `CREATE INDEX IF NOT EXISTS idx_feed_posts_repost_author ON feed_posts(repost_of_id, author_id)`,
          `CREATE INDEX IF NOT EXISTS idx_lesson_plans_course ON lesson_plans(user_id, course_id)`,
          `CREATE INDEX IF NOT EXISTS idx_collab_rooms_owner_updated ON collab_rooms(owner_id, updated_at DESC)`,
          `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code)`,
        ],
        'write'
      );
    } catch {
      // Non-blocking if unique referral index encounters legacy duplicates
      try {
        await client.execute(
          `CREATE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code)`
        );
      } catch {
        // Ignore
      }
    }

    await ensureAdminBootstrap(client, env);
    initializedClients.add(client);
    if (tursoUrlKey) {
      initializedTursoUrls.add(tursoUrlKey);
    }
  })();

  initPromises.set(client, run);
  try {
    await run;
  } catch (err) {
    initPromises.delete(client);
    throw err;
  }
}

async function ensureAdminBootstrap(client: Client, env: ApiEnv): Promise<void> {
  const now = new Date().toISOString();
  const initialPassword = (env.ADMIN_INITIAL_PASSWORD || '').trim();

  const existing = await client.execute({
    sql: 'SELECT id, password_hash, system_role FROM users WHERE email = ?',
    args: [ADMIN_EMAIL],
  });

  if (existing.rows.length === 0) {
    const passwordHash = initialPassword ? hashPassword(initialPassword) : null;
    await client.execute({
      sql: `INSERT INTO users (
              id, email, password_hash, name, handle, role_title, institution, city, specialty, bio,
              avatar_initials, avatar_color, system_role, role_mode, subscription_tier,
              must_change_password, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', 'docente', 'pro', 1, ?, ?)`,
      args: [
        'user-admin-root',
        ADMIN_EMAIL,
        passwordHash,
        'Administrador PlanEFIcador',
        '@admin.planeficador',
        'Administrador · Educación Física',
        'PlanEFIcador',
        '',
        '',
        '',
        'AS',
        '#111214',
        now,
        now,
      ],
    });
    return;
  }

  const row = existing.rows[0];
  const hasHash = Boolean(row.password_hash);
  const currentSystemRole = String(row.system_role || 'user');

  if (currentSystemRole !== 'admin') {
    await client.execute({
      sql: `UPDATE users SET system_role = 'admin', subscription_tier = 'pro', updated_at = ? WHERE email = ?`,
      args: [now, ADMIN_EMAIL],
    });
  }

  if (!hasHash && initialPassword) {
    await client.execute({
      sql: `UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE email = ? AND password_hash IS NULL`,
      args: [hashPassword(initialPassword), now, ADMIN_EMAIL],
    });
  }
}

// deleteUserAndRelatedData is modularized in ./routes/accountPrivacyRoutes.ts

async function purgeTestAccounts(
  client: Client
): Promise<{ deletedCount: number; deletedEmails: string[] }> {
  const res = await client.execute({
    sql: `SELECT id, email, name, handle FROM users WHERE system_role != 'admin' AND LOWER(email) != ?`,
    args: [ADMIN_EMAIL],
  });
  const deletedEmails: string[] = [];
  for (const row of res.rows) {
    const email = String(row.email || '');
    const id = String(row.id || '');
    const name = String(row.name || '');
    const handle = String(row.handle || '');
    if (id && (isTestAccountEmail(email) || isTestAccountProfile({ email, name, handle }))) {
      await deleteUserAndRelatedData(client, id);
      deletedEmails.push(email);
    }
  }
  return { deletedCount: deletedEmails.length, deletedEmails };
}

function getConfiguredMercadoPagoToken(env: ApiEnv): string | null {
  const raw = (env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
  if (!raw || raw.startsWith('MY_')) return null;
  return raw;
}

function getConfiguredBankInstructions(env: ApiEnv): string | null {
  const raw = (env.PAYMENT_BANK_INFO || '').trim();
  if (!raw || raw.startsWith('MY_')) return null;
  return raw.slice(0, 600);
}

function resolvePublicOrigin(request: Request, env: ApiEnv): string {
  const envUrl = (env.APP_URL || '').trim();
  if (envUrl && !envUrl.startsWith('MY_') && /^https?:\/\//i.test(envUrl)) {
    try {
      return new URL(envUrl).origin;
    } catch {
      // fall through to request origin
    }
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

function mapPaymentOrderRow(row: Record<string, unknown>): PaymentOrderSummary {
  const rawStatus = String(row.status || 'pending');
  const status: PaymentOrderStatus =
    rawStatus === 'paid' ||
    rawStatus === 'awaiting_review' ||
    rawStatus === 'rejected' ||
    rawStatus === 'cancelled' ||
    rawStatus === 'refunded'
      ? rawStatus
      : 'pending';
  const provider: PaymentProvider =
    row.provider === 'bank_transfer' ? 'bank_transfer' : 'mercadopago';
  const rawBillingMode = String(row.billing_mode || '');
  const billingMonths = Number(row.billing_months || 1);
  const billingMode: PaymentBillingMode =
    rawBillingMode === 'recurring_3m' ||
    rawBillingMode === 'manual_3m' ||
    rawBillingMode === 'recurring_annual' ||
    rawBillingMode === 'manual_annual' ||
    rawBillingMode === 'manual_monthly' ||
    rawBillingMode === 'recurring_monthly'
      ? rawBillingMode
      : provider === 'bank_transfer'
      ? billingMonths === 3
        ? 'manual_3m'
        : billingMonths >= 12
        ? 'manual_annual'
        : 'manual_monthly'
      : billingMonths === 3
      ? 'recurring_3m'
      : billingMonths >= 12
      ? 'recurring_annual'
      : 'recurring_monthly';

  return {
    id: String(row.id),
    userId: String(row.user_id),
    userEmail: row.user_email ? String(row.user_email) : row.payer_email ? String(row.payer_email) : undefined,
    userName: row.user_name ? String(row.user_name) : undefined,
    targetTier: normalizePaidTier(row.target_tier),
    billingMonths,
    billingMode,
    baseAmountCLP: Number(row.base_amount_clp || 0),
    discountCode: row.discount_code ? String(row.discount_code) : null,
    discountPercent: Number(row.discount_percent || 0),
    finalAmountCLP: Number(row.final_amount_clp || 0),
    provider,
    status,
    externalReference: String(row.external_reference),
    providerPaymentId: row.provider_payment_id ? String(row.provider_payment_id) : null,
    providerPreapprovalId: row.provider_preapproval_id ? String(row.provider_preapproval_id) : null,
    nextPaymentDate: row.next_payment_date ? String(row.next_payment_date) : null,
    checkoutUrl: row.checkout_url ? String(row.checkout_url) : null,
    referenceNote: String(row.reference_note || ''),
    createdAt: String(row.created_at),
    paidAt: row.paid_at ? String(row.paid_at) : null,
  };
}

function normalizePaidTier(raw: unknown): PaidSubscriptionTier {
  if (raw === 'pro') return 'pro';
  if (raw === 'coach') return 'coach';
  return 'plus';
}

async function getBestUserDiscountForTier(
  client: Client,
  userId: string,
  targetTier: PaidSubscriptionTier
): Promise<{ redemptionId: string; code: string; discountPercent: number } | null> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const res = await client.execute({
    sql: `SELECT r.id AS redemption_id, c.code, r.discount_percent
          FROM code_redemptions r
          JOIN promo_codes c ON c.id = r.code_id
          WHERE r.user_id = ? AND r.kind = 'discount' AND r.target_tier = ?
            AND r.discount_percent IS NOT NULL AND r.discount_percent > 0
            AND r.consumed_order_id IS NULL
            AND c.is_active = 1
            AND (c.expires_at IS NULL OR c.expires_at >= ?)
          ORDER BY r.discount_percent DESC
          LIMIT 1`,
    args: [userId, targetTier, todayIso],
  });
  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return {
    redemptionId: String(row.redemption_id),
    code: String(row.code),
    discountPercent: Number(row.discount_percent || 0),
  };
}

async function markDiscountRedemptionConsumed(
  client: Client,
  userId: string,
  discountCode: string | null | undefined,
  orderId: string
): Promise<void> {
  const cleanCode = (discountCode || '').trim();
  if (!cleanCode) return;
  try {
    await client.execute({
      sql: `UPDATE code_redemptions
            SET consumed_order_id = ?
            WHERE user_id = ? AND kind = 'discount' AND consumed_order_id IS NULL
              AND code_id IN (SELECT id FROM promo_codes WHERE code = ?)`,
      args: [orderId, userId, cleanCode],
    });
  } catch {
    // Non-blocking
  }
}

async function recordPaymentLedgerEntry(
  client: Client,
  params: {
    orderId: string;
    userId: string;
    provider: string;
    providerEventId?: string | null;
    targetTier: string;
    amountCLP: number;
    status: string;
  }
): Promise<void> {
  try {
    const ledgerId = params.providerEventId
      ? `led_${params.provider}_${params.providerEventId}_${params.status}`
      : `led_${crypto.randomUUID()}`;
    await client.execute({
      sql: `INSERT OR IGNORE INTO payment_ledger (
              id, order_id, user_id, provider, provider_event_id, target_tier, amount_clp, status, recorded_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        ledgerId,
        params.orderId,
        params.userId,
        params.provider,
        params.providerEventId ?? null,
        params.targetTier,
        Math.round(params.amountCLP),
        params.status,
        new Date().toISOString(),
      ],
    });
  } catch {
    // Non-blocking accounting log
  }
}

function getConfiguredGoogleClientId(env: ApiEnv): string | null {
  const raw = (env.GOOGLE_CLIENT_ID || '').trim();
  if (!raw || raw.startsWith('MY_')) return null;
  return raw;
}

async function verifyGoogleIdToken(
  idToken: string,
  expectedClientId: string
): Promise<{
  email: string;
  name: string;
  picture: string | null;
  sub: string;
} | null> {
  const cleanToken = idToken.trim();
  if (!cleanToken || cleanToken.length < 40) return null;
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(cleanToken)}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      aud?: string;
      iss?: string;
      exp?: string;
      sub?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
      picture?: string;
    };
    const aud = String(payload.aud || '').trim();
    const iss = String(payload.iss || '').trim();
    const expSec = Number(payload.exp || 0);
    const verified =
      payload.email_verified === true || String(payload.email_verified || '').toLowerCase() === 'true';
    if (aud !== expectedClientId) return null;
    if (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') return null;
    if (!Number.isFinite(expSec) || expSec * 1000 <= Date.now()) return null;
    if (!verified || !payload.email || !payload.sub) return null;
    const email = normalizeEmail(payload.email);
    if (!isValidEmailFormat(email)) return null;
    return {
      email,
      name: String(payload.name || email.split('@')[0] || 'Docente').trim().slice(0, 80),
      picture: payload.picture ? String(payload.picture).slice(0, 400) : null,
      sub: String(payload.sub),
    };
  } catch {
    return null;
  }
}

function verifyMercadoPagoWebhookSignature(
  request: Request,
  dataId: string,
  webhookSecret: string
): boolean {
  const sigHeader = request.headers.get('x-signature');
  const requestId = request.headers.get('x-request-id') || '';
  const parsed = parseMercadoPagoSignatureHeader(sigHeader);
  if (!parsed || !dataId) return false;
  // Anti-replay window: reject webhook timestamps older/newer than 10 minutes
  const tsNum = Number(parsed.ts);
  if (Number.isFinite(tsNum) && tsNum > 0) {
    const tsMs = tsNum > 1e12 ? tsNum : tsNum * 1000;
    if (Math.abs(Date.now() - tsMs) > 10 * 60 * 1000) {
      return false;
    }
  }
  const manifest = buildMercadoPagoSignatureManifest({
    dataId,
    requestId,
    ts: parsed.ts,
  });
  const expectedHex = crypto.createHmac('sha256', webhookSecret).update(manifest).digest('hex');
  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const providedBuf = Buffer.from(parsed.v1, 'hex');
    if (expectedBuf.length !== providedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  } catch {
    return false;
  }
}

interface MercadoPagoPaymentRecord {
  id?: string | number;
  status?: string;
  external_reference?: string;
  currency_id?: string;
  transaction_amount?: number;
}

interface MercadoPagoPreapprovalRecord {
  id?: string;
  status?: string;
  external_reference?: string;
  next_payment_date?: string;
  init_point?: string;
  auto_recurring?: {
    frequency?: number;
    frequency_type?: string;
    transaction_amount?: number;
    currency_id?: string;
  };
}

interface MercadoPagoAuthorizedPaymentRecord {
  id?: string | number;
  preapproval_id?: string;
  external_reference?: string;
  status?: string;
  payment?: {
    id?: string | number;
    status?: string;
  };
}

async function fetchMercadoPagoPaymentById(
  accessToken: string,
  paymentId: string
): Promise<MercadoPagoPaymentRecord | null> {
  const cleanId = paymentId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return null;
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(cleanId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) return null;
  return (await res.json()) as MercadoPagoPaymentRecord;
}

async function searchMercadoPagoPaymentByReference(
  accessToken: string,
  externalReference: string
): Promise<MercadoPagoPaymentRecord | null> {
  const url = `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(
    externalReference
  )}&sort=date_created&criteria=desc&limit=5`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { results?: MercadoPagoPaymentRecord[] };
  const list = Array.isArray(data.results) ? data.results : [];
  return list.find((p) => p.status === 'approved') ?? list[0] ?? null;
}

async function fetchMercadoPagoPreapprovalById(
  accessToken: string,
  preapprovalId: string
): Promise<MercadoPagoPreapprovalRecord | null> {
  const cleanId = preapprovalId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return null;
  const res = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(cleanId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) return null;
  return (await res.json()) as MercadoPagoPreapprovalRecord;
}

async function searchMercadoPagoPreapprovalByReference(
  accessToken: string,
  externalReference: string
): Promise<MercadoPagoPreapprovalRecord | null> {
  const url = `https://api.mercadopago.com/preapproval/search?external_reference=${encodeURIComponent(
    externalReference
  )}&limit=5`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { results?: MercadoPagoPreapprovalRecord[] };
  const list = Array.isArray(data.results) ? data.results : [];
  return list.find((p) => p.status === 'authorized') ?? list[0] ?? null;
}

async function fetchMercadoPagoAuthorizedPaymentById(
  accessToken: string,
  authorizedPaymentId: string
): Promise<MercadoPagoAuthorizedPaymentRecord | null> {
  const cleanId = authorizedPaymentId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return null;
  const res = await fetch(
    `https://api.mercadopago.com/authorized_payments/${encodeURIComponent(cleanId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    }
  );
  if (!res.ok) return null;
  return (await res.json()) as MercadoPagoAuthorizedPaymentRecord;
}

async function cancelMercadoPagoPreapproval(
  accessToken: string,
  preapprovalId: string
): Promise<boolean> {
  const cleanId = preapprovalId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!cleanId) return false;
  const res = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(cleanId)}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ status: 'cancelled' }),
  });
  return res.ok;
}

async function reconcileOrderWithMercadoPagoPreapproval(
  client: Client,
  orderRow: Record<string, unknown>,
  preapproval: MercadoPagoPreapprovalRecord,
  accessToken?: string | null,
  env?: ApiEnv
): Promise<PaymentOrderSummary> {
  const orderId = String(orderRow.id);
  const expectedRef = String(orderRow.external_reference);
  if (!preapproval.external_reference || preapproval.external_reference !== expectedRef) {
    return mapPaymentOrderRow(orderRow);
  }

  const mapped = mapMercadoPagoPreapprovalStatus(preapproval.status);
  let nextOrderStatus = mapped.orderStatus;
  let nextSubStatus = mapped.subscriptionStatus;
  let nextAutoRenew = mapped.autoRenew;

  const expectedAmount = Number(orderRow.final_amount_clp || 0);
  const recurringAmount = Number(preapproval.auto_recurring?.transaction_amount || 0);
  const currency = String(preapproval.auto_recurring?.currency_id || '').toUpperCase();

  if (nextOrderStatus === 'paid' && (currency !== 'CLP' || recurringAmount < expectedAmount)) {
    nextOrderStatus = 'pending';
    nextSubStatus = 'pending';
    nextAutoRenew = false;
  }

  const now = new Date().toISOString();
  const billingMonths = Math.max(1, Number(orderRow.billing_months || 1));
  const preapprovalId = preapproval.id
    ? String(preapproval.id)
    : orderRow.provider_preapproval_id
    ? String(orderRow.provider_preapproval_id)
    : null;
  const parsedMpNextDate =
    preapproval.next_payment_date && Number.isFinite(Date.parse(preapproval.next_payment_date))
      ? new Date(Date.parse(preapproval.next_payment_date)).toISOString()
      : null;
  const nextPaymentDate =
    parsedMpNextDate ||
    (nextOrderStatus === 'paid'
      ? String(orderRow.next_payment_date || computeNextMonthlyRenewalISO(now, billingMonths))
      : orderRow.next_payment_date
      ? String(orderRow.next_payment_date)
      : null);
  const wasAlreadyPaid = String(orderRow.status || '') === 'paid';
  const paidAt = nextOrderStatus === 'paid' ? String(orderRow.paid_at || now) : null;

  await client.execute({
    sql: `UPDATE payment_orders
          SET status = ?,
              provider_preapproval_id = COALESCE(?, provider_preapproval_id),
              next_payment_date = COALESCE(?, next_payment_date),
              paid_at = COALESCE(?, paid_at),
              updated_at = ?
          WHERE id = ?`,
    args: [nextOrderStatus, preapprovalId, nextPaymentDate, paidAt, now, orderId],
  });

  const userId = String(orderRow.user_id);
  const targetTier: PaidSubscriptionTier = normalizePaidTier(orderRow.target_tier);
  const userRes = await client.execute({
    sql: `SELECT email, name, subscription_tier, role_mode, system_role, subscription_preapproval_id, subscription_renews_at
          FROM users WHERE id = ? LIMIT 1`,
    args: [userId],
  });

  if (userRes.rows.length > 0) {
    const uRow = userRes.rows[0];
    const currentTier = String(uRow.subscription_tier || 'free') as SubscriptionTier;
    const currentRole = String(uRow.role_mode || 'docente') as UserRoleMode;
    const isAdminUser = String(uRow.system_role || 'user') === 'admin';
    const existingPreapprovalId = uRow.subscription_preapproval_id
      ? String(uRow.subscription_preapproval_id)
      : null;

    if (nextOrderStatus === 'paid') {
      const shouldApplyTier = canTierUpgradeTo(currentTier, targetTier) || currentTier === targetTier;
      if (shouldApplyTier) {
        const nextRole = resolveEffectiveRoleMode(currentRole, targetTier);
        await client.execute({
          sql: `UPDATE users
                SET subscription_tier = ?,
                    role_mode = ?,
                    subscription_status = 'active',
                    subscription_provider = 'mercadopago',
                    subscription_preapproval_id = COALESCE(?, subscription_preapproval_id),
                    subscription_renews_at = ?,
                    subscription_auto_renew = 1,
                    updated_at = ?
                WHERE id = ?`,
          args: [targetTier, nextRole, preapprovalId, nextPaymentDate, now, userId],
        });
        invalidateSessionCache({ userId });

        await markDiscountRedemptionConsumed(
          client,
          userId,
          orderRow.discount_code ? String(orderRow.discount_code) : null,
          orderId
        );
        await recordPaymentLedgerEntry(client, {
          orderId,
          userId,
          provider: 'mercadopago',
          providerEventId: preapprovalId ? `${preapprovalId}_${nextPaymentDate?.slice(0, 10) || 'init'}` : null,
          targetTier,
          amountCLP: recurringAmount || expectedAmount,
          status: 'paid',
        });

        if (!wasAlreadyPaid && env) {
          await recordAnalyticsEvent(client, {
            userId,
            eventName: 'subscription_activated',
            meta: { targetTier, billingMonths, provider: 'mercadopago' },
          });
          await sendPaymentReceiptEmailAsync(env, {
            to: String(uRow.email),
            name: String(uRow.name || 'Docente'),
            tier: targetTier,
            amountCLP: recurringAmount || expectedAmount,
            billingLabel: billingMonths === 3 ? 'Pack 3 meses Mercado Pago' : 'Suscripción mensual Mercado Pago',
          }).catch(() => {});
        }

        // If user upgraded from a prior active Mercado Pago preapproval, cancel the older one to prevent double billing
        if (
          accessToken &&
          existingPreapprovalId &&
          preapprovalId &&
          existingPreapprovalId !== preapprovalId
        ) {
          await cancelMercadoPagoPreapproval(accessToken, existingPreapprovalId).catch(() => false);
        }
      }
    } else if (
      (nextSubStatus === 'cancelled' || nextSubStatus === 'paused') &&
      preapprovalId &&
      existingPreapprovalId === preapprovalId
    ) {
      const renewsAt = uRow.subscription_renews_at ? String(uRow.subscription_renews_at) : null;
      const shouldDowngradeNow =
        !isAdminUser && (!renewsAt || isSubscriptionExpired(renewsAt, now));
      const nextTier: SubscriptionTier = shouldDowngradeNow ? 'free' : currentTier;
      const nextRole = resolveEffectiveRoleMode(currentRole, nextTier);

      await client.execute({
        sql: `UPDATE users
              SET subscription_tier = ?,
                  role_mode = ?,
                  subscription_status = ?,
                  subscription_auto_renew = ?,
                  updated_at = ?
              WHERE id = ?`,
        args: [nextTier, nextRole, nextSubStatus, nextAutoRenew ? 1 : 0, now, userId],
      });
      invalidateSessionCache({ userId });
    }
  }

  const refreshed = await client.execute({
    sql: 'SELECT * FROM payment_orders WHERE id = ? LIMIT 1',
    args: [orderId],
  });
  return mapPaymentOrderRow(
    (refreshed.rows[0] as unknown as Record<string, unknown>) || orderRow
  );
}

async function reconcileOrderWithMercadoPago(
  client: Client,
  orderRow: Record<string, unknown>,
  mpPayment: MercadoPagoPaymentRecord,
  env?: ApiEnv
): Promise<PaymentOrderSummary> {
  const orderId = String(orderRow.id);
  const expectedRef = String(orderRow.external_reference);
  if (!mpPayment.external_reference || mpPayment.external_reference !== expectedRef) {
    return mapPaymentOrderRow(orderRow);
  }

  let nextStatus = mapMercadoPagoStatus(mpPayment.status);
  const expectedAmount = Number(orderRow.final_amount_clp || 0);
  const paidAmount = Number(mpPayment.transaction_amount || 0);
  const currency = String(mpPayment.currency_id || '').toUpperCase();

  if (nextStatus === 'paid' && (currency !== 'CLP' || paidAmount < expectedAmount)) {
    nextStatus = 'pending';
  }

  const now = new Date().toISOString();
  const billingMonths = Math.max(1, Number(orderRow.billing_months || 1));
  const wasAlreadyPaid = String(orderRow.status || '') === 'paid';
  const providerPaymentId = mpPayment.id ? String(mpPayment.id) : null;
  const paidAt = nextStatus === 'paid' ? String(orderRow.paid_at || now) : null;
  const nextPaymentDate =
    nextStatus === 'paid'
      ? String(orderRow.next_payment_date || computeNextMonthlyRenewalISO(now, billingMonths))
      : null;

  await client.execute({
    sql: `UPDATE payment_orders
          SET status = ?, provider_payment_id = COALESCE(?, provider_payment_id),
              next_payment_date = COALESCE(?, next_payment_date),
              paid_at = COALESCE(?, paid_at), updated_at = ?
          WHERE id = ?`,
    args: [nextStatus, providerPaymentId, nextPaymentDate, paidAt, now, orderId],
  });

  const userId = String(orderRow.user_id);
  const targetTier: PaidSubscriptionTier = normalizePaidTier(orderRow.target_tier);
  const userRes = await client.execute({
    sql: 'SELECT email, name, system_role, subscription_tier, role_mode, subscription_renews_at FROM users WHERE id = ? LIMIT 1',
    args: [userId],
  });

  if (userRes.rows.length > 0) {
    const uRow = userRes.rows[0];
    const isAdminUser = String(uRow.system_role || 'user') === 'admin';
    const currentTier = String(uRow.subscription_tier || 'free') as SubscriptionTier;
    const currentRole = String(uRow.role_mode || 'docente') as UserRoleMode;

    if (nextStatus === 'paid') {
      if (canTierUpgradeTo(currentTier, targetTier) || currentTier === targetTier) {
        const nextRole = resolveEffectiveRoleMode(currentRole, targetTier);
        const currentRenewsAt = uRow.subscription_renews_at ? String(uRow.subscription_renews_at) : null;
        const baseFrom =
          currentTier === targetTier && currentRenewsAt && !isSubscriptionExpired(currentRenewsAt, now)
            ? currentRenewsAt
            : now;
        const computedRenewal = computeNextMonthlyRenewalISO(baseFrom, billingMonths);
        await client.execute({
          sql: `UPDATE users
                SET subscription_tier = ?,
                    role_mode = ?,
                    subscription_status = 'active',
                    subscription_provider = 'mercadopago',
                    subscription_renews_at = ?,
                    updated_at = ?
                WHERE id = ?`,
          args: [targetTier, nextRole, computedRenewal, now, userId],
        });
        invalidateSessionCache({ userId });
        await markDiscountRedemptionConsumed(
          client,
          userId,
          orderRow.discount_code ? String(orderRow.discount_code) : null,
          orderId
        );
        await recordPaymentLedgerEntry(client, {
          orderId,
          userId,
          provider: 'mercadopago',
          providerEventId: providerPaymentId,
          targetTier,
          amountCLP: paidAmount || expectedAmount,
          status: 'paid',
        });
        if (!wasAlreadyPaid && env) {
          await sendPaymentReceiptEmailAsync(env, {
            to: String(uRow.email),
            name: String(uRow.name || 'Docente'),
            tier: targetTier,
            amountCLP: paidAmount || expectedAmount,
            billingLabel: billingMonths === 3 ? 'Pack 3 meses Mercado Pago' : 'Pago Mercado Pago',
          }).catch(() => {});
        }
      }
    } else if (nextStatus === 'refunded' && !isAdminUser) {
      // Revoke paid access immediately upon refund or chargeback
      const nextRole = resolveEffectiveRoleMode(currentRole, 'free');
      await client.execute({
        sql: `UPDATE users
              SET subscription_tier = 'free',
                  role_mode = ?,
                  subscription_status = 'cancelled',
                  subscription_auto_renew = 0,
                  subscription_renews_at = NULL,
                  updated_at = ?
              WHERE id = ?`,
        args: [nextRole, now, userId],
      });
      invalidateSessionCache({ userId });
      await recordPaymentLedgerEntry(client, {
        orderId,
        userId,
        provider: 'mercadopago',
        providerEventId: providerPaymentId,
        targetTier,
        amountCLP: -(paidAmount || expectedAmount),
        status: 'refunded',
      });
    }
  }

  const refreshed = await client.execute({
    sql: 'SELECT * FROM payment_orders WHERE id = ? LIMIT 1',
    args: [orderId],
  });
  return mapPaymentOrderRow(
    (refreshed.rows[0] as unknown as Record<string, unknown>) || orderRow
  );
}

async function syncExpiredSubscriptionIfNeeded(
  client: Client,
  row: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const isAdmin = String(row.system_role || 'user') === 'admin';
  const tier = String(row.subscription_tier || 'free') as SubscriptionTier;
  const autoRenew = Number(row.subscription_auto_renew || 0) === 1;
  const renewsAt = row.subscription_renews_at ? String(row.subscription_renews_at) : null;
  const nowIso = new Date().toISOString();

  if (isAdmin || tier === 'free' || autoRenew || !renewsAt) {
    return row;
  }

  if (!isSubscriptionExpired(renewsAt, nowIso)) {
    return row;
  }

  const userId = String(row.id);
  const currentRole = String(row.role_mode || 'docente') as UserRoleMode;
  const nextRole = resolveEffectiveRoleMode(currentRole, 'free');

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

  return {
    ...row,
    subscription_tier: 'free',
    role_mode: nextRole,
    subscription_status: 'expired',
    subscription_auto_renew: 0,
  };
}

async function createSessionForUser(client: Client, userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  await client.execute({
    sql: `INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
    args: [tokenHash, userId, now.toISOString(), expiresAt.toISOString()],
  });

  return rawToken;
}

const SESSION_CACHE_TTL_MS = 5_000;
const SESSION_CACHE_MAX_ENTRIES = 500;
const sessionAuthCache = new Map<
  string,
  { user: AuthUser; sessionExpiresAtMs: number; cachedUntilMs: number }
>();

function invalidateSessionCache(target: { tokenHash?: string; userId?: string }) {
  if (target.tokenHash) {
    sessionAuthCache.delete(target.tokenHash);
  }
  if (target.userId) {
    for (const [hash, entry] of sessionAuthCache.entries()) {
      if (entry.user.id === target.userId) {
        sessionAuthCache.delete(hash);
      }
    }
  }
}

async function authenticateRequest(
  request: Request,
  client: Client
): Promise<{ user: AuthUser; tokenHash: string } | { errorResponse: Response }> {
  const rawToken = extractSessionTokenFromRequest(request);
  if (!rawToken || rawToken.length < 32) {
    return { errorResponse: jsonResponse({ error: 'Debes iniciar sesión para acceder a este recurso.' }, 401) };
  }

  const tokenHash = hashSessionToken(rawToken);
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const cached = sessionAuthCache.get(tokenHash);
  if (
    cached &&
    nowMs < cached.cachedUntilMs &&
    nowMs < cached.sessionExpiresAtMs &&
    (!cached.user.subscriptionRenewsAt || !isSubscriptionExpired(cached.user.subscriptionRenewsAt, nowIso))
  ) {
    return { user: cached.user, tokenHash };
  }

  const result = await client.execute({
    sql: `SELECT u.*, s.expires_at AS session_expires_at
          FROM sessions s
          INNER JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.expires_at > ?
          LIMIT 1`,
    args: [tokenHash, nowIso],
  });

  if (result.rows.length === 0) {
    sessionAuthCache.delete(tokenHash);
    return {
      errorResponse: jsonResponse(
        { error: 'Tu sesión expiró o no es válida. Vuelve a iniciar sesión.' },
        401
      ),
    };
  }

  const rawRow = result.rows[0] as unknown as Record<string, unknown>;
  const sessionExpiresAtMs = new Date(String(rawRow.session_expires_at || '')).getTime() || nowMs + 60_000;
  const syncedRow = await syncExpiredSubscriptionIfNeeded(client, rawRow);
  const mappedUser = mapUserRow(syncedRow);

  if (sessionAuthCache.size >= SESSION_CACHE_MAX_ENTRIES) {
    const oldestKey = sessionAuthCache.keys().next().value;
    if (oldestKey) sessionAuthCache.delete(oldestKey);
  }
  sessionAuthCache.set(tokenHash, {
    user: mappedUser,
    sessionExpiresAtMs,
    cachedUntilMs: nowMs + SESSION_CACHE_TTL_MS,
  });

  return {
    user: mappedUser,
    tokenHash,
  };
}

function checkPasswordUpdated(user: AuthUser): Response | null {
  if (user.mustChangePassword) {
    return jsonResponse(
      {
        error: 'Debes cambiar tu contraseña antes de continuar.',
        code: 'PASSWORD_CHANGE_REQUIRED',
      },
      403
    );
  }
  return null;
}

async function ensureUniqueHandle(client: Client, desiredHandle: string, excludeUserId?: string): Promise<string> {
  const baseSlug = normalizePublicHandle(desiredHandle) || 'usuario';
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = attempt === 0 ? `@${baseSlug}` : `@${baseSlug.slice(0, 26)}${attempt + 1}`;
    const existing = await client.execute({
      sql: excludeUserId
        ? 'SELECT id FROM users WHERE LOWER(handle) = LOWER(?) AND id != ? LIMIT 1'
        : 'SELECT id FROM users WHERE LOWER(handle) = LOWER(?) LIMIT 1',
      args: excludeUserId ? [candidate, excludeUserId] : [candidate],
    });
    if (existing.rows.length === 0) {
      return candidate;
    }
  }
  return `@${baseSlug.slice(0, 22)}${crypto.randomBytes(2).toString('hex')}`;
}

function sanitizePlanPayload(raw: Partial<LessonPlan>, fallbackId?: string): LessonPlan {
  const today = new Date().toISOString().slice(0, 10);
  const id = (raw.id || fallbackId || `plan-${crypto.randomUUID()}`).toString().slice(0, 120);
  const duration = Number(raw.durationMinutes);
  const parseOptionalInt = (val: unknown, min: number, max: number): number | null => {
    if (val === null || val === undefined || val === '') return null;
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    const r = Math.round(n);
    return r >= min && r <= max ? r : null;
  };
  return {
    id,
    title: String(raw.title ?? '').slice(0, 200),
    context: raw.context === 'academia' ? 'academia' : 'escolar',
    templateId: String(raw.templateId ?? 'tpl-escolar-mineduc').slice(0, 80),
    courseId: String(raw.courseId ?? '').slice(0, 80),
    studentCount: parseOptionalInt(raw.studentCount, 1, 150),
    level: (raw.level ?? '5° Básico') as LessonPlan['level'],
    subject: (raw.subject ?? 'Educación Física y Salud') as LessonPlan['subject'],
    unidad: String(raw.unidad ?? '').slice(0, 200),
    oaCodes: Array.isArray(raw.oaCodes) ? raw.oaCodes.map((c) => String(c).slice(0, 40)).slice(0, 20) : [],
    oaText: String(raw.oaText ?? '').slice(0, 4000),
    date: String(raw.date ?? '').slice(0, 30),
    durationMinutes: Number.isFinite(duration) && duration > 0 && duration <= 600 ? Math.round(duration) : 90,
    inicioMinutes: parseOptionalInt(raw.inicioMinutes, 1, 240),
    desarrolloMinutes: parseOptionalInt(raw.desarrolloMinutes, 1, 360),
    cierreMinutes: parseOptionalInt(raw.cierreMinutes, 1, 240),
    objetivoClase: String(raw.objetivoClase ?? '').slice(0, 2000),
    aptitudesHabilidades: String(raw.aptitudesHabilidades ?? '').slice(0, 2000),
    actitudes: String(raw.actitudes ?? '').slice(0, 2000),
    inicio: String(raw.inicio ?? '').slice(0, 6000),
    desarrollo: String(raw.desarrollo ?? '').slice(0, 12000),
    cierre: String(raw.cierre ?? '').slice(0, 4000),
    evaluacion: String(raw.evaluacion ?? '').slice(0, 4000),
    instrumentoEvaluacion: String(raw.instrumentoEvaluacion ?? 'Lista de cotejo formativa').slice(0, 120),
    recursos: String(raw.recursos ?? '').slice(0, 2000),
    adaptacionesDUA: String(raw.adaptacionesDUA ?? '').slice(0, 3000),
    customFields: Array.isArray(raw.customFields)
      ? raw.customFields.slice(0, 20).map((f, idx) => ({
          id: String(f?.id ?? `cf-${idx}`).slice(0, 80),
          label: String(f?.label ?? '').slice(0, 120),
          value: String(f?.value ?? '').slice(0, 4000),
        }))
      : [],
    status: raw.status === 'revisada' || raw.status === 'lista' ? raw.status : 'borrador',
    isPublic: Boolean(raw.isPublic),
    createdAt: String(raw.createdAt ?? today).slice(0, 40),
    updatedAt: new Date().toISOString(),
  };
}

function parsePlanRow(row: Record<string, unknown>): LessonPlan | null {
  try {
    const parsed = JSON.parse(String(row.payload_json || '{}')) as LessonPlan;
    return {
      ...parsed,
      id: String(row.id),
      isPublic: Number(row.is_public) === 1,
      updatedAt: String(row.updated_at || parsed.updatedAt || ''),
      createdAt: String(row.created_at || parsed.createdAt || ''),
    };
  } catch {
    return null;
  }
}

function safeParseLessonPlanJson(raw: unknown): LessonPlan | null {
  const str = String(raw ?? '').trim();
  if (!str) return null;
  try {
    const parsed = JSON.parse(str) as LessonPlan;
    if (!parsed || typeof parsed !== 'object' || !parsed.title) return null;
    return parsed;
  } catch {
    return null;
  }
}

function safeParseStringArrayJson(raw: unknown): string[] {
  const str = String(raw ?? '').trim();
  if (!str) return [];
  try {
    const parsed = JSON.parse(str);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => String(v ?? '').trim()).filter(Boolean);
  } catch {
    return [];
  }
}

async function loadFeedPostsHydrated(
  client: Client,
  viewerUserId: string | null,
  options?: { authorId?: string; limit?: number }
): Promise<FeedPost[]> {
  const safeLimit = Math.max(1, Math.min(100, Number(options?.limit ?? 60)));
  const viewerId = viewerUserId ?? '__anonymous_viewer__';
  const whereClause = options?.authorId ? 'WHERE fp.author_id = ?' : '';
  const args: unknown[] = options?.authorId
    ? [viewerId, viewerId, viewerId, options.authorId, safeLimit]
    : [viewerId, viewerId, viewerId, safeLimit];

  const postsRes = await client.execute({
    sql: `SELECT fp.id, fp.author_id, fp.commentary, fp.plan_snapshot_json,
                 fp.post_type, fp.topics_json, fp.repost_of_id, fp.created_at,
                 u.name AS author_name, u.handle AS author_handle, u.role_mode AS author_role_mode,
                 u.role_title AS author_role_title, u.institution AS author_institution,
                 u.avatar_initials AS author_initials, u.avatar_color AS author_color,
                 u.avatar_url AS author_avatar_url,
                 COALESCE(uf_cnt.cnt, 0) AS author_followers_count,
                 CASE WHEN uf_me.follower_id IS NOT NULL THEN 1 ELSE 0 END AS author_is_following,
                 COALESCE(fl_cnt.cnt, 0) AS likes_count,
                 CASE WHEN fl_me.user_id IS NOT NULL THEN 1 ELSE 0 END AS liked_by_me,
                 COALESCE(rp_cnt.cnt, 0) AS reposts_count,
                 CASE WHEN rp_me.repost_of_id IS NOT NULL THEN 1 ELSE 0 END AS reposted_by_me
          FROM feed_posts fp
          INNER JOIN users u ON u.id = fp.author_id
          LEFT JOIN (
            SELECT following_id, COUNT(*) AS cnt
            FROM user_follows
            GROUP BY following_id
          ) uf_cnt ON uf_cnt.following_id = fp.author_id
          LEFT JOIN user_follows uf_me
            ON uf_me.follower_id = ? AND uf_me.following_id = fp.author_id
          LEFT JOIN (
            SELECT post_id, COUNT(*) AS cnt
            FROM feed_likes
            GROUP BY post_id
          ) fl_cnt ON fl_cnt.post_id = fp.id
          LEFT JOIN feed_likes fl_me
            ON fl_me.post_id = fp.id AND fl_me.user_id = ?
          LEFT JOIN (
            SELECT repost_of_id, COUNT(*) AS cnt
            FROM feed_posts
            WHERE repost_of_id IS NOT NULL
            GROUP BY repost_of_id
          ) rp_cnt ON rp_cnt.repost_of_id = fp.id
          LEFT JOIN (
            SELECT DISTINCT repost_of_id
            FROM feed_posts
            WHERE repost_of_id IS NOT NULL
              AND author_id = ?
              AND TRIM(COALESCE(commentary, '')) = ''
          ) rp_me ON rp_me.repost_of_id = fp.id
          ${whereClause}
          ORDER BY fp.created_at DESC
          LIMIT ?`,
    args: args as Parameters<Client['execute']>[0] extends { args?: infer A } ? A : never,
  });

  const postIds = postsRes.rows.map((p) => String(p.id)).filter(Boolean);
  const repostTargetIds = Array.from(
    new Set(
      postsRes.rows
        .map((p) => (p.repost_of_id ? String(p.repost_of_id) : ''))
        .filter(Boolean)
    )
  );

  const commentsByPost = new Map<string, FeedComment[]>();
  const originByPostId = new Map<string, FeedRepostOrigin>();

  const [commentsRes, originsRes] = await Promise.all([
    postIds.length > 0
      ? client.execute({
          sql: `SELECT fc.id, fc.post_id, fc.author_id, fc.text, fc.created_at,
                       u.name AS author_name, u.handle AS author_handle,
                       u.avatar_initials AS author_initials, u.avatar_color AS author_color,
                       u.avatar_url AS author_avatar_url
                FROM feed_comments fc
                INNER JOIN users u ON u.id = fc.author_id
                WHERE fc.post_id IN (${postIds.map(() => '?').join(', ')})
                ORDER BY fc.created_at ASC`,
          args: postIds,
        })
      : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
    repostTargetIds.length > 0
      ? client.execute({
          sql: `SELECT fp.id, fp.author_id, fp.commentary, fp.plan_snapshot_json, fp.topics_json, fp.created_at,
                       u.name AS author_name, u.handle AS author_handle, u.role_mode AS author_role_mode,
                       u.role_title AS author_role_title, u.institution AS author_institution,
                       u.avatar_initials AS author_initials, u.avatar_color AS author_color,
                       u.avatar_url AS author_avatar_url
                FROM feed_posts fp
                INNER JOIN users u ON u.id = fp.author_id
                WHERE fp.id IN (${repostTargetIds.map(() => '?').join(', ')})`,
          args: repostTargetIds,
        })
      : Promise.resolve({ rows: [] as Record<string, unknown>[] }),
  ]);

  for (const c of commentsRes.rows) {
    const postId = String(c.post_id);
    const list = commentsByPost.get(postId) ?? [];
    list.push({
      id: String(c.id),
      authorId: String(c.author_id),
      authorName: String(c.author_name),
      authorHandle: String(c.author_handle),
      authorInitials: String(c.author_initials || 'PE'),
      authorColor: String(c.author_color || '#0F0F0F'),
      authorAvatarUrl: c.author_avatar_url ? String(c.author_avatar_url) : null,
      text: String(c.text),
      createdAt: formatRelativeTimeEs(String(c.created_at)),
    });
    commentsByPost.set(postId, list);
  }

  for (const o of originsRes.rows) {
    const originRoleMode = (
      o.author_role_mode === 'estudiante' || o.author_role_mode === 'entrenador'
        ? o.author_role_mode
        : 'docente'
    ) as UserRoleMode;
    originByPostId.set(String(o.id), {
      id: String(o.id),
      authorId: String(o.author_id),
      authorName: String(o.author_name),
      authorHandle: String(o.author_handle),
      authorRole: String(o.author_role_title || defaultRoleTitleForMode(originRoleMode)),
      authorInstitution: String(o.author_institution || 'PlanEFIcador'),
      authorInitials: String(o.author_initials || 'PE'),
      authorColor: String(o.author_color || '#0F0F0F'),
      authorAvatarUrl: o.author_avatar_url ? String(o.author_avatar_url) : null,
      createdAt: formatRelativeTimeEs(String(o.created_at)),
      commentary: String(o.commentary || ''),
      topics: extractHashtags(String(o.commentary || ''), safeParseStringArrayJson(o.topics_json)),
      planSnapshot: safeParseLessonPlanJson(o.plan_snapshot_json),
    });
  }

  const posts: FeedPost[] = [];
  for (const p of postsRes.rows) {
    const snapshot = safeParseLessonPlanJson(p.plan_snapshot_json);
    const repostOfId = p.repost_of_id ? String(p.repost_of_id) : null;
    const repostedPost = repostOfId ? originByPostId.get(repostOfId) ?? null : null;
    const commentary = String(p.commentary || '');
    const storedTopics = safeParseStringArrayJson(p.topics_json);
    const topics = extractHashtags(commentary, storedTopics);
    const rawPostType = String(p.post_type || '');
    const postType: 'post' | 'plan' | 'repost' =
      repostOfId || rawPostType === 'repost'
        ? 'repost'
        : snapshot || rawPostType === 'plan'
        ? 'plan'
        : 'post';

    // Skip orphaned simple reposts if original post was deleted
    if (postType === 'repost' && !commentary.trim() && !repostedPost) {
      continue;
    }

    const roleMode = (
      p.author_role_mode === 'estudiante' || p.author_role_mode === 'entrenador'
        ? p.author_role_mode
        : 'docente'
    ) as UserRoleMode;

    posts.push({
      id: String(p.id),
      postType,
      authorId: String(p.author_id),
      authorName: String(p.author_name),
      authorHandle: String(p.author_handle),
      authorRole: String(p.author_role_title || defaultRoleTitleForMode(roleMode)),
      authorInstitution: String(p.author_institution || 'PlanEFIcador'),
      authorInitials: String(p.author_initials || 'PE'),
      authorColor: String(p.author_color || '#0F0F0F'),
      authorAvatarUrl: p.author_avatar_url ? String(p.author_avatar_url) : null,
      authorFollowersCount: Number(p.author_followers_count || 0),
      authorIsFollowing: viewerUserId ? Number(p.author_is_following || 0) > 0 : false,
      createdAt: formatRelativeTimeEs(String(p.created_at)),
      commentary,
      topics,
      planSnapshot: snapshot,
      repostOfId,
      repostedPost,
      repostsCount: Number(p.reposts_count || 0),
      repostedByMe: viewerUserId ? Number(p.reposted_by_me || 0) > 0 : false,
      likes: Number(p.likes_count || 0),
      likedByMe: viewerUserId ? Number(p.liked_by_me || 0) > 0 : false,
      savedByMe: false,
      comments: commentsByPost.get(String(p.id)) ?? [],
    });
  }

  return posts;
}

function buildUpsertPlanStatement(userId: string, plan: LessonPlan) {
  return {
    sql: `INSERT INTO lesson_plans (
            id, user_id, title, context, level, subject, course_id, plan_date,
            duration_minutes, status, is_public, oa_codes_json, payload_json,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            context = excluded.context,
            level = excluded.level,
            subject = excluded.subject,
            course_id = excluded.course_id,
            plan_date = excluded.plan_date,
            duration_minutes = excluded.duration_minutes,
            status = excluded.status,
            is_public = excluded.is_public,
            oa_codes_json = excluded.oa_codes_json,
            payload_json = excluded.payload_json,
            updated_at = excluded.updated_at
          WHERE lesson_plans.user_id = excluded.user_id`,
    args: [
      plan.id,
      userId,
      plan.title,
      plan.context,
      plan.level,
      plan.subject,
      plan.courseId,
      plan.date,
      plan.durationMinutes,
      plan.status,
      plan.isPublic ? 1 : 0,
      JSON.stringify(plan.oaCodes),
      JSON.stringify(plan),
      plan.createdAt,
      plan.updatedAt,
    ],
  };
}

async function getFriendRelationshipMap(
  client: Client,
  viewerId: string
): Promise<Map<string, FriendStatus>> {
  const res = await client.execute({
    sql: `SELECT requester_id, addressee_id, status
          FROM friendships
          WHERE requester_id = ? OR addressee_id = ?`,
    args: [viewerId, viewerId],
  });
  const map = new Map<string, FriendStatus>();
  for (const row of res.rows) {
    const reqId = String(row.requester_id);
    const addrId = String(row.addressee_id);
    const status = String(row.status);
    const otherId = reqId === viewerId ? addrId : reqId;
    if (status === 'accepted') {
      map.set(otherId, 'connected');
    } else if (reqId === viewerId) {
      map.set(otherId, 'pending_outgoing');
    } else {
      map.set(otherId, 'pending_incoming');
    }
  }
  return map;
}

function mapFriendConnectionRow(
  row: Record<string, unknown>,
  status: FriendStatus
): FriendConnection {
  const roleMode = (
    row.role_mode === 'estudiante' || row.role_mode === 'entrenador' ? row.role_mode : 'docente'
  ) as UserRoleMode;
  return {
    id: String(row.id),
    name: String(row.name),
    handle: String(row.handle),
    roleTitle: String(row.role_title || defaultRoleTitleForMode(roleMode)),
    institution: String(row.institution || 'PlanEFIcador'),
    city: String(row.city || ''),
    specialty: String(row.specialty || ''),
    avatarInitials: String(row.avatar_initials || 'PE'),
    avatarColor: String(row.avatar_color || '#0F0F0F'),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    status,
    publicPlansCount: Number(row.public_plans_count || 0),
    mutualFriends: Number(row.mutual_friends || 0),
    followersCount: Number(row.followers_count || 0),
    isFollowing: Number(row.is_following || 0) > 0,
    followsMe: Number(row.follows_me || 0) > 0,
    updatedAt: row.rel_updated_at ? formatRelativeTimeEs(String(row.rel_updated_at)) : undefined,
  };
}

interface PlanPromptPayload {
  title?: string;
  context?: string;
  level?: string;
  subject?: string;
  unidad?: string;
  oaCodes?: string[];
  oaText?: string;
  studentCount?: number | null;
  durationMinutes?: number;
  inicioMinutes?: number | null;
  desarrolloMinutes?: number | null;
  cierreMinutes?: number | null;
  objetivoClase?: string;
  aptitudesHabilidades?: string;
  actitudes?: string;
  inicio?: string;
  desarrollo?: string;
  cierre?: string;
  evaluacion?: string;
  instrumentoEvaluacion?: string;
  recursos?: string;
  adaptacionesDUA?: string;
  customFields?: Array<{ label: string; value: string }>;
}

interface ReferenceOA {
  code: string;
  level: string;
  eje: string;
  description: string;
  indicadores: string[];
}

function trimPromptField(value: string | undefined, maxLen = 1800): string {
  const cleaned = (value || '').trim();
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen)}…` : cleaned;
}

function serializePlanForPrompt(plan: PlanPromptPayload, referenceOAs: ReferenceOA[]): string {
  const selectedCodes = new Set(plan.oaCodes || []);
  const scopedOAs =
    selectedCodes.size > 0
      ? referenceOAs.filter((oa) => selectedCodes.has(oa.code))
      : referenceOAs.slice(0, 3);
  const compactOAs = (scopedOAs.length > 0 ? scopedOAs : referenceOAs.slice(0, 3)).slice(0, 4);

  const refsBlock =
    compactOAs.length > 0
      ? compactOAs
          .map(
            (oa) =>
              `• ${oa.code} (${oa.level} — ${oa.eje}): ${trimPromptField(oa.description, 320)}\n  Ind.: ${oa.indicadores.slice(0, 2).join(' | ')}`
          )
          .join('\n')
      : 'Bases Curriculares MINEDUC de Educación Física y Salud (Chile) o entrenamiento deportivo formativo.';

  const lines: string[] = [
    `Contexto: ${plan.context === 'academia' ? 'Academia privada / Entrenamiento deportivo' : 'Establecimiento educacional (Chile - MINEDUC)'}`,
    `Título: ${trimPromptField(plan.title, 180) || '(sin título)'}`,
    `Nivel: ${trimPromptField(plan.level, 80) || '(no especificado)'}`,
  ];
  if (trimPromptField(plan.subject, 80)) lines.push(`Asignatura: ${trimPromptField(plan.subject, 80)}`);
  if (trimPromptField(plan.unidad, 140)) lines.push(`Unidad: ${trimPromptField(plan.unidad, 140)}`);
  if (plan.studentCount) lines.push(`Estudiantes: ${plan.studentCount}`);
  lines.push(
    `Duración: ${plan.durationMinutes ?? 90} min${
      plan.inicioMinutes || plan.desarrolloMinutes || plan.cierreMinutes
        ? ` (Inicio ${plan.inicioMinutes ?? 'auto'} · Desarrollo ${plan.desarrolloMinutes ?? 'auto'} · Cierre ${plan.cierreMinutes ?? 'auto'})`
        : ''
    }`
  );
  if ((plan.oaCodes || []).length > 0) lines.push(`OA: ${(plan.oaCodes || []).join(', ')}`);

  const optionalFields: Array<[string, string | undefined, number]> = [
    ['Texto OA', plan.oaText, 600],
    ['Objetivo clase', plan.objetivoClase, 800],
    ['Habilidades motrices', plan.aptitudesHabilidades, 700],
    ['Actitudes (OAA/OAT)', plan.actitudes, 600],
    ['Inicio', plan.inicio, 1800],
    ['Desarrollo', plan.desarrollo, 2400],
    ['Cierre', plan.cierre, 1400],
    ['Evaluación', plan.evaluacion, 1400],
    ['Instrumento evaluación', plan.instrumentoEvaluacion, 400],
    ['Recursos y espacio', plan.recursos, 600],
    ['Adaptaciones DUA', plan.adaptacionesDUA, 1200],
  ];
  const emptyFieldNames: string[] = [];
  for (const [label, rawVal, maxLen] of optionalFields) {
    const val = trimPromptField(rawVal, maxLen);
    if (val) {
      lines.push(`${label}: ${val}`);
    } else {
      emptyFieldNames.push(label);
    }
  }
  if (emptyFieldNames.length > 0) {
    lines.push(`Campos vacíos aún: ${emptyFieldNames.join(', ')}`);
  }

  const filledCustom = (plan.customFields || []).filter((f) => trimPromptField(f.value, 500));
  if (filledCustom.length > 0) {
    lines.push(
      `Campos personalizados:\n${filledCustom.map((f) => `- ${f.label}: ${trimPromptField(f.value, 500)}`).join('\n')}`
    );
  }

  return `=== REFERENCIA CURRICULAR MINEDUC CHILE ===\n${refsBlock}\n\n=== PLANIFICACIÓN ===\n${lines.join('\n')}`;
}

function getGeminiClient(env: ApiEnv): GoogleGenAI | null {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const EDITORIAL_FORMAT_RULES = `ESTILO Y LEGIBILIDAD OBLIGATORIA:
- Separa cada idea, bloque o momento con una línea en blanco (doble salto de línea "\\n\\n") para que la lectura sea fluida y respirable.
- Nunca entregues un bloque denso de texto corrido sin saltos de línea.
- En "inicio", "desarrollo", "cierre", "evaluacion" y "adaptacionesDUA", estructura con párrafos breves (2 a 3 líneas) o pasos claros ("1. ...", "2. ...") y viñetas ("• ...") separados por líneas en blanco cuando corresponda.
- Mantén un español natural de Chile, claro y aplicable directamente en cancha, patio o gimnasio.`;

interface StructuredUsage {
  promptTokens?: number;
  outputTokens?: number;
  thoughtTokens?: number;
  totalTokens: number;
}

function extractInteractionText(interaction: unknown): string {
  const obj = interaction as {
    output_text?: unknown;
    outputs?: Array<{ type?: string; text?: string }>;
  };
  if (typeof obj?.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj?.outputs)) {
    const joined = obj.outputs
      .filter((item) => item && typeof item.text === 'string')
      .map((item) => item.text as string)
      .join('\n')
      .trim();
    if (joined) return joined;
  }
  return '';
}

function parseStructuredJson<T>(rawText: string, fallbackError: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw Object.assign(new Error(fallbackError), { status: 502, userMessage: fallbackError });
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // fall through
      }
    }
    throw Object.assign(new Error(fallbackError), { status: 502, userMessage: fallbackError });
  }
}

function extractInteractionUsage(interaction: unknown, fallbackTotal: number): StructuredUsage {
  const usage = (interaction as {
    usage?: {
      total_tokens?: number;
      total_input_tokens?: number;
      total_output_tokens?: number;
      total_thought_tokens?: number;
    };
  })?.usage;
  return {
    promptTokens: typeof usage?.total_input_tokens === 'number' ? usage.total_input_tokens : undefined,
    outputTokens: typeof usage?.total_output_tokens === 'number' ? usage.total_output_tokens : undefined,
    thoughtTokens: typeof usage?.total_thought_tokens === 'number' ? usage.total_thought_tokens : undefined,
    totalTokens:
      typeof usage?.total_tokens === 'number' && usage.total_tokens > 0
        ? usage.total_tokens
        : fallbackTotal,
  };
}

function formatAiUpstreamError(err: unknown): { message: string; status: number } {
  const errObj = err as { status?: number; message?: string; userMessage?: string };
  if (typeof errObj?.userMessage === 'string' && errObj.userMessage) {
    return {
      message: errObj.userMessage,
      status: typeof errObj.status === 'number' ? errObj.status : 502,
    };
  }
  const raw = String(errObj?.message || '');
  const lower = raw.toLowerCase();
  if (errObj?.status === 429 || lower.includes('quota') || lower.includes('resource_exhausted') || lower.includes('rate limit')) {
    return {
      message: 'El Asistente Pedagógico IA alcanzó momentáneamente su capacidad. Intenta nuevamente en unos segundos.',
      status: 429,
    };
  }
  if (errObj?.status === 401 || errObj?.status === 403 || lower.includes('api key') || lower.includes('permission')) {
    return {
      message: 'El servicio del Asistente Pedagógico IA no está disponible temporalmente. Revisa la configuración del servidor.',
      status: 503,
    };
  }
  return {
    message: 'No pudimos completar el análisis IA en este momento. Intenta nuevamente en unos segundos.',
    status: typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600 ? errObj.status : 502,
  };
}

function isRetryableAiError(err: unknown): boolean {
  const errObj = err as { status?: number; message?: string };
  const status = typeof errObj?.status === 'number' ? errObj.status : 0;
  if (status === 404 || status === 408 || status === 429 || status >= 500) return true;
  const msg = String(errObj?.message || '').toLowerCase();
  return (
    msg.includes('timeout') ||
    msg.includes('not found') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('respuesta incompleta')
  );
}

async function runStructuredInteraction<T>(params: {
  ai: GoogleGenAI;
  model: string;
  fallbackModels?: readonly string[];
  input: string;
  systemInstruction: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  schema: Record<string, unknown>;
  fallbackTotalTokens: number;
  timeoutMs?: number;
}): Promise<{ data: T; usage: StructuredUsage; modelUsed: string }> {
  const candidates = Array.from(
    new Set([params.model, ...(params.fallbackModels || [])])
  );
  const timeoutMs = params.timeoutMs ?? (params.thinkingLevel === 'minimal' ? 12_000 : 22_000);
  let lastError: unknown = null;

  for (let i = 0; i < candidates.length; i += 1) {
    const modelName = candidates[i];
    const effectiveThinking =
      modelName === FAST_MODEL_NAME && params.thinkingLevel !== 'minimal'
        ? 'minimal'
        : params.thinkingLevel;

    let timerId: ReturnType<typeof setTimeout> | null = null;
    try {
      const interaction = await Promise.race([
        params.ai.interactions.create({
          model: modelName,
          input: params.input,
          system_instruction: params.systemInstruction,
          store: false,
          generation_config: {
            thinking_level: effectiveThinking,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: params.schema,
          },
        }),
        new Promise<never>((_, reject) => {
          timerId = setTimeout(() => {
            reject(
              Object.assign(new Error('Gemini interaction timeout'), {
                status: 504,
                userMessage:
                  'El Asistente IA tardó más de lo esperado. Intenta nuevamente en unos segundos.',
              })
            );
          }, timeoutMs);
        }),
      ]);

      const text = extractInteractionText(interaction);
      const data = parseStructuredJson<T>(
        text,
        'El Asistente IA devolvió una respuesta incompleta. Vuelve a intentarlo en unos segundos.'
      );
      const usage = extractInteractionUsage(interaction, params.fallbackTotalTokens);
      return { data, usage, modelUsed: modelName };
    } catch (err) {
      lastError = err;
      const canFallback = i < candidates.length - 1 && isRetryableAiError(err);
      if (!canFallback) {
        throw err;
      }
      console.warn(`Gemini model "${modelName}" failed, falling back to "${candidates[i + 1]}":`, err);
    } finally {
      if (timerId !== null) clearTimeout(timerId);
    }
  }

  throw lastError ?? new Error('No se pudo completar la solicitud IA.');
}

export async function handleApiRequest(
  request: Request,
  ctx: ApiRuntimeContext
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  try {
    const client = ctx.getDb();
    await ensureDatabaseReady(client, ctx.env);

    // 1. HEALTH
    if (pathname === '/api/health' && method === 'GET') {
      return jsonResponse({ ok: true, storageEngine: ctx.storageEngine });
    }

    // 1B. PUBLIC CLIENT ERROR REPORTING (RATE-LIMITED)
    if (pathname === '/api/telemetry/error' && method === 'POST') {
      if (!checkRateLimit(`err:${ctx.clientIp}`, 30)) {
        return jsonResponse({ ok: false }, 429);
      }
      const body = await readJsonBody(request);
      const message = String(body.message || '').trim();
      if (message) {
        await recordClientError(client, {
          source: String(body.source || 'window'),
          message,
          route: typeof body.route === 'string' ? body.route : undefined,
          stackSnippet: typeof body.stackSnippet === 'string' ? body.stackSnippet : undefined,
        });
      }
      return jsonResponse({ ok: true });
    }

    // 1C. PUBLIC INDEXABLE CATALOG
    const publicCatalogResp = await handlePublicCatalogRequest(request, client, pathname);
    if (publicCatalogResp) {
      return publicCatalogResp;
    }

    // 1D. PUBLIC READ-ONLY PROGRESS PORTAL (MODULARIZED)
    const publicPortalRes = await handlePublicProgressPortalRoute({
      request,
      pathname,
      method,
      clientIp: ctx.clientIp,
      client,
      helpers: {
        jsonResponse,
        readJsonBody,
        checkRateLimit,
        resolvePublicOrigin: (req) => resolvePublicOrigin(req, ctx.env),
      },
    });
    if (publicPortalRes) return publicPortalRes;

    // 2. PUBLIC PROFILE (NO LOGIN REQUIRED — STRICTLY SAFE PUBLIC FIELDS ONLY)
    const publicProfileMatch = pathname.match(/^\/api\/public\/profiles\/([^/]+)$/);
    if (publicProfileMatch && method === 'GET') {
      const rawParam = decodeURIComponent(publicProfileMatch[1]);
      const slug = normalizePublicHandle(rawParam);
      if (!slug || slug.length < 2) {
        return jsonResponse({ error: 'Perfil no encontrado.' }, 404);
      }

      const handleWithAt = `@${slug}`;
      const userRes = await client.execute({
        sql: `SELECT id, name, handle, role_mode, role_title, institution, city, specialty, bio,
                     avatar_initials, avatar_color, avatar_url, created_at
              FROM users
              WHERE LOWER(handle) = LOWER(?) OR LOWER(handle) = LOWER(?)
              LIMIT 1`,
        args: [handleWithAt, slug],
      });

      if (userRes.rows.length === 0) {
        return jsonResponse({ error: 'No encontramos un perfil público con ese usuario.' }, 404);
      }

      const u = userRes.rows[0] as unknown as Record<string, unknown>;
      const targetUserId = String(u.id);
      const roleMode = (
        u.role_mode === 'estudiante' || u.role_mode === 'entrenador' ? u.role_mode : 'docente'
      ) as UserRoleMode;

      const [plansRes, friendsRes, followersCountRes, followingCountRes] = await Promise.all([
        client.execute({
          sql: `SELECT id, is_public, payload_json, created_at, updated_at
                FROM lesson_plans
                WHERE user_id = ? AND is_public = 1
                ORDER BY updated_at DESC
                LIMIT 50`,
          args: [targetUserId],
        }),
        client.execute({
          sql: `SELECT u.id, u.name, u.handle, u.institution, u.avatar_initials, u.avatar_color, u.avatar_url
                FROM friendships f
                INNER JOIN users u
                  ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
                WHERE (f.requester_id = ? OR f.addressee_id = ?) AND f.status = 'accepted'
                ORDER BY f.updated_at DESC
                LIMIT 12`,
          args: [targetUserId, targetUserId, targetUserId],
        }),
        client.execute({
          sql: `SELECT COUNT(*) AS cnt FROM user_follows WHERE following_id = ?`,
          args: [targetUserId],
        }),
        client.execute({
          sql: `SELECT COUNT(*) AS cnt FROM user_follows WHERE follower_id = ?`,
          args: [targetUserId],
        }),
      ]);

      let isFollowing = false;
      let viewerUserId: string | null = null;
      if (extractSessionTokenFromRequest(request)) {
        const viewerAuth = await authenticateRequest(request, client);
        if (!('errorResponse' in viewerAuth)) {
          viewerUserId = viewerAuth.user.id;
          if (viewerAuth.user.id !== targetUserId) {
            const fRes = await client.execute({
              sql: `SELECT 1 FROM user_follows WHERE follower_id = ? AND following_id = ? LIMIT 1`,
              args: [viewerAuth.user.id, targetUserId],
            });
            isFollowing = fRes.rows.length > 0;
          }
        }
      }

      const publicPlans: LessonPlan[] = [];
      for (const r of plansRes.rows) {
        const parsed = parsePlanRow(r as unknown as Record<string, unknown>);
        if (parsed) publicPlans.push(parsed);
      }

      const profilePosts = await loadFeedPostsHydrated(client, viewerUserId, {
        authorId: targetUserId,
        limit: 30,
      });

      const data: PublicProfileData = {
        profile: {
          id: targetUserId,
          name: String(u.name),
          handle: String(u.handle),
          roleMode,
          roleTitle: String(u.role_title || defaultRoleTitleForMode(roleMode)),
          institution: String(u.institution || ''),
          city: String(u.city || ''),
          specialty: String(u.specialty || ''),
          bio: String(u.bio || ''),
          avatarInitials: String(u.avatar_initials || 'PE'),
          avatarColor: String(u.avatar_color || '#0F0F0F'),
          avatarUrl: u.avatar_url ? String(u.avatar_url) : null,
          createdAt: String(u.created_at),
        },
        publicPlans,
        posts: profilePosts,
        friendsCount: friendsRes.rows.length,
        followersCount: Number(followersCountRes.rows[0]?.cnt || 0),
        followingCount: Number(followingCountRes.rows[0]?.cnt || 0),
        isFollowing,
        friendsPreview: friendsRes.rows.map((f) => ({
          id: String(f.id),
          name: String(f.name),
          handle: String(f.handle),
          institution: String(f.institution || ''),
          avatarInitials: String(f.avatar_initials || 'PE'),
          avatarColor: String(f.avatar_color || '#0F0F0F'),
          avatarUrl: f.avatar_url ? String(f.avatar_url) : null,
        })),
      };

      return jsonResponse(data);
    }

    // 3. AUTH ROUTES
    if (pathname === '/api/auth/bootstrap-status' && method === 'GET') {
      const result = await client.execute({
        sql: 'SELECT password_hash FROM users WHERE email = ? LIMIT 1',
        args: [ADMIN_EMAIL],
      });
      const row = result.rows[0];
      const hasSetupToken = Boolean((ctx.env.ADMIN_SETUP_TOKEN || '').trim().length >= 16);
      const googleClientId = getConfiguredGoogleClientId(ctx.env);
      return jsonResponse({
        adminEmail: '',
        adminNeedsSetup: Boolean((!row || !row.password_hash) && hasSetupToken),
        allowedDomain: ALLOWED_REGISTRATION_DOMAIN,
        allowedDomains: [...ALLOWED_REGISTRATION_DOMAINS],
        openRegistrationEnabled: true,
        transactionalEmailEnabled: isTransactionalEmailConfigured(ctx.env),
        emailVerificationEnabled: isTransactionalEmailConfigured(ctx.env),
        googleAuthEnabled: Boolean(googleClientId),
        googleClientId,
        storageEngine: ctx.storageEngine,
      });
    }

    if (pathname === '/api/auth/send-verification-code' && method === 'POST') {
      if (!checkRateLimit(`otp-register:${ctx.clientIp}`, 10)) {
        return jsonResponse({ error: 'Demasiadas solicitudes de código. Espera unos minutos.' }, 429);
      }
      const body = await readJsonBody(request);
      const email = normalizeEmail(String(body.email ?? ''));
      const name = String(body.name ?? '').trim().slice(0, 80);
      if (!isValidEmailFormat(email)) {
        return jsonResponse({ error: 'Ingresa un correo electrónico válido.' }, 400);
      }
      if (!isTransactionalEmailConfigured(ctx.env)) {
        return jsonResponse({
          ok: true,
          codeNotRequired: true,
          message: 'El registro está abierto sin código de verificación por el momento.',
        });
      }
      const otpRes = await createAndSendEmailOtp(client, ctx.env, {
        email,
        purpose: 'register',
        recipientName: name || undefined,
      });
      if (!otpRes.ok) {
        return jsonResponse({ error: otpRes.error }, otpRes.status);
      }
      return jsonResponse({
        ok: true,
        message: 'Enviamos un código de 6 dígitos a tu correo electrónico.',
      });
    }

    if (pathname === '/api/auth/forgot-password' && method === 'POST') {
      if (!checkRateLimit(`forgot:${ctx.clientIp}`, 8)) {
        return jsonResponse(
          { error: 'Demasiados intentos de recuperación. Espera unos minutos.' },
          429
        );
      }
      const body = await readJsonBody(request);
      const email = normalizeEmail(String(body.email ?? ''));
      if (!isValidEmailFormat(email)) {
        return jsonResponse({ error: 'Ingresa un correo electrónico válido.' }, 400);
      }
      if (!isTransactionalEmailConfigured(ctx.env)) {
        return jsonResponse(
          {
            error:
              'La recuperación por correo requiere configurar RESEND_API_KEY en el servidor. Si usas cuenta Google, inicia sesión directamente con Google.',
          },
          503
        );
      }
      const existing = await client.execute({
        sql: 'SELECT id, name FROM users WHERE email = ? LIMIT 1',
        args: [email],
      });
      if (existing.rows.length > 0) {
        const otpRes = await createAndSendEmailOtp(client, ctx.env, {
          email,
          purpose: 'password_reset',
          recipientName: String(existing.rows[0].name || '').trim() || undefined,
        });
        if (!otpRes.ok && otpRes.status === 502) {
          return jsonResponse({ error: otpRes.error }, 502);
        }
      }
      return jsonResponse({
        ok: true,
        message:
          'Si el correo está registrado, enviamos un código de 6 dígitos para restablecer tu contraseña (revisa tu bandeja o spam).',
      });
    }

    if (pathname === '/api/auth/reset-password' && method === 'POST') {
      if (!checkRateLimit(`reset:${ctx.clientIp}`, 10)) {
        return jsonResponse({ error: 'Demasiados intentos. Espera unos minutos.' }, 429);
      }
      const body = await readJsonBody(request);
      const email = normalizeEmail(String(body.email ?? ''));
      const code = String(body.code ?? '').trim();
      const newPassword = String(body.newPassword ?? '');
      const confirmPassword =
        body.confirmPassword !== undefined ? String(body.confirmPassword ?? '') : newPassword;

      if (!isValidEmailFormat(email)) {
        return jsonResponse({ error: 'Ingresa un correo electrónico válido.' }, 400);
      }
      const validation = validatePasswordRotation({ newPassword, confirmPassword });
      if (!validation.valid) {
        return jsonResponse({ error: validation.reason }, 400);
      }

      const otpCheck = await verifyAndConsumeEmailOtp(client, {
        email,
        purpose: 'password_reset',
        code,
      });
      if (!otpCheck.valid) {
        return jsonResponse({ error: otpCheck.reason }, 400);
      }

      const userRes = await client.execute({
        sql: 'SELECT * FROM users WHERE email = ? LIMIT 1',
        args: [email],
      });
      if (userRes.rows.length === 0) {
        return jsonResponse({ error: 'No encontramos una cuenta asociada a este correo.' }, 404);
      }

      const targetUserId = String(userRes.rows[0].id);
      const now = new Date().toISOString();
      await client.batch(
        [
          {
            sql: `UPDATE users
                  SET password_hash = ?, must_change_password = 0, email_verified = 1, updated_at = ?
                  WHERE id = ?`,
            args: [hashPassword(newPassword), now, targetUserId],
          },
          {
            sql: 'DELETE FROM sessions WHERE user_id = ?',
            args: [targetUserId],
          },
        ],
        'write'
      );
      invalidateSessionCache({ userId: targetUserId });

      const freshRes = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [targetUserId],
      });
      const syncedRow = await syncExpiredSubscriptionIfNeeded(
        client,
        freshRes.rows[0] as unknown as Record<string, unknown>
      );
      const user = mapUserRow(syncedRow);
      const token = await createSessionForUser(client, user.id);
      return jsonResponse(
        { token, user, message: 'Contraseña actualizada correctamente. Ya iniciaste sesión.' },
        200,
        { 'Set-Cookie': buildSessionCookie(token, isHttpsRequest(request)) }
      );
    }

    if (pathname === '/api/auth/google' && method === 'POST') {
      if (!checkRateLimit(`google-auth:${ctx.clientIp}`, 20)) {
        return jsonResponse({ error: 'Demasiados intentos. Espera unos minutos.' }, 429);
      }
      const googleClientId = getConfiguredGoogleClientId(ctx.env);
      if (!googleClientId) {
        return jsonResponse(
          { error: 'El inicio de sesión con Google requiere configurar GOOGLE_CLIENT_ID en el servidor.' },
          503
        );
      }
      const body = await readJsonBody(request);
      const credential = String(body.credential ?? '').trim();
      const rawReferralCode = normalizeReferralCode(String(body.referralCode ?? ''));
      if (!credential) {
        return jsonResponse({ error: 'Falta la credencial de Google.' }, 400);
      }

      const googleProfile = await verifyGoogleIdToken(credential, googleClientId);
      if (!googleProfile) {
        return jsonResponse(
          { error: 'No se pudo validar tu sesión con Google. Intenta nuevamente.' },
          401
        );
      }

      const existing = await client.execute({
        sql: 'SELECT * FROM users WHERE email = ? LIMIT 1',
        args: [googleProfile.email],
      });

      if (existing.rows.length > 0) {
        const row = existing.rows[0] as unknown as Record<string, unknown>;
        const userId = String(row.id);
        if (googleProfile.picture && !row.avatar_url) {
          await client.execute({
            sql: 'UPDATE users SET avatar_url = ?, email_verified = 1, updated_at = ? WHERE id = ?',
            args: [googleProfile.picture, new Date().toISOString(), userId],
          });
          row.avatar_url = googleProfile.picture;
        }
        const syncedRow = await syncExpiredSubscriptionIfNeeded(client, row);
        const user = mapUserRow(syncedRow);
        const token = await createSessionForUser(client, user.id);
        await recordAnalyticsEvent(client, {
          userId: user.id,
          eventName: 'login',
          meta: { provider: 'google' },
        });
        return jsonResponse(
          { token, user, isNewUser: false },
          200,
          { 'Set-Cookie': buildSessionCookie(token, isHttpsRequest(request)) }
        );
      }

      let referrerUserId: string | null = null;
      if (rawReferralCode && isValidReferralCode(rawReferralCode)) {
        const refOwner = await client.execute({
          sql: 'SELECT id FROM users WHERE referral_code = ? LIMIT 1',
          args: [rawReferralCode],
        });
        if (refOwner.rows.length > 0) {
          referrerUserId = String(refOwner.rows[0].id);
        }
      }

      const now = new Date().toISOString();
      const userId = `usr_${crypto.randomUUID()}`;
      const handle = await ensureUniqueHandle(client, deriveHandleFromEmail(googleProfile.email));
      const avatarInitials = deriveInitialsFromName(googleProfile.name, googleProfile.email);
      const myReferralCode = generateReferralCode();
      const isInstitutional = isAllowedRegistrationEmail(googleProfile.email);

      await client.execute({
        sql: `INSERT INTO users (
                id, email, password_hash, name, handle, role_title, institution, city, specialty, bio,
                avatar_initials, avatar_color, avatar_url, system_role, role_mode, subscription_tier,
                must_change_password, referral_code, referred_by_user_id, email_verified,
                profile_completed, created_at, updated_at
              ) VALUES (?, ?, NULL, ?, ?, ?, '', '', '', '', ?, '#111214', ?, 'user', 'docente', 'free', 0, ?, ?, 1, 0, ?, ?)`,
        args: [
          userId,
          googleProfile.email,
          googleProfile.name,
          handle,
          defaultRoleTitleForMode('docente'),
          avatarInitials,
          googleProfile.picture,
          myReferralCode,
          referrerUserId,
          now,
          now,
        ],
      });

      if (referrerUserId && referrerUserId !== userId) {
        try {
          await client.execute({
            sql: `INSERT INTO referrals (id, referrer_user_id, referred_user_id, status, created_at)
                  VALUES (?, ?, ?, 'registered', ?)`,
            args: [`ref_${crypto.randomUUID()}`, referrerUserId, userId, now],
          });
          clearReferralCacheForUser(userId);
        } catch {
          // Ignore duplicate referral
        }
      }

      await recordAnalyticsEvent(client, {
        userId,
        eventName: 'signup',
        meta: { provider: 'google', institutional: isInstitutional, referred: Boolean(referrerUserId) },
      });
      await sendWelcomeEmailAsync(ctx.env, googleProfile.email, googleProfile.name).catch(() => {});

      const created = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [userId],
      });
      const user = mapUserRow(created.rows[0] as unknown as Record<string, unknown>);
      const token = await createSessionForUser(client, user.id);
      return jsonResponse(
        { token, user, isNewUser: true },
        201,
        { 'Set-Cookie': buildSessionCookie(token, isHttpsRequest(request)) }
      );
    }

    if (pathname === '/api/auth/admin-setup' && method === 'POST') {
      if (!checkRateLimit(`admin-setup:${ctx.clientIp}`, 8)) {
        return jsonResponse({ error: 'Demasiados intentos. Espera unos minutos.' }, 429);
      }
      const expectedSetupToken = (ctx.env.ADMIN_SETUP_TOKEN || '').trim();
      if (expectedSetupToken.length < 16) {
        return jsonResponse(
          {
            error:
              'La activación web del administrador está deshabilitada por seguridad. Configura ADMIN_INITIAL_PASSWORD o ADMIN_SETUP_TOKEN en las variables del servidor.',
          },
          403
        );
      }
      const body = await readJsonBody(request);
      const email = normalizeEmail(String(body.email ?? ''));
      const providedToken = String(body.setupToken ?? '').trim();
      const newPassword = String(body.newPassword ?? '');
      const confirmPassword = String(body.confirmPassword ?? '');

      if (email !== ADMIN_EMAIL) {
        return jsonResponse(
          { error: 'Solo la cuenta administradora principal puede usar esta activación.' },
          403
        );
      }
      const expectedBuf = Buffer.from(expectedSetupToken, 'utf8');
      const providedBuf = Buffer.from(providedToken, 'utf8');
      if (
        expectedBuf.length !== providedBuf.length ||
        !crypto.timingSafeEqual(expectedBuf, providedBuf)
      ) {
        return jsonResponse({ error: 'Token de activación administrativa inválido.' }, 403);
      }

      const validation = validatePasswordRotation({ newPassword, confirmPassword });
      if (!validation.valid) {
        return jsonResponse({ error: validation.reason }, 400);
      }

      const now = new Date().toISOString();
      const updateRes = await client.execute({
        sql: `UPDATE users
              SET password_hash = ?, must_change_password = 0, updated_at = ?
              WHERE email = ? AND password_hash IS NULL`,
        args: [hashPassword(newPassword), now, ADMIN_EMAIL],
      });

      if ((updateRes.rowsAffected ?? 0) === 0) {
        return jsonResponse(
          { error: 'La cuenta administradora ya tiene contraseña configurada. Inicia sesión normalmente.' },
          409
        );
      }

      const userResult = await client.execute({
        sql: 'SELECT * FROM users WHERE email = ? LIMIT 1',
        args: [ADMIN_EMAIL],
      });
      const user = mapUserRow(userResult.rows[0] as unknown as Record<string, unknown>);
      const token = await createSessionForUser(client, user.id);
      return jsonResponse(
        { token, user },
        200,
        { 'Set-Cookie': buildSessionCookie(token, isHttpsRequest(request)) }
      );
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      if (!checkRateLimit(`register:${ctx.clientIp}`)) {
        return jsonResponse({ error: 'Demasiados intentos de registro. Intenta más tarde.' }, 429);
      }
      const body = await readJsonBody(request);
      const email = normalizeEmail(String(body.email ?? ''));
      const password = String(body.password ?? '');
      const confirmPassword =
        body.confirmPassword !== undefined ? String(body.confirmPassword ?? '') : password;
      const name = String(body.name ?? '').trim();
      const requestedRole = String(body.roleMode ?? 'docente');
      const roleMode: UserRoleMode = requestedRole === 'estudiante' ? 'estudiante' : 'docente';
      const rawReferralCode = normalizeReferralCode(String(body.referralCode ?? ''));
      const verificationCode = String(body.verificationCode ?? '').trim();

      if (!name || name.length < 2 || name.length > 80) {
        return jsonResponse({ error: 'Ingresa tu nombre completo (entre 2 y 80 caracteres).' }, 400);
      }
      if (!isValidEmailFormat(email)) {
        return jsonResponse({ error: 'Ingresa un correo electrónico válido.' }, 400);
      }

      const isInstitutional = isAllowedRegistrationEmail(email);
      let emailVerifiedFlag = isInstitutional ? 1 : 0;
      if (verificationCode) {
        const otpCheck = await verifyAndConsumeEmailOtp(client, {
          email,
          purpose: 'register',
          code: verificationCode,
        });
        if (!otpCheck.valid) {
          return jsonResponse({ error: otpCheck.reason }, 400);
        }
        emailVerifiedFlag = 1;
      }

      const passCheck = validatePasswordStrength(password);
      if (!passCheck.valid) {
        return jsonResponse({ error: passCheck.reason }, 400);
      }
      if (confirmPassword !== password) {
        return jsonResponse({ error: 'Las contraseñas no coinciden. Verifica ambos campos.' }, 400);
      }

      const existing = await client.execute({
        sql: 'SELECT id FROM users WHERE email = ? LIMIT 1',
        args: [email],
      });
      if (existing.rows.length > 0) {
        return jsonResponse({ error: 'Ya existe una cuenta registrada con este correo.' }, 409);
      }

      let referrerUserId: string | null = null;
      if (rawReferralCode && isValidReferralCode(rawReferralCode)) {
        const refOwner = await client.execute({
          sql: 'SELECT id FROM users WHERE referral_code = ? LIMIT 1',
          args: [rawReferralCode],
        });
        if (refOwner.rows.length > 0) {
          referrerUserId = String(refOwner.rows[0].id);
        }
      }

      const now = new Date().toISOString();
      const userId = `usr_${crypto.randomUUID()}`;
      const handle = await ensureUniqueHandle(client, deriveHandleFromEmail(email));
      const avatarInitials = deriveInitialsFromName(name, email);
      const myReferralCode = generateReferralCode();

      await client.execute({
        sql: `INSERT INTO users (
                id, email, password_hash, name, handle, role_title, institution, city, specialty, bio,
                avatar_initials, avatar_color, system_role, role_mode, subscription_tier,
                must_change_password, referral_code, referred_by_user_id, email_verified,
                profile_completed, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, '', '', '', '', ?, '#111214', 'user', ?, 'free', 0, ?, ?, ?, 0, ?, ?)`,
        args: [
          userId,
          email,
          hashPassword(password),
          name,
          handle,
          defaultRoleTitleForMode(roleMode),
          avatarInitials,
          roleMode,
          myReferralCode,
          referrerUserId,
          emailVerifiedFlag,
          now,
          now,
        ],
      });

      if (referrerUserId && referrerUserId !== userId) {
        try {
          await client.execute({
            sql: `INSERT INTO referrals (id, referrer_user_id, referred_user_id, status, created_at)
                  VALUES (?, ?, ?, 'registered', ?)`,
            args: [`ref_${crypto.randomUUID()}`, referrerUserId, userId, now],
          });
          clearReferralCacheForUser(userId);
        } catch {
          // Ignore duplicate referral
        }
      }

      await recordAnalyticsEvent(client, {
        userId,
        eventName: 'signup',
        meta: { institutional: isInstitutional, referred: Boolean(referrerUserId) },
      });
      await sendWelcomeEmailAsync(ctx.env, email, name).catch(() => {});

      const created = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [userId],
      });
      const user = mapUserRow(created.rows[0] as unknown as Record<string, unknown>);
      const token = await createSessionForUser(client, user.id);
      return jsonResponse(
        { token, user },
        201,
        { 'Set-Cookie': buildSessionCookie(token, isHttpsRequest(request)) }
      );
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(request);
      const email = normalizeEmail(String(body.email ?? ''));
      const password = String(body.password ?? '');

      if (!checkRateLimit(`login:${ctx.clientIp}:${email}`)) {
        return jsonResponse({ error: 'Demasiados intentos fallidos. Espera unos minutos.' }, 429);
      }
      if (!isValidEmailFormat(email) || !password) {
        return jsonResponse({ error: 'Ingresa un correo válido y tu contraseña.' }, 400);
      }

      const result = await client.execute({
        sql: 'SELECT * FROM users WHERE email = ? LIMIT 1',
        args: [email],
      });
      if (result.rows.length === 0) {
        return jsonResponse({ error: 'Correo o contraseña incorrectos.' }, 401);
      }

      const row = result.rows[0] as unknown as Record<string, unknown>;
      if (!row.password_hash) {
        if (email === ADMIN_EMAIL) {
          return jsonResponse(
            {
              error:
                'La cuenta administradora requiere configurar ADMIN_INITIAL_PASSWORD o activarse con ADMIN_SETUP_TOKEN.',
              code: 'ADMIN_SETUP_REQUIRED',
            },
            409
          );
        }
        return jsonResponse(
          {
            error:
              'Esta cuenta fue creada con Google. Inicia sesión con Google o usa "¿Olvidaste tu contraseña?" para crear una clave.',
          },
          401
        );
      }

      const ok = verifyPassword(password, String(row.password_hash));
      if (!ok) {
        return jsonResponse({ error: 'Correo o contraseña incorrectos.' }, 401);
      }

      const syncedRow = await syncExpiredSubscriptionIfNeeded(client, row);
      const user = mapUserRow(syncedRow);
      const token = await createSessionForUser(client, user.id);
      await recordAnalyticsEvent(client, { userId: user.id, eventName: 'login' });
      return jsonResponse(
        { token, user },
        200,
        { 'Set-Cookie': buildSessionCookie(token, isHttpsRequest(request)) }
      );
    }

    // 1C. MERCADO PAGO WEBHOOK (SUBSCRIPTIONS + RECURRING CHARGES + LEGACY PAYMENTS)
    if (pathname === '/api/payments/webhook' && method === 'POST') {
      if (!checkRateLimit(`mp-webhook:${ctx.clientIp}`, 120)) {
        return jsonResponse({ error: 'Rate limit exceeded' }, 429);
      }
      const accessToken = getConfiguredMercadoPagoToken(ctx.env);
      if (!accessToken) {
        return jsonResponse({ ok: true, ignored: true });
      }
      const webhookSecret = (ctx.env.MERCADOPAGO_WEBHOOK_SECRET || '').trim();
      if (!webhookSecret || webhookSecret.startsWith('MY_')) {
        return jsonResponse(
          { error: 'MERCADOPAGO_WEBHOOK_SECRET no configurado en el servidor.' },
          503
        );
      }

      const body = await readJsonBody(request);
      const queryDataId = url.searchParams.get('data.id') || url.searchParams.get('id') || '';
      const bodyData =
        body.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : null;
      const resourceId = String(queryDataId || bodyData?.id || '').trim();
      const signatureDataId = String(queryDataId || resourceId).trim();
      const topic = String(
        body.type || body.topic || url.searchParams.get('type') || url.searchParams.get('topic') || ''
      ).toLowerCase();

      if (!verifyMercadoPagoWebhookSignature(request, signatureDataId, webhookSecret)) {
        return jsonResponse({ error: 'Firma de webhook inválida.' }, 401);
      }

      const requestIdHeader = (request.headers.get('x-request-id') || '').trim();
      const eventKey = `${topic || 'unknown'}:${resourceId}:${requestIdHeader || String(body.action || '')}`;
      if (resourceId) {
        const dedupRes = await client.execute({
          sql: `INSERT OR IGNORE INTO mp_webhook_events (event_key, topic, resource_id, processed_at)
                VALUES (?, ?, ?, ?)`,
          args: [eventKey, topic || 'unknown', resourceId, new Date().toISOString()],
        });
        if (Number(dedupRes.rowsAffected || 0) === 0 && requestIdHeader) {
          return jsonResponse({ ok: true, duplicate: true });
        }

        if (topic === 'subscription_preapproval' || topic === 'preapproval') {
          const preapproval = await fetchMercadoPagoPreapprovalById(accessToken, resourceId);
          if (!preapproval) {
            return jsonResponse({ error: 'Error consultando preapproval en Mercado Pago.' }, 502);
          }
          const orderRes = await client.execute({
            sql: `SELECT * FROM payment_orders
                  WHERE provider_preapproval_id = ? OR external_reference = ?
                  LIMIT 1`,
            args: [String(preapproval.id || resourceId), String(preapproval.external_reference || '')],
          });
          if (orderRes.rows.length > 0) {
            await reconcileOrderWithMercadoPagoPreapproval(
              client,
              orderRes.rows[0] as unknown as Record<string, unknown>,
              preapproval,
              accessToken,
              ctx.env
            );
          }
        } else if (topic === 'subscription_authorized_payment') {
          const authPayment = await fetchMercadoPagoAuthorizedPaymentById(accessToken, resourceId);
          if (!authPayment) {
            return jsonResponse({ error: 'Error consultando cobro recurrente en Mercado Pago.' }, 502);
          }
          const preapprovalId = authPayment.preapproval_id
            ? String(authPayment.preapproval_id)
            : '';
          if (preapprovalId) {
            const preapproval = await fetchMercadoPagoPreapprovalById(accessToken, preapprovalId);
            if (!preapproval) {
              return jsonResponse({ error: 'Error consultando preapproval padre en Mercado Pago.' }, 502);
            }
            const orderRes = await client.execute({
              sql: `SELECT * FROM payment_orders
                    WHERE provider_preapproval_id = ? OR external_reference = ?
                    LIMIT 1`,
              args: [
                String(preapproval.id || preapprovalId),
                String(preapproval.external_reference || authPayment.external_reference || ''),
              ],
            });
            if (orderRes.rows.length > 0) {
              await reconcileOrderWithMercadoPagoPreapproval(
                client,
                orderRes.rows[0] as unknown as Record<string, unknown>,
                preapproval,
                accessToken,
                ctx.env
              );
            }
          }
        } else if (topic === 'payment' || !topic) {
          const mpPayment = await fetchMercadoPagoPaymentById(accessToken, resourceId);
          if (mpPayment?.external_reference) {
            const orderRes = await client.execute({
              sql: 'SELECT * FROM payment_orders WHERE external_reference = ? LIMIT 1',
              args: [String(mpPayment.external_reference)],
            });
            if (orderRes.rows.length > 0) {
              await reconcileOrderWithMercadoPago(
                client,
                orderRes.rows[0] as unknown as Record<string, unknown>,
                mpPayment,
                ctx.env
              );
            }
          } else {
            const preapproval = await fetchMercadoPagoPreapprovalById(accessToken, resourceId);
            if (preapproval?.external_reference) {
              const orderRes = await client.execute({
                sql: 'SELECT * FROM payment_orders WHERE provider_preapproval_id = ? OR external_reference = ? LIMIT 1',
                args: [String(preapproval.id || resourceId), String(preapproval.external_reference)],
              });
              if (orderRes.rows.length > 0) {
                await reconcileOrderWithMercadoPagoPreapproval(
                  client,
                  orderRes.rows[0] as unknown as Record<string, unknown>,
                  preapproval,
                  accessToken,
                  ctx.env
                );
              }
            }
          }
        }
      }

      return jsonResponse({ ok: true });
    }

    // All routes below require authentication
    const auth = await authenticateRequest(request, client);
    if ('errorResponse' in auth) {
      if (pathname === '/api/auth/me' && method === 'GET' && url.searchParams.get('optional') === '1') {
        return jsonResponse({ authenticated: false, user: null });
      }
      return auth.errorResponse;
    }
    const { user, tokenHash } = auth;

    if (pathname === '/api/auth/me' && method === 'GET') {
      return jsonResponse({ authenticated: true, user });
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      await client.execute({
        sql: 'DELETE FROM sessions WHERE token_hash = ?',
        args: [tokenHash],
      });
      invalidateSessionCache({ tokenHash });
      return jsonResponse(
        { ok: true },
        200,
        { 'Set-Cookie': buildClearSessionCookie(isHttpsRequest(request)) }
      );
    }

    if (pathname === '/api/auth/change-password' && method === 'POST') {
      const body = await readJsonBody(request);
      const currentPassword = String(body.currentPassword ?? '');
      const newPassword = String(body.newPassword ?? '');
      const confirmPassword = String(body.confirmPassword ?? '');

      const rowRes = await client.execute({
        sql: 'SELECT password_hash FROM users WHERE id = ? LIMIT 1',
        args: [user.id],
      });
      const storedHash = rowRes.rows[0]?.password_hash ? String(rowRes.rows[0].password_hash) : null;

      if (!verifyPassword(currentPassword, storedHash)) {
        return jsonResponse({ error: 'La contraseña actual no es correcta.' }, 401);
      }

      const validation = validatePasswordRotation({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!validation.valid) {
        return jsonResponse({ error: validation.reason }, 400);
      }

      const now = new Date().toISOString();
      const nextRawToken = crypto.randomBytes(32).toString('hex');
      const nextTokenHash = hashSessionToken(nextRawToken);
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

      await client.batch(
        [
          {
            sql: `UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?`,
            args: [hashPassword(newPassword), now, user.id],
          },
          {
            sql: `DELETE FROM sessions WHERE user_id = ?`,
            args: [user.id],
          },
          {
            sql: `INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
            args: [nextTokenHash, user.id, now, expiresAt],
          },
        ],
        'write'
      );
      invalidateSessionCache({ userId: user.id });

      return jsonResponse(
        {
          token: nextRawToken,
          user: { ...user, mustChangePassword: false },
        },
        200,
        { 'Set-Cookie': buildSessionCookie(nextRawToken, isHttpsRequest(request)) }
      );
    }

    // Enforce password rotation before entering workspace APIs
    const pwBlock = checkPasswordUpdated(user);
    if (pwBlock) return pwBlock;

    // GET /api/auth/account/export — Portable JSON export of all personal account data
    if (pathname === '/api/auth/account/export' && method === 'GET') {
      const payload = await buildPersonalDataExport(client, user.id);
      return jsonResponse(payload, 200, {
        'Cache-Control': 'no-store',
      });
    }

    // DELETE /api/auth/account — Authenticated non-admin self-deletion with password confirmation
    if (pathname === '/api/auth/account' && method === 'DELETE') {
      if (user.systemRole === 'admin') {
        return jsonResponse(
          { error: 'La cuenta administradora principal no puede eliminarse desde este endpoint.' },
          403
        );
      }
      const body = await readJsonBody(request);
      const confirmPassword = String(body.password ?? '');
      if (!confirmPassword) {
        return jsonResponse(
          { error: 'Ingresa tu contraseña actual para confirmar la eliminación permanente de tu cuenta.' },
          400
        );
      }
      const rowRes = await client.execute({
        sql: 'SELECT password_hash, subscription_preapproval_id FROM users WHERE id = ? LIMIT 1',
        args: [user.id],
      });
      const storedHash = rowRes.rows[0]?.password_hash ? String(rowRes.rows[0].password_hash) : null;
      const activePreapprovalId = rowRes.rows[0]?.subscription_preapproval_id
        ? String(rowRes.rows[0].subscription_preapproval_id)
        : null;
      if (storedHash) {
        if (!verifyPassword(confirmPassword, storedHash)) {
          return jsonResponse({ error: 'La contraseña ingresada no es correcta.' }, 401);
        }
      } else if (confirmPassword.trim().toUpperCase() !== 'ELIMINAR') {
        return jsonResponse(
          { error: 'Para cuentas con Google, escribe ELIMINAR para confirmar la baja permanente.' },
          400
        );
      }

      const mpToken = getConfiguredMercadoPagoToken(ctx.env);
      if (mpToken && activePreapprovalId) {
        await cancelMercadoPagoPreapproval(mpToken, activePreapprovalId).catch(() => false);
      }

      await recordAnalyticsEvent(client, { userId: null, eventName: 'account_deleted' });
      await deleteUserAndRelatedData(client, user.id);
      invalidateSessionCache({ userId: user.id });
      return jsonResponse(
        { ok: true },
        200,
        { 'Set-Cookie': buildClearSessionCookie(isHttpsRequest(request)) }
      );
    }

    // PATCH /api/auth/preferences — STRICTLY LOCK PAID PLANS TO ADMIN ONLY
    if (pathname === '/api/auth/preferences' && method === 'PATCH') {
      const body = await readJsonBody(request);
      const rawTier = body.subscriptionTier;
      const rawRole = body.roleMode;

      const requestedTier: SubscriptionTier | undefined =
        rawTier === 'free' || rawTier === 'plus' || rawTier === 'coach' || rawTier === 'pro'
          ? rawTier
          : undefined;

      if (requestedTier && requestedTier !== user.subscriptionTier && user.systemRole !== 'admin') {
        return jsonResponse(
          { error: 'Los planes de pago solo pueden activarse mediante suscripción, key o administración.' },
          403
        );
      }

      const nextTier: SubscriptionTier =
        user.systemRole === 'admin' && requestedTier ? requestedTier : user.subscriptionTier;

      const requestedRole: UserRoleMode =
        rawRole === 'docente' || rawRole === 'estudiante' || rawRole === 'entrenador'
          ? rawRole
          : user.roleMode;

      if (requestedRole === 'entrenador' && !getPlanCapabilities(nextTier).canUseCoachMode) {
        return jsonResponse(
          { error: 'El Modo Entrenador requiere tener Plan Entrenador o Plan PRO activo.' },
          403
        );
      }

      const effectiveRole = resolveEffectiveRoleMode(requestedRole, nextTier);

      await client.execute({
        sql: `UPDATE users SET subscription_tier = ?, role_mode = ?, updated_at = ? WHERE id = ?`,
        args: [nextTier, effectiveRole, new Date().toISOString(), user.id],
      });
      invalidateSessionCache({ userId: user.id });

      return jsonResponse({
        user: {
          ...user,
          subscriptionTier: nextTier,
          roleMode: effectiveRole,
        },
      });
    }

    // PATCH /api/auth/profile — Update signed-in user's public profile persisted in Turso
    if (pathname === '/api/auth/profile' && method === 'PATCH') {
      const body = await readJsonBody(request);
      const nextName = String(body.name ?? user.name).trim().slice(0, 80);
      if (nextName.length < 2) {
        return jsonResponse({ error: 'Ingresa un nombre válido de al menos 2 caracteres.' }, 400);
      }

      let nextHandle = user.handle;
      if (typeof body.handle === 'string' && body.handle.trim()) {
        if (!isValidPublicHandle(body.handle)) {
          return jsonResponse(
            { error: 'El usuario público debe tener entre 3 y 32 caracteres (letras, números, punto o guion).' },
            400
          );
        }
        const formatted = formatPublicHandle(body.handle);
        const collision = await client.execute({
          sql: 'SELECT id FROM users WHERE LOWER(handle) = LOWER(?) AND id != ? LIMIT 1',
          args: [formatted, user.id],
        });
        if (collision.rows.length > 0) {
          return jsonResponse({ error: 'Ese usuario público ya está ocupado por otra cuenta.' }, 409);
        }
        nextHandle = formatted;
      }

      const roleTitle = String(body.roleTitle ?? user.roleTitle).trim().slice(0, 90);
      const institution = String(body.institution ?? user.institution).trim().slice(0, 120);
      const institutionSubtitle = String(body.institutionSubtitle ?? user.institutionSubtitle ?? '')
        .trim()
        .slice(0, 120);
      const city = String(body.city ?? user.city).trim().slice(0, 80);
      const specialty = String(body.specialty ?? user.specialty).trim().slice(0, 140);
      const bio = String(body.bio ?? user.bio).trim().slice(0, 320);
      const rawColor = String(body.avatarColor ?? user.avatarColor);
      const avatarColor = ALLOWED_AVATAR_COLORS.has(rawColor) ? rawColor : user.avatarColor;
      const rawAccent = String(body.institutionAccentColor ?? user.institutionAccentColor ?? '#C7FF2E').trim();
      const institutionAccentColor = /^#[0-9a-fA-F]{6}$/.test(rawAccent) ? rawAccent : '#C7FF2E';

      let avatarUrl: string | null = user.avatarUrl ?? null;
      if (body.avatarUrl !== undefined) {
        if (body.avatarUrl === null || body.avatarUrl === '') {
          avatarUrl = null;
        } else if (
          typeof body.avatarUrl === 'string' &&
          isValidSafeImageDataUrl(body.avatarUrl, MAX_AVATAR_DATA_URL_BYTES)
        ) {
          avatarUrl = body.avatarUrl;
        } else {
          return jsonResponse(
            { error: 'La fotografía de perfil debe ser una imagen JPG, PNG o WebP válida y liviana.' },
            400
          );
        }
      }

      let institutionLogoUrl: string | null = user.institutionLogoUrl ?? null;
      if (body.institutionLogoUrl !== undefined) {
        if (body.institutionLogoUrl === null || body.institutionLogoUrl === '') {
          institutionLogoUrl = null;
        } else if (
          typeof body.institutionLogoUrl === 'string' &&
          isValidSafeImageDataUrl(body.institutionLogoUrl, MAX_LOGO_DATA_URL_BYTES)
        ) {
          institutionLogoUrl = body.institutionLogoUrl;
        } else {
          return jsonResponse(
            { error: 'La insignia institucional debe ser una imagen JPG, PNG o WebP válida y liviana.' },
            400
          );
        }
      }

      const avatarInitials = deriveInitialsFromName(nextName, user.email);
      const now = new Date().toISOString();

      await client.execute({
        sql: `UPDATE users
              SET name = ?, handle = ?, role_title = ?, institution = ?, institution_subtitle = ?,
                  city = ?, specialty = ?, bio = ?, avatar_initials = ?, avatar_color = ?,
                  avatar_url = ?, institution_logo_url = ?, institution_accent_color = ?, updated_at = ?
              WHERE id = ?`,
        args: [
          nextName,
          nextHandle,
          roleTitle,
          institution,
          institutionSubtitle,
          city,
          specialty,
          bio,
          avatarInitials,
          avatarColor,
          avatarUrl,
          institutionLogoUrl,
          institutionAccentColor,
          now,
          user.id,
        ],
      });

      invalidateSessionCache({ userId: user.id });
      const updatedRes = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [user.id],
      });
      return jsonResponse({
        user: mapUserRow(updatedRes.rows[0] as unknown as Record<string, unknown>),
      });
    }

    // PATCH /api/auth/complete-profile — Save optional post-registration profile onboarding & tailored Beta offer
    if (pathname === '/api/auth/complete-profile' && method === 'PATCH') {
      const body = await readJsonBody(request);
      const skip = Boolean(body.skip);
      const now = new Date().toISOString();

      if (skip) {
        await client.execute({
          sql: `UPDATE users SET profile_completed = 1, updated_at = ? WHERE id = ?`,
          args: [now, user.id],
        });
        invalidateSessionCache({ userId: user.id });
        const skippedRes = await client.execute({
          sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
          args: [user.id],
        });
        return jsonResponse({
          user: mapUserRow(skippedRes.rows[0] as unknown as Record<string, unknown>),
        });
      }

      const profileContexts = sanitizeProfileContexts(body.profileContexts);
      const age = sanitizeOptionalAge(body.age);
      const workContext = sanitizeWorkContext(body.workContext);
      const clientVolume = sanitizeClientVolume(body.clientVolume);
      const interests = sanitizeInterests(body.interests);
      const institution = String(body.institution ?? user.institution ?? '').trim().slice(0, 120);
      const city = String(body.city ?? user.city ?? '').trim().slice(0, 80);
      const specialty = String(body.specialty ?? user.specialty ?? '').trim().slice(0, 140);
      const bio = String(body.bio ?? user.bio ?? '').trim().slice(0, 320);
      const rawColor = String(body.avatarColor ?? user.avatarColor);
      const avatarColor = ALLOWED_AVATAR_COLORS.has(rawColor) ? rawColor : user.avatarColor;

      let avatarUrl: string | null = user.avatarUrl ?? null;
      if (body.avatarUrl !== undefined) {
        if (body.avatarUrl === null || body.avatarUrl === '') {
          avatarUrl = null;
        } else if (
          typeof body.avatarUrl === 'string' &&
          isValidSafeImageDataUrl(body.avatarUrl, MAX_AVATAR_DATA_URL_BYTES)
        ) {
          avatarUrl = body.avatarUrl;
        } else {
          return jsonResponse(
            { error: 'La fotografía de perfil debe ser una imagen JPG, PNG o WebP válida y liviana.' },
            400
          );
        }
      }

      const desiredRole = resolveInitialRoleFromContexts(profileContexts);
      const effectiveRole = resolveEffectiveRoleMode(desiredRole, user.subscriptionTier);
      const roleTitle =
        profileContexts.length > 0
          ? profileContexts
              .map((ctx) =>
                ctx === 'estudiante'
                  ? 'Estudiante Pedagogía EF'
                  : ctx === 'entrenador'
                  ? 'Entrenador Deportivo'
                  : 'Profesor de Educación Física'
              )
              .join(' · ')
              .slice(0, 90)
          : user.roleTitle;

      const personalizedOffer = resolvePersonalizedOffer({
        profileContexts,
        workContext,
        interests,
      });

      await client.execute({
        sql: `UPDATE users
              SET role_mode = ?,
                  role_title = ?,
                  institution = ?,
                  city = ?,
                  specialty = ?,
                  bio = ?,
                  avatar_color = ?,
                  avatar_url = ?,
                  profile_completed = 1,
                  profile_contexts_json = ?,
                  age = ?,
                  work_context = ?,
                  client_volume = ?,
                  interests_json = ?,
                  personalized_offer = ?,
                  updated_at = ?
              WHERE id = ?`,
        args: [
          effectiveRole,
          roleTitle,
          institution,
          city,
          specialty,
          bio,
          avatarColor,
          avatarUrl,
          JSON.stringify(profileContexts),
          age,
          workContext,
          clientVolume,
          JSON.stringify(interests),
          personalizedOffer,
          now,
          user.id,
        ],
      });

      invalidateSessionCache({ userId: user.id });
      void recordAnalyticsEvent(client, {
        userId: user.id,
        eventName: 'profile_onboarding_completed',
        meta: {
          contexts: profileContexts,
          workContext,
          personalizedOffer,
        },
      });

      const updatedRes = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [user.id],
      });
      return jsonResponse({
        user: mapUserRow(updatedRes.rows[0] as unknown as Record<string, unknown>),
      });
    }

    // ADMIN ROUTES
    if (pathname === '/api/auth/admin/users' && method === 'GET') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Acceso restringido solo a cuentas administradoras.' }, 403);
      }
      const result = await client.execute({
        sql: `SELECT u.id, u.email, u.name, u.handle, u.system_role, u.role_mode,
                     u.subscription_tier, u.subscription_status, u.subscription_renews_at,
                     u.subscription_auto_renew, u.must_change_password, u.created_at,
                     COUNT(p.id) AS plans_count
              FROM users u
              LEFT JOIN lesson_plans p ON p.user_id = u.id
              GROUP BY u.id
              ORDER BY u.created_at DESC`,
        args: [],
      });

      const users = result.rows.map((r) => ({
        id: String(r.id),
        email: String(r.email),
        name: String(r.name),
        handle: String(r.handle),
        systemRole: r.system_role === 'admin' ? 'admin' : 'user',
        roleMode: String(r.role_mode || 'docente'),
        subscriptionTier: String(r.subscription_tier || 'free'),
        subscriptionStatus: String(r.subscription_status || 'none'),
        subscriptionRenewsAt: r.subscription_renews_at ? String(r.subscription_renews_at) : null,
        subscriptionAutoRenew: Number(r.subscription_auto_renew || 0) === 1,
        mustChangePassword: Number(r.must_change_password) === 1,
        plansCount: Number(r.plans_count || 0),
        createdAt: String(r.created_at),
      }));

      return jsonResponse({ users, storageEngine: ctx.storageEngine });
    }

    const adminPatchMatch = pathname.match(/^\/api\/auth\/admin\/users\/([^/]+)$/);
    if (adminPatchMatch && method === 'PATCH') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Acceso restringido solo a cuentas administradoras.' }, 403);
      }
      const targetId = decodeURIComponent(adminPatchMatch[1]).trim();
      const body = await readJsonBody(request);
      const validTier =
        body.subscriptionTier === 'free' ||
        body.subscriptionTier === 'plus' ||
        body.subscriptionTier === 'coach' ||
        body.subscriptionTier === 'pro'
          ? (body.subscriptionTier as SubscriptionTier)
          : null;
      const validRole =
        body.roleMode === 'docente' ||
        body.roleMode === 'estudiante' ||
        body.roleMode === 'entrenador'
          ? (body.roleMode as UserRoleMode)
          : null;

      if (!validTier && !validRole) {
        return jsonResponse({ error: 'Especifica un plan o modo válido.' }, 400);
      }

      const existing = await client.execute({
        sql: 'SELECT subscription_tier, role_mode FROM users WHERE id = ? LIMIT 1',
        args: [targetId],
      });
      if (existing.rows.length === 0) {
        return jsonResponse({ error: 'Usuario no encontrado.' }, 404);
      }

      const nextTier = (validTier ?? existing.rows[0].subscription_tier) as SubscriptionTier;
      const nextRole = resolveEffectiveRoleMode(
        (validRole ?? existing.rows[0].role_mode) as UserRoleMode,
        nextTier
      );

      const now = new Date().toISOString();
      if (validTier) {
        const nextSubStatus: SubscriptionStatus = nextTier === 'free' ? 'none' : 'active';
        const nextSubProvider: SubscriptionProvider | null = nextTier === 'free' ? null : 'admin';
        if (nextTier === 'free') {
          const mpToken = getConfiguredMercadoPagoToken(ctx.env);
          const preRes = await client.execute({
            sql: 'SELECT subscription_preapproval_id FROM users WHERE id = ? LIMIT 1',
            args: [targetId],
          });
          const preId = preRes.rows[0]?.subscription_preapproval_id
            ? String(preRes.rows[0].subscription_preapproval_id)
            : null;
          if (mpToken && preId) {
            await cancelMercadoPagoPreapproval(mpToken, preId).catch(() => false);
          }
        }
        await client.execute({
          sql: `UPDATE users
                SET subscription_tier = ?,
                    role_mode = ?,
                    subscription_status = ?,
                    subscription_provider = ?,
                    subscription_preapproval_id = CASE WHEN ? = 'free' THEN NULL ELSE subscription_preapproval_id END,
                    subscription_renews_at = NULL,
                    subscription_auto_renew = 0,
                    updated_at = ?
                WHERE id = ?`,
          args: [nextTier, nextRole, nextSubStatus, nextSubProvider, nextTier, now, targetId],
        });
      } else {
        await client.execute({
          sql: 'UPDATE users SET role_mode = ?, updated_at = ? WHERE id = ?',
          args: [nextRole, now, targetId],
        });
      }

      invalidateSessionCache({ userId: targetId });
      return jsonResponse({ ok: true, id: targetId, subscriptionTier: nextTier, roleMode: nextRole });
    }

    if (adminPatchMatch && method === 'DELETE') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Acceso restringido solo a cuentas administradoras.' }, 403);
      }
      const targetId = decodeURIComponent(adminPatchMatch[1]).trim();
      if (!targetId || targetId === user.id) {
        return jsonResponse({ error: 'No puedes eliminar tu propia cuenta administradora.' }, 400);
      }
      const existing = await client.execute({
        sql: 'SELECT id, email, system_role, subscription_preapproval_id FROM users WHERE id = ? LIMIT 1',
        args: [targetId],
      });
      if (existing.rows.length === 0) {
        return jsonResponse({ error: 'Usuario no encontrado.' }, 404);
      }
      const targetEmail = normalizeEmail(String(existing.rows[0].email || ''));
      if (String(existing.rows[0].system_role) === 'admin' || targetEmail === ADMIN_EMAIL) {
        return jsonResponse({ error: 'La cuenta administradora principal no se puede eliminar.' }, 403);
      }
      const mpToken = getConfiguredMercadoPagoToken(ctx.env);
      const preId = existing.rows[0].subscription_preapproval_id
        ? String(existing.rows[0].subscription_preapproval_id)
        : null;
      if (mpToken && preId) {
        await cancelMercadoPagoPreapproval(mpToken, preId).catch(() => false);
      }
      await deleteUserAndRelatedData(client, targetId);
      invalidateSessionCache({ userId: targetId });
      return jsonResponse({ ok: true, id: targetId });
    }

    if (pathname === '/api/auth/admin/users/cleanup-test' && method === 'POST') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Acceso restringido solo a cuentas administradoras.' }, 403);
      }
      const result = await purgeTestAccounts(client);
      return jsonResponse({ ok: true, ...result });
    }

    // 3A-2. PAYMENTS & MONTHLY/ANNUAL SUBSCRIPTIONS ROUTES
    if (pathname === '/api/payments/config' && method === 'GET') {
      const mpEnabled = Boolean(getConfiguredMercadoPagoToken(ctx.env));
      return jsonResponse({
        mercadopagoEnabled: mpEnabled,
        recurringMonthlyEnabled: mpEnabled,
        bankTransferEnabled: true,
        bankInstructions: getConfiguredBankInstructions(ctx.env),
        launchPricing: {
          plus: BASE_MONTHLY_PRICE_CLP.plus,
          coach: BASE_MONTHLY_PRICE_CLP.coach,
          pro: BASE_MONTHLY_PRICE_CLP.pro,
          regularPlus: REGULAR_MONTHLY_PRICE_CLP.plus,
          regularCoach: REGULAR_MONTHLY_PRICE_CLP.coach,
          regularPro: REGULAR_MONTHLY_PRICE_CLP.pro,
          promo3mPlus: PROMO_3M_LAUNCH_PRICE_CLP.plus,
          promo3mCoach: PROMO_3M_LAUNCH_PRICE_CLP.coach,
          promo3mPro: PROMO_3M_LAUNCH_PRICE_CLP.pro,
        },
      });
    }

    if (pathname === '/api/payments/my-orders' && method === 'GET') {
      const res = await client.execute({
        sql: `SELECT * FROM payment_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
        args: [user.id],
      });
      const orders = res.rows.map((r) =>
        mapPaymentOrderRow(r as unknown as Record<string, unknown>)
      );
      return jsonResponse({ orders });
    }

    if (pathname === '/api/payments/checkout' && method === 'POST') {
      if (!checkRateLimit(`checkout:${ctx.clientIp}:${user.id}`, 15)) {
        return jsonResponse(
          { error: 'Demasiados intentos de pago. Espera unos minutos e intenta nuevamente.' },
          429
        );
      }

      const body = await readJsonBody(request);
      const allowSameTierRenewal = Boolean(!user.subscriptionAutoRenew && user.subscriptionRenewsAt);
      const targetCheck = validateCheckoutTarget(user.subscriptionTier, body.targetTier, {
        allowSameTierRenewal,
      });
      if (!targetCheck.valid) {
        return jsonResponse({ error: targetCheck.reason }, 400);
      }
      const billingCycle: PaymentBillingCycle =
        body.billingCycle === 'quarterly_3m' ? 'quarterly_3m' : 'monthly';
      const billingMonths = billingCycle === 'quarterly_3m' ? 3 : 1;
      const billingMode: PaymentBillingMode =
        billingCycle === 'quarterly_3m' ? 'recurring_3m' : 'recurring_monthly';

      const accessToken = getConfiguredMercadoPagoToken(ctx.env);
      if (!accessToken) {
        return jsonResponse(
          {
            error:
              'La suscripción con Mercado Pago aún no tiene el secreto MERCADOPAGO_ACCESS_TOKEN configurado en el servidor. Puedes solicitar activación por transferencia bancaria o canjear una Key.',
            code: 'PROVIDER_NOT_CONFIGURED',
          },
          503
        );
      }

      const discount = await getBestUserDiscountForTier(client, user.id, targetCheck.targetTier);
      const quote = computeCheckoutQuote({
        targetTier: targetCheck.targetTier,
        billingCycle,
        promoDiscountPercent: discount?.discountPercent ?? 0,
        promoDiscountCode: discount?.code ?? null,
      });

      const orderId = `ord_${crypto.randomUUID()}`;
      const externalReference = `SUB-${targetCheck.targetTier.toUpperCase()}-${orderId.slice(4, 16).toUpperCase()}`;
      const origin = resolvePublicOrigin(request, ctx.env);
      const backUrl = `${origin}/app/planes?subscription_return=1&order_id=${encodeURIComponent(orderId)}`;

      const preapprovalPayload = buildMercadoPagoPreapprovalPayload({
        targetTier: targetCheck.targetTier,
        billingCycle,
        externalReference,
        payerEmail: user.email,
        monthlyAmountCLP: quote.finalAmountCLP,
        backUrl,
        promoDiscountPercent: quote.promoDiscountPercent,
      });

      const mpRes = await fetch('https://api.mercadopago.com/preapproval', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Idempotency-Key': orderId,
        },
        body: JSON.stringify(preapprovalPayload),
      });

      if (!mpRes.ok) {
        const mpErrText = await mpRes.text().catch(() => '');
        console.error('Mercado Pago /preapproval error:', mpRes.status, mpErrText.slice(0, 300));
        return jsonResponse(
          {
            error:
              'No se pudo iniciar la suscripción en Mercado Pago. Verifica las credenciales de producción o intenta por transferencia.',
          },
          502
        );
      }

      const mpData = (await mpRes.json()) as {
        id?: string;
        init_point?: string;
        sandbox_init_point?: string;
      };
      const checkoutUrl = String(mpData.init_point || mpData.sandbox_init_point || '').trim();
      if (!checkoutUrl || !checkoutUrl.startsWith('https://')) {
        return jsonResponse(
          { error: 'Mercado Pago no devolvió un enlace válido para autorizar la suscripción.' },
          502
        );
      }

      const now = new Date().toISOString();
      await client.execute({
        sql: `INSERT INTO payment_orders (
                id, user_id, target_tier, billing_months, billing_mode, base_amount_clp,
                discount_code, discount_percent, final_amount_clp, provider, status,
                external_reference, provider_preapproval_id, checkout_url,
                reference_note, payer_email, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'mercadopago', 'pending', ?, ?, ?, '', ?, ?, ?)`,
        args: [
          orderId,
          user.id,
          targetCheck.targetTier,
          billingMonths,
          billingMode,
          quote.basePeriodCLP,
          quote.promoDiscountCode,
          quote.promoDiscountPercent,
          quote.finalAmountCLP,
          externalReference,
          mpData.id ? String(mpData.id) : null,
          checkoutUrl,
          user.email,
          now,
          now,
        ],
      });

      await recordAnalyticsEvent(client, {
        userId: user.id,
        eventName: 'checkout_started',
        meta: { targetTier: targetCheck.targetTier, billingCycle },
      });

      const createdRes = await client.execute({
        sql: 'SELECT * FROM payment_orders WHERE id = ? LIMIT 1',
        args: [orderId],
      });
      const order = mapPaymentOrderRow(createdRes.rows[0] as unknown as Record<string, unknown>);
      return jsonResponse({ order, checkoutUrl }, 201);
    }

    if (pathname === '/api/payments/verify' && method === 'POST') {
      if (!checkRateLimit(`verify:${ctx.clientIp}:${user.id}`, 25)) {
        return jsonResponse({ error: 'Demasiadas verificaciones seguidas. Espera un momento.' }, 429);
      }
      const body = await readJsonBody(request);
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
      const preapprovalIdFromClient =
        typeof body.preapprovalId === 'string' ? body.preapprovalId.trim() : '';
      const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';

      if (!orderId) {
        return jsonResponse({ error: 'Falta el identificador de la orden de suscripción.' }, 400);
      }

      const orderRes = await client.execute({
        sql: 'SELECT * FROM payment_orders WHERE id = ? AND user_id = ? LIMIT 1',
        args: [orderId, user.id],
      });
      if (orderRes.rows.length === 0) {
        return jsonResponse({ error: 'Orden de suscripción no encontrada.' }, 404);
      }

      const orderRow = orderRes.rows[0] as unknown as Record<string, unknown>;
      let order = mapPaymentOrderRow(orderRow);

      if (order.status !== 'paid' && order.provider === 'mercadopago') {
        const accessToken = getConfiguredMercadoPagoToken(ctx.env);
        if (accessToken) {
          const targetPreapprovalId =
            order.providerPreapprovalId || preapprovalIdFromClient || '';
          if (
            order.billingMode === 'recurring_monthly' ||
            order.billingMode === 'recurring_3m' ||
            order.billingMode === 'recurring_annual' ||
            targetPreapprovalId
          ) {
            const preapproval = targetPreapprovalId
              ? await fetchMercadoPagoPreapprovalById(accessToken, targetPreapprovalId)
              : await searchMercadoPagoPreapprovalByReference(
                  accessToken,
                  order.externalReference
                );
            if (preapproval) {
              order = await reconcileOrderWithMercadoPagoPreapproval(
                client,
                orderRow,
                preapproval,
                accessToken,
                ctx.env
              );
            }
          } else {
            const mpPayment = paymentId
              ? await fetchMercadoPagoPaymentById(accessToken, paymentId)
              : await searchMercadoPagoPaymentByReference(accessToken, order.externalReference);
            if (mpPayment) {
              order = await reconcileOrderWithMercadoPago(client, orderRow, mpPayment, ctx.env);
            }
          }
        }
      }

      const freshUserRes = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [user.id],
      });
      const freshUser = mapUserRow(freshUserRes.rows[0] as unknown as Record<string, unknown>);

      const cycleText = order.billingMonths === 3 ? 'Pack 3 meses' : 'Suscripción mensual';
      const message =
        order.status === 'paid'
          ? `¡${cycleText} confirmada! Tu Plan ${order.targetTier.toUpperCase()} ya está activo.`
          : order.status === 'cancelled'
          ? 'La suscripción fue cancelada en Mercado Pago. Puedes iniciarla nuevamente cuando quieras.'
          : order.status === 'rejected'
          ? 'El cobro fue rechazado por el medio de pago. Puedes intentarlo nuevamente.'
          : order.status === 'awaiting_review'
          ? 'Tu solicitud de transferencia está en revisión por administración.'
          : 'La autorización de la suscripción aún figura pendiente en Mercado Pago.';

      return jsonResponse({ order, user: freshUser, message });
    }

    if (pathname === '/api/payments/subscription/cancel' && method === 'POST') {
      const userRes = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [user.id],
      });
      if (userRes.rows.length === 0) {
        return jsonResponse({ error: 'Cuenta no encontrada.' }, 404);
      }

      const uRow = userRes.rows[0] as unknown as Record<string, unknown>;
      const preapprovalId = uRow.subscription_preapproval_id
        ? String(uRow.subscription_preapproval_id)
        : null;
      const autoRenew = Number(uRow.subscription_auto_renew || 0) === 1;

      if (!autoRenew && !preapprovalId) {
        return jsonResponse(
          { error: 'Tu cuenta no tiene una renovación mensual automática activa para cancelar.' },
          400
        );
      }

      if (preapprovalId) {
        const accessToken = getConfiguredMercadoPagoToken(ctx.env);
        if (!accessToken) {
          return jsonResponse(
            {
              error:
                'No se pudo contactar a Mercado Pago para cancelar la suscripción. Contacta a administración.',
            },
            503
          );
        }
        const cancelledInMp = await cancelMercadoPagoPreapproval(accessToken, preapprovalId);
        if (!cancelledInMp) {
          return jsonResponse(
            {
              error:
                'Mercado Pago no pudo procesar la cancelación en este momento. Intenta nuevamente en unos segundos.',
            },
            502
          );
        }
      }

      const now = new Date().toISOString();
      const renewsAt = uRow.subscription_renews_at ? String(uRow.subscription_renews_at) : null;
      const isAdminUser = String(uRow.system_role || 'user') === 'admin';
      const keepAccessUntilPeriodEnd =
        isAdminUser || (Boolean(renewsAt) && !isSubscriptionExpired(renewsAt, now));
      const nextTier: SubscriptionTier = keepAccessUntilPeriodEnd
        ? (String(uRow.subscription_tier || 'free') as SubscriptionTier)
        : 'free';
      const nextRole = resolveEffectiveRoleMode(
        String(uRow.role_mode || 'docente') as UserRoleMode,
        nextTier
      );

      await client.execute({
        sql: `UPDATE users
              SET subscription_tier = ?,
                  role_mode = ?,
                  subscription_status = 'cancelled',
                  subscription_auto_renew = 0,
                  updated_at = ?
              WHERE id = ?`,
        args: [nextTier, nextRole, now, user.id],
      });
      invalidateSessionCache({ userId: user.id });

      const refreshedUserRes = await client.execute({
        sql: 'SELECT * FROM users WHERE id = ? LIMIT 1',
        args: [user.id],
      });
      const freshUser = mapUserRow(refreshedUserRes.rows[0] as unknown as Record<string, unknown>);

      return jsonResponse({
        ok: true,
        user: freshUser,
        message: keepAccessUntilPeriodEnd
          ? 'Renovación automática cancelada. Mantendrás tu plan activo hasta el cierre del ciclo mensual pagado.'
          : 'Tu suscripción mensual fue cancelada correctamente.',
      });
    }

    if (pathname === '/api/payments/transfer-request' && method === 'POST') {
      if (!checkRateLimit(`transfer:${ctx.clientIp}:${user.id}`, 10)) {
        return jsonResponse(
          { error: 'Demasiadas solicitudes seguidas. Intenta nuevamente en unos minutos.' },
          429
        );
      }

      const body = await readJsonBody(request);
      const targetCheck = validateCheckoutTarget(user.subscriptionTier, body.targetTier);
      if (!targetCheck.valid) {
        return jsonResponse({ error: targetCheck.reason }, 400);
      }

      const openDup = await client.execute({
        sql: `SELECT id FROM payment_orders
              WHERE user_id = ? AND target_tier = ? AND status = 'awaiting_review'
              LIMIT 1`,
        args: [user.id, targetCheck.targetTier],
      });
      if (openDup.rows.length > 0) {
        return jsonResponse(
          {
            error: `Ya tienes una solicitud de transferencia en revisión para el Plan ${targetCheck.targetTier.toUpperCase()}.`,
          },
          409
        );
      }

      const discount = await getBestUserDiscountForTier(client, user.id, targetCheck.targetTier);
      const billingCycle: PaymentBillingCycle =
        body.billingCycle === 'quarterly_3m' ? 'quarterly_3m' : 'monthly';
      const billingMonths = billingCycle === 'quarterly_3m' ? 3 : 1;
      const billingMode: PaymentBillingMode =
        billingCycle === 'quarterly_3m' ? 'manual_3m' : 'manual_monthly';

      const quote = computeCheckoutQuote({
        targetTier: targetCheck.targetTier,
        billingCycle,
        promoDiscountPercent: discount?.discountPercent ?? 0,
        promoDiscountCode: discount?.code ?? null,
      });

      const referenceNote = sanitizeTransferReferenceNote(body.referenceNote);
      const orderId = `ord_${crypto.randomUUID()}`;
      const externalReference = `TRF-${targetCheck.targetTier.toUpperCase()}-${orderId.slice(4, 14).toUpperCase()}`;
      const now = new Date().toISOString();

      await client.execute({
        sql: `INSERT INTO payment_orders (
                id, user_id, target_tier, billing_months, billing_mode, base_amount_clp,
                discount_code, discount_percent, final_amount_clp, provider, status,
                external_reference, reference_note, payer_email, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'bank_transfer', 'awaiting_review', ?, ?, ?, ?, ?)`,
        args: [
          orderId,
          user.id,
          targetCheck.targetTier,
          billingMonths,
          billingMode,
          quote.basePeriodCLP,
          quote.promoDiscountCode,
          quote.promoDiscountPercent,
          quote.finalAmountCLP,
          externalReference,
          referenceNote,
          user.email,
          now,
          now,
        ],
      });

      const createdRes = await client.execute({
        sql: 'SELECT * FROM payment_orders WHERE id = ? LIMIT 1',
        args: [orderId],
      });
      const order = mapPaymentOrderRow(createdRes.rows[0] as unknown as Record<string, unknown>);
      const periodText = billingCycle === 'quarterly_3m' ? '3 meses (Pack especial)' : '1 mes';
      return jsonResponse(
        {
          order,
          message: `Solicitud registrada (${externalReference}). En cuanto administración valide tu transferencia, se activará tu Plan ${targetCheck.targetTier.toUpperCase()} por ${periodText}.`,
        },
        201
      );
    }

    if (pathname === '/api/admin/payments' && method === 'GET') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede revisar los pagos.' }, 403);
      }
      const res = await client.execute({
        sql: `SELECT p.*, u.email AS user_email, u.name AS user_name
              FROM payment_orders p
              LEFT JOIN users u ON u.id = p.user_id
              ORDER BY p.created_at DESC
              LIMIT 200`,
        args: [],
      });
      const orders = res.rows.map((r) =>
        mapPaymentOrderRow(r as unknown as Record<string, unknown>)
      );
      return jsonResponse({
        orders,
        mercadopagoEnabled: Boolean(getConfiguredMercadoPagoToken(ctx.env)),
      });
    }

    const adminPaymentMatch = pathname.match(/^\/api\/admin\/payments\/([^/]+)$/);
    if (adminPaymentMatch && method === 'PATCH') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede aprobar o rechazar pagos.' }, 403);
      }
      const orderId = decodeURIComponent(adminPaymentMatch[1]).trim();
      const body = await readJsonBody(request);
      const action = body.action === 'approve' || body.action === 'reject' ? body.action : null;
      if (!action) {
        return jsonResponse({ error: 'Acción inválida. Usa approve o reject.' }, 400);
      }

      const existing = await client.execute({
        sql: `SELECT p.*, u.email AS user_email, u.name AS user_name, u.subscription_tier,
                     u.role_mode, u.subscription_renews_at
              FROM payment_orders p
              LEFT JOIN users u ON u.id = p.user_id
              WHERE p.id = ?
              LIMIT 1`,
        args: [orderId],
      });
      if (existing.rows.length === 0) {
        return jsonResponse({ error: 'Orden de pago no encontrada.' }, 404);
      }

      const row = existing.rows[0] as unknown as Record<string, unknown>;
      const now = new Date().toISOString();

      if (action === 'approve') {
        if (String(row.provider || '') !== 'bank_transfer') {
          return jsonResponse(
            { error: 'Solo se pueden aprobar manualmente solicitudes de transferencia bancaria.' },
            400
          );
        }
        if (String(row.status || '') !== 'awaiting_review') {
          return jsonResponse(
            { error: 'Esta solicitud ya fue procesada anteriormente.' },
            409
          );
        }
        const targetTier: PaidSubscriptionTier = normalizePaidTier(row.target_tier);
        const targetUserId = String(row.user_id);
        const currentTier = String(row.subscription_tier || 'free') as SubscriptionTier;
        const currentRole = String(row.role_mode || 'docente') as UserRoleMode;
        const currentRenewsAt = row.subscription_renews_at
          ? String(row.subscription_renews_at)
          : null;
        const billingMonths = Math.max(1, Number(row.billing_months || 1));

        // If renewing same tier with remaining future days, extend from current expiry; otherwise start from now
        const baseRenewalFrom =
          currentTier === targetTier &&
          currentRenewsAt &&
          !isSubscriptionExpired(currentRenewsAt, now)
            ? currentRenewsAt
            : now;
        const nextRenewalIso = computeNextMonthlyRenewalISO(baseRenewalFrom, billingMonths);

        const orderClaim = await client.execute({
          sql: `UPDATE payment_orders
                SET status = 'paid',
                    paid_at = COALESCE(paid_at, ?),
                    next_payment_date = ?,
                    updated_at = ?
                WHERE id = ? AND status = 'awaiting_review' AND provider = 'bank_transfer'`,
          args: [now, nextRenewalIso, now, orderId],
        });
        if (Number(orderClaim.rowsAffected || 0) === 0) {
          return jsonResponse({ error: 'Esta solicitud ya fue aprobada o rechazada.' }, 409);
        }

        if (canTierUpgradeTo(currentTier, targetTier) || currentTier === targetTier) {
          const nextRole = resolveEffectiveRoleMode(currentRole, targetTier);
          await client.execute({
            sql: `UPDATE users
                  SET subscription_tier = ?,
                      role_mode = ?,
                      subscription_status = 'active',
                      subscription_provider = 'bank_transfer',
                      subscription_renews_at = ?,
                      subscription_auto_renew = 0,
                      updated_at = ?
                  WHERE id = ?`,
            args: [targetTier, nextRole, nextRenewalIso, now, targetUserId],
          });
        }

        await markDiscountRedemptionConsumed(
          client,
          targetUserId,
          row.discount_code ? String(row.discount_code) : null,
          orderId
        );
        await recordPaymentLedgerEntry(client, {
          orderId,
          userId: targetUserId,
          provider: 'bank_transfer',
          providerEventId: orderId,
          targetTier,
          amountCLP: Number(row.final_amount_clp || 0),
          status: 'paid',
        });
        invalidateSessionCache({ userId: targetUserId });
      } else {
        await client.execute({
          sql: `UPDATE payment_orders SET status = 'rejected', updated_at = ? WHERE id = ? AND status = 'awaiting_review'`,
          args: [now, orderId],
        });
      }

      const refreshed = await client.execute({
        sql: `SELECT p.*, u.email AS user_email, u.name AS user_name
              FROM payment_orders p
              LEFT JOIN users u ON u.id = p.user_id
              WHERE p.id = ?
              LIMIT 1`,
        args: [orderId],
      });
      const updatedOrder = mapPaymentOrderRow(
        refreshed.rows[0] as unknown as Record<string, unknown>
      );
      const periodLabel =
        updatedOrder.billingMonths >= 12
          ? `${updatedOrder.billingMonths} meses`
          : updatedOrder.billingMonths > 1
          ? `${updatedOrder.billingMonths} meses`
          : '1 mes';
      if (action === 'approve' && updatedOrder.userEmail) {
        await recordAnalyticsEvent(client, {
          userId: updatedOrder.userId,
          eventName: 'subscription_activated',
          meta: { targetTier: updatedOrder.targetTier, provider: 'bank_transfer' },
        });
        await sendPaymentReceiptEmailAsync(ctx.env, {
          to: updatedOrder.userEmail,
          name: updatedOrder.userName || 'Docente',
          tier: updatedOrder.targetTier,
          amountCLP: updatedOrder.finalAmountCLP,
          billingLabel: `Transferencia bancaria (${periodLabel})`,
        }).catch(() => {});
      }
      return jsonResponse({
        ok: true,
        order: updatedOrder,
        message:
          action === 'approve'
            ? `Pago aprobado y Plan ${updatedOrder.targetTier.toUpperCase()} activado por ${periodLabel}.`
            : 'Solicitud de pago marcada como rechazada.',
      });
    }

    // 3B. ADMIN PROMO / ACTIVATION KEYS (STRICTLY ADMIN-ONLY GENERATION & MANAGEMENT)
    if (pathname === '/api/admin/codes' && method === 'GET') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede gestionar códigos y keys.' }, 403);
      }
      const res = await client.execute({
        sql: `SELECT c.id, c.code, c.kind, c.target_tier, c.discount_percent,
                     c.duration_months, c.max_uses, c.uses_count, c.is_active, c.expires_at,
                     c.note, c.created_at, u.email AS created_by_email
              FROM promo_codes c
              LEFT JOIN users u ON u.id = c.created_by_id
              ORDER BY c.created_at DESC
              LIMIT 200`,
        args: [],
      });

      const codes: AdminPromoCode[] = res.rows.map((r) => ({
        id: String(r.id),
        code: String(r.code),
        kind: r.kind === 'discount' ? 'discount' : 'activate_plan',
        targetTier: normalizePaidTier(r.target_tier),
        discountPercent:
          r.discount_percent === null || r.discount_percent === undefined
            ? null
            : Number(r.discount_percent),
        durationMonths:
          r.duration_months === null || r.duration_months === undefined
            ? null
            : Number(r.duration_months),
        maxUses: Number(r.max_uses || 1),
        usesCount: Number(r.uses_count || 0),
        isActive: Number(r.is_active) === 1,
        expiresAt: r.expires_at ? String(r.expires_at) : null,
        note: String(r.note || ''),
        createdByEmail: String(r.created_by_email || user.email),
        createdAt: String(r.created_at),
      }));

      return jsonResponse({ codes });
    }

    if (pathname === '/api/admin/codes' && method === 'POST') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede generar keys.' }, 403);
      }
      const body = await readJsonBody(request);
      const parsed = validateCreatePromoCodeInput({
        kind: body.kind,
        targetTier: body.targetTier,
        discountPercent: body.discountPercent,
        durationMonths: body.durationMonths,
        maxUses: body.maxUses,
        expiresAt: body.expiresAt,
        customCode: body.customCode,
        note: body.note,
      });
      if (!parsed.valid) {
        return jsonResponse({ error: parsed.reason }, 400);
      }

      const {
        kind,
        targetTier,
        discountPercent,
        durationMonths,
        maxUses,
        expiresAt,
        customCode,
        note,
      } = parsed.data;

      let finalCode = customCode;
      if (finalCode) {
        const dup = await client.execute({
          sql: 'SELECT id FROM promo_codes WHERE code = ? LIMIT 1',
          args: [finalCode],
        });
        if (dup.rows.length > 0) {
          return jsonResponse({ error: 'Ese código ya existe. Elige otro o genera uno automático.' }, 409);
        }
      } else {
        for (let attempt = 0; attempt < 6; attempt++) {
          const candidate = formatRandomKeyFromBytes(kind, targetTier, crypto.randomBytes(12));
          const dup = await client.execute({
            sql: 'SELECT id FROM promo_codes WHERE code = ? LIMIT 1',
            args: [candidate],
          });
          if (dup.rows.length === 0) {
            finalCode = candidate;
            break;
          }
        }
      }

      if (!finalCode) {
        return jsonResponse({ error: 'No se pudo generar un código único. Intenta nuevamente.' }, 500);
      }

      const id = `key_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      await client.execute({
        sql: `INSERT INTO promo_codes (
                id, code, kind, target_tier, discount_percent, duration_months,
                max_uses, uses_count, is_active, expires_at,
                note, created_by_id, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?)`,
        args: [
          id,
          finalCode,
          kind,
          targetTier,
          discountPercent,
          durationMonths,
          maxUses,
          expiresAt,
          note,
          user.id,
          now,
        ],
      });

      const created: AdminPromoCode = {
        id,
        code: finalCode,
        kind,
        targetTier,
        discountPercent,
        durationMonths,
        maxUses,
        usesCount: 0,
        isActive: true,
        expiresAt,
        note,
        createdByEmail: user.email,
        createdAt: now,
      };
      return jsonResponse({ code: created }, 201);
    }

    const adminCodeMatch = pathname.match(/^\/api\/admin\/codes\/([^/]+)$/);
    if (adminCodeMatch && method === 'PATCH') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede modificar keys.' }, 403);
      }
      const codeId = decodeURIComponent(adminCodeMatch[1]).trim();
      const body = await readJsonBody(request);
      if (typeof body.isActive !== 'boolean') {
        return jsonResponse({ error: 'Indica un estado válido (isActive).' }, 400);
      }
      const res = await client.execute({
        sql: 'UPDATE promo_codes SET is_active = ? WHERE id = ?',
        args: [body.isActive ? 1 : 0, codeId],
      });
      if (res.rowsAffected === 0) {
        return jsonResponse({ error: 'Código no encontrado.' }, 404);
      }
      return jsonResponse({ ok: true, id: codeId, isActive: body.isActive });
    }

    if (adminCodeMatch && method === 'DELETE') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede eliminar keys.' }, 403);
      }
      const codeId = decodeURIComponent(adminCodeMatch[1]).trim();
      await client.batch(
        [
          { sql: 'DELETE FROM code_redemptions WHERE code_id = ?', args: [codeId] },
          { sql: 'DELETE FROM promo_codes WHERE id = ?', args: [codeId] },
        ],
        'write'
      );
      return jsonResponse({ ok: true, id: codeId });
    }

    // 3C. USER CODE REDEMPTION & ACTIVE BENEFITS
    if (pathname === '/api/codes/my-benefits' && method === 'GET') {
      const res = await client.execute({
        sql: `SELECT r.id, c.code, r.kind, r.target_tier, r.discount_percent,
                     COALESCE(r.duration_months, c.duration_months) AS duration_months,
                     r.redeemed_at
              FROM code_redemptions r
              JOIN promo_codes c ON c.id = r.code_id
              WHERE r.user_id = ?
              ORDER BY r.redeemed_at DESC`,
        args: [user.id],
      });

      const benefits: UserRedeemedBenefit[] = res.rows.map((r) => ({
        id: String(r.id),
        code: String(r.code),
        kind: r.kind === 'discount' ? 'discount' : 'activate_plan',
        targetTier: normalizePaidTier(r.target_tier),
        discountPercent:
          r.discount_percent === null || r.discount_percent === undefined
            ? null
            : Number(r.discount_percent),
        durationMonths:
          r.duration_months === null || r.duration_months === undefined
            ? null
            : Number(r.duration_months),
        redeemedAt: String(r.redeemed_at),
      }));

      return jsonResponse({ benefits });
    }

    if (pathname === '/api/codes/redeem' && method === 'POST') {
      if (!checkRateLimit(`redeem:${ctx.clientIp}:${user.id}`)) {
        return jsonResponse(
          { error: 'Demasiados intentos de canje. Espera unos minutos e intenta de nuevo.' },
          429
        );
      }

      const body = await readJsonBody(request);
      const rawCode = typeof body.code === 'string' ? body.code : '';
      const normalized = normalizePromoCode(rawCode);
      if (!isValidPromoCodeFormat(normalized)) {
        return jsonResponse({ error: 'Ingresa un código válido (ej. PE-PLUS-XXXX-XXXX).' }, 400);
      }

      const lookup = await client.execute({
        sql: `SELECT id, code, kind, target_tier, discount_percent, duration_months,
                     max_uses, uses_count, is_active, expires_at
              FROM promo_codes
              WHERE code = ?
              LIMIT 1`,
        args: [normalized],
      });

      if (lookup.rows.length === 0) {
        return jsonResponse({ error: 'El código ingresado no existe o no es válido.' }, 404);
      }

      const row = lookup.rows[0];
      const codeId = String(row.id);
      const codeStr = String(row.code);
      const kind: PromoCodeKind = row.kind === 'discount' ? 'discount' : 'activate_plan';
      const targetTier: PaidSubscriptionTier = normalizePaidTier(row.target_tier);
      const discountPercent =
        row.discount_percent === null || row.discount_percent === undefined
          ? null
          : Number(row.discount_percent);
      const durationMonths =
        row.duration_months === null || row.duration_months === undefined
          ? null
          : Number(row.duration_months);
      const maxUses = Number(row.max_uses || 1);
      const usesCount = Number(row.uses_count || 0);
      const isActive = Number(row.is_active) === 1;
      const expiresAt = row.expires_at ? String(row.expires_at) : null;

      if (!isActive) {
        return jsonResponse({ error: 'Este código fue desactivado por administración.' }, 400);
      }

      const todayISO = new Date().toISOString().slice(0, 10);
      if (isPromoCodeExpired(expiresAt, todayISO)) {
        return jsonResponse({ error: 'Este código ya venció y no puede ser canjeado.' }, 400);
      }

      if (usesCount >= maxUses) {
        return jsonResponse({ error: 'Este código ya alcanzó su límite máximo de usos.' }, 409);
      }

      const alreadyUsed = await client.execute({
        sql: 'SELECT id FROM code_redemptions WHERE code_id = ? AND user_id = ? LIMIT 1',
        args: [codeId, user.id],
      });
      if (alreadyUsed.rows.length > 0) {
        return jsonResponse({ error: 'Ya canjeaste este código anteriormente en tu cuenta.' }, 409);
      }

      if (
        kind === 'activate_plan' &&
        !canRedeemActivationKey({
          currentTier: user.subscriptionTier,
          currentRenewsAt: user.subscriptionRenewsAt,
          targetTier,
          durationMonths,
        })
      ) {
        return jsonResponse(
          {
            error:
              user.subscriptionTier === 'pro'
                ? 'Tu cuenta ya tiene el Plan PRO activo sin vencimiento.'
                : 'Tu cuenta ya tiene este plan activo sin vencimiento.',
          },
          400
        );
      }

      const now = new Date().toISOString();
      const todayIso = now.slice(0, 10);
      const redemptionId = `red_${crypto.randomUUID()}`;

      // Insert redemption first (protected by UNIQUE(code_id, user_id)) before claiming a slot
      try {
        await client.execute({
          sql: `INSERT INTO code_redemptions (
                  id, code_id, user_id, kind, target_tier, discount_percent, duration_months, redeemed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            redemptionId,
            codeId,
            user.id,
            kind,
            targetTier,
            discountPercent,
            kind === 'activate_plan' ? durationMonths : null,
            now,
          ],
        });
      } catch {
        return jsonResponse({ error: 'Ya canjeaste este código anteriormente en tu cuenta.' }, 409);
      }

      // Atomic conditional increment with expiration check prevents concurrent over-redemption
      const claimRes = await client.execute({
        sql: `UPDATE promo_codes
              SET uses_count = uses_count + 1
              WHERE id = ? AND is_active = 1 AND uses_count < max_uses
                AND (expires_at IS NULL OR expires_at >= ?)`,
        args: [codeId, todayIso],
      });
      if (claimRes.rowsAffected === 0) {
        await client.execute({
          sql: 'DELETE FROM code_redemptions WHERE id = ?',
          args: [redemptionId],
        });
        return jsonResponse({ error: 'Este código venció o ya no tiene usos disponibles.' }, 409);
      }

      let nextTier: SubscriptionTier = user.subscriptionTier;
      let nextRole: UserRoleMode = user.roleMode;
      let nextRenewsAt: string | null = user.subscriptionRenewsAt ?? null;

      if (kind === 'activate_plan') {
        const mpToken = getConfiguredMercadoPagoToken(ctx.env);
        const preRes = await client.execute({
          sql: 'SELECT subscription_preapproval_id FROM users WHERE id = ? LIMIT 1',
          args: [user.id],
        });
        const existingPreId = preRes.rows[0]?.subscription_preapproval_id
          ? String(preRes.rows[0].subscription_preapproval_id)
          : null;
        if (mpToken && existingPreId) {
          await cancelMercadoPagoPreapproval(mpToken, existingPreId).catch(() => false);
        }

        nextTier = targetTier;
        nextRole = resolveEffectiveRoleMode(user.roleMode, nextTier);
        if (durationMonths && durationMonths > 0) {
          const baseFrom =
            user.subscriptionTier === targetTier &&
            user.subscriptionRenewsAt &&
            !isSubscriptionExpired(user.subscriptionRenewsAt, now)
              ? user.subscriptionRenewsAt
              : now;
          nextRenewsAt = computeNextMonthlyRenewalISO(baseFrom, durationMonths);
        } else {
          nextRenewsAt = null;
        }

        await client.execute({
          sql: `UPDATE users
                SET subscription_tier = ?,
                    role_mode = ?,
                    subscription_status = 'active',
                    subscription_provider = 'promo_key',
                    subscription_preapproval_id = NULL,
                    subscription_renews_at = ?,
                    subscription_auto_renew = 0,
                    updated_at = ?
                WHERE id = ?`,
          args: [nextTier, nextRole, nextRenewsAt, now, user.id],
        });
        invalidateSessionCache({ userId: user.id });
      }

      const benefit: UserRedeemedBenefit = {
        id: redemptionId,
        code: codeStr,
        kind,
        targetTier,
        discountPercent,
        durationMonths,
        redeemedAt: now,
      };

      const updatedUser: AuthUser =
        kind === 'activate_plan'
          ? {
              ...user,
              subscriptionTier: nextTier,
              roleMode: nextRole,
              subscriptionStatus: 'active',
              subscriptionProvider: 'promo_key',
              subscriptionRenewsAt: nextRenewsAt,
              subscriptionAutoRenew: false,
            }
          : {
              ...user,
              subscriptionTier: nextTier,
              roleMode: nextRole,
            };

      const planLabel =
        targetTier === 'pro' ? 'PRO' : targetTier === 'coach' ? 'ENTRENADOR' : 'PLUS';
      const durationText =
        durationMonths && durationMonths > 0
          ? ` por ${formatPromoDurationLabel(durationMonths)}`
          : '';
      const message =
        kind === 'activate_plan'
          ? `¡Código canjeado! Activaste el Plan ${planLabel}${durationText} en tu cuenta.`
          : `¡Descuento aplicado! Obtuviste ${discountPercent}% de descuento para el Plan ${planLabel}.`;

      return jsonResponse({ ok: true, message, benefit, user: updatedUser }, 200);
    }

    // 3D. USER FEEDBACK & BUG REPORTS
    if (pathname === '/api/feedback' && method === 'POST') {
      if (!checkRateLimit(`feedback:${ctx.clientIp}:${user.id}`)) {
        return jsonResponse(
          { error: 'Enviaste demasiados reportes en poco tiempo. Espera unos minutos.' },
          429
        );
      }
      const body = await readJsonBody(request);
      const parsed = validateCreateFeedbackInput({
        category: body.category,
        section: body.section,
        subject: body.subject,
        description: body.description,
        pagePath: body.pagePath,
      });
      if (!parsed.valid) {
        return jsonResponse({ error: parsed.reason }, 400);
      }

      const id = `fb_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const { category, section, subject, description, pagePath } = parsed.data;

      await client.execute({
        sql: `INSERT INTO user_feedback (
                id, user_id, user_name, user_email, category, section,
                subject, description, page_path, status, admin_note, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'nuevo', '', ?, ?)`,
        args: [
          id,
          user.id,
          user.name,
          user.email,
          category,
          section,
          subject,
          description,
          pagePath,
          now,
          now,
        ],
      });

      const item: UserFeedbackItem = {
        id,
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        category,
        section,
        subject,
        description,
        pagePath,
        status: 'nuevo',
        adminNote: '',
        createdAt: now,
        updatedAt: now,
      };
      return jsonResponse({ ok: true, item }, 201);
    }

    if (pathname === '/api/feedback/mine' && method === 'GET') {
      const res = await client.execute({
        sql: `SELECT id, user_id, user_name, user_email, category, section,
                     subject, description, page_path, status, admin_note, created_at, updated_at
              FROM user_feedback
              WHERE user_id = ?
              ORDER BY created_at DESC
              LIMIT 50`,
        args: [user.id],
      });

      const items: UserFeedbackItem[] = res.rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        userName: String(r.user_name || ''),
        userEmail: String(r.user_email || ''),
        category: (r.category === 'error' ? 'error' : 'sugerencia') as UserFeedbackCategory,
        section: String(r.section || 'Otro / General'),
        subject: String(r.subject || ''),
        description: String(r.description || ''),
        pagePath: String(r.page_path || '/app'),
        status: (['nuevo', 'en_revision', 'resuelto', 'descartado'].includes(String(r.status))
          ? String(r.status)
          : 'nuevo') as UserFeedbackStatus,
        adminNote: String(r.admin_note || ''),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
      return jsonResponse({ items });
    }

    // PRIVATE PROGRESS PORTAL LINKS (MODULARIZED)
    const authPortalRes = await handleAuthenticatedProgressPortalRoutes({
      request,
      pathname,
      method,
      user,
      client,
      helpers: {
        jsonResponse,
        readJsonBody,
        checkRateLimit,
        resolvePublicOrigin: (req) => resolvePublicOrigin(req, ctx.env),
      },
    });
    if (authPortalRes) return authPortalRes;

    if (pathname === '/api/admin/feedback' && method === 'GET') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede ver los reportes.' }, 403);
      }
      const res = await client.execute({
        sql: `SELECT id, user_id, user_name, user_email, category, section,
                     subject, description, page_path, status, admin_note, created_at, updated_at
              FROM user_feedback
              ORDER BY created_at DESC
              LIMIT 200`,
        args: [],
      });

      const items: UserFeedbackItem[] = res.rows.map((r) => ({
        id: String(r.id),
        userId: String(r.user_id),
        userName: String(r.user_name || ''),
        userEmail: String(r.user_email || ''),
        category: (r.category === 'error' ? 'error' : 'sugerencia') as UserFeedbackCategory,
        section: String(r.section || 'Otro / General'),
        subject: String(r.subject || ''),
        description: String(r.description || ''),
        pagePath: String(r.page_path || '/app'),
        status: (['nuevo', 'en_revision', 'resuelto', 'descartado'].includes(String(r.status))
          ? String(r.status)
          : 'nuevo') as UserFeedbackStatus,
        adminNote: String(r.admin_note || ''),
        createdAt: String(r.created_at),
        updatedAt: String(r.updated_at),
      }));
      return jsonResponse({ items });
    }

    const adminFeedbackMatch = pathname.match(/^\/api\/admin\/feedback\/([^/]+)$/);
    if (adminFeedbackMatch && method === 'PATCH') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede gestionar reportes.' }, 403);
      }
      const feedbackId = decodeURIComponent(adminFeedbackMatch[1]).trim();
      const body = await readJsonBody(request);
      const parsed = validateUpdateFeedbackInput({
        status: body.status,
        adminNote: body.adminNote,
      });
      if (!parsed.valid) {
        return jsonResponse({ error: parsed.reason }, 400);
      }

      const existingRes = await client.execute({
        sql: `SELECT id, user_id, user_name, user_email, category, section,
                     subject, description, page_path, status, admin_note, created_at, updated_at
              FROM user_feedback
              WHERE id = ?
              LIMIT 1`,
        args: [feedbackId],
      });
      if (existingRes.rows.length === 0) {
        return jsonResponse({ error: 'Reporte no encontrado.' }, 404);
      }
      const existing = existingRes.rows[0];
      const nextStatus: UserFeedbackStatus =
        parsed.data.status ??
        ((['nuevo', 'en_revision', 'resuelto', 'descartado'].includes(String(existing.status))
          ? String(existing.status)
          : 'nuevo') as UserFeedbackStatus);
      const nextNote =
        parsed.data.adminNote !== undefined
          ? parsed.data.adminNote
          : String(existing.admin_note || '');
      const now = new Date().toISOString();

      await client.execute({
        sql: `UPDATE user_feedback
              SET status = ?, admin_note = ?, updated_at = ?
              WHERE id = ?`,
        args: [nextStatus, nextNote, now, feedbackId],
      });

      const updated: UserFeedbackItem = {
        id: String(existing.id),
        userId: String(existing.user_id),
        userName: String(existing.user_name || ''),
        userEmail: String(existing.user_email || ''),
        category: (existing.category === 'error' ? 'error' : 'sugerencia') as UserFeedbackCategory,
        section: String(existing.section || 'Otro / General'),
        subject: String(existing.subject || ''),
        description: String(existing.description || ''),
        pagePath: String(existing.page_path || '/app'),
        status: nextStatus,
        adminNote: nextNote,
        createdAt: String(existing.created_at),
        updatedAt: now,
      };
      return jsonResponse({ ok: true, item: updated });
    }

    if (adminFeedbackMatch && method === 'DELETE') {
      if (user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el administrador puede eliminar reportes.' }, 403);
      }
      const feedbackId = decodeURIComponent(adminFeedbackMatch[1]).trim();
      await client.execute({
        sql: 'DELETE FROM user_feedback WHERE id = ?',
        args: [feedbackId],
      });
      return jsonResponse({ ok: true, id: feedbackId });
    }

    // 4. UNIFIED WORKSPACE BOOTSTRAP (1 AUTH + PARALLEL QUERIES)
    if (pathname === '/api/workspace/bootstrap' && method === 'GET') {
      const originUrl = new URL(request.url).origin;
      const runCloudGet = async (path: string): Promise<Record<string, unknown>> => {
        try {
          const internalReq = new Request(`${originUrl}${path}`, { method: 'GET' });
          const resp = await handleWorkspaceCloudRequest({
            request: internalReq,
            client,
            user,
            pathname: path,
            readJsonBody,
            formatRelativeTimeEs,
          });
          if (!resp || !resp.ok) return {};
          return (await resp.json()) as Record<string, unknown>;
        } catch {
          return {};
        }
      };

      const loadFriends = async (): Promise<FriendConnection[]> => {
        const result = await client.execute({
          sql: `SELECT f.requester_id, f.addressee_id, f.status, f.updated_at AS rel_updated_at,
                       u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                       u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                       (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.following_id = u.id) AS followers_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = ? AND uf.following_id = u.id) AS is_following,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = u.id AND uf.following_id = ?) AS follows_me
                FROM friendships f
                INNER JOIN users u
                  ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
                WHERE f.requester_id = ? OR f.addressee_id = ?
                ORDER BY f.updated_at DESC`,
          args: [user.id, user.id, user.id, user.id, user.id],
        });
        return result.rows.map((r) => {
          const rec = r as unknown as Record<string, unknown>;
          const rawStatus = String(rec.status);
          const status: FriendStatus =
            rawStatus === 'accepted'
              ? 'connected'
              : String(rec.requester_id) === user.id
              ? 'pending_outgoing'
              : 'pending_incoming';
          return mapFriendConnectionRow(rec, status);
        });
      };

      const loadFollows = async () => {
        const [relMap, followingRes, followersRes] = await Promise.all([
          getFriendRelationshipMap(client, user.id),
          client.execute({
            sql: `SELECT uf.created_at AS followed_at,
                         u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                         u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                         (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                         (SELECT COUNT(*) FROM user_follows f2 WHERE f2.following_id = u.id) AS followers_count,
                         (SELECT COUNT(*) FROM user_follows f3 WHERE f3.follower_id = u.id AND f3.following_id = ?) AS follows_me
                  FROM user_follows uf
                  INNER JOIN users u ON u.id = uf.following_id
                  WHERE uf.follower_id = ?
                  ORDER BY uf.created_at DESC
                  LIMIT 100`,
            args: [user.id, user.id],
          }),
          client.execute({
            sql: `SELECT uf.created_at AS followed_at,
                         u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                         u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                         (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                         (SELECT COUNT(*) FROM user_follows f2 WHERE f2.following_id = u.id) AS followers_count,
                         (SELECT COUNT(*) FROM user_follows f3 WHERE f3.follower_id = ? AND f3.following_id = u.id) AS is_following
                  FROM user_follows uf
                  INNER JOIN users u ON u.id = uf.follower_id
                  WHERE uf.following_id = ?
                  ORDER BY uf.created_at DESC
                  LIMIT 100`,
            args: [user.id, user.id],
          }),
        ]);

        const mapFollowSummary = (
          row: Record<string, unknown>,
          isFollowingFlag: boolean,
          followsMeFlag: boolean
        ): FollowUserSummary => {
          const roleMode = (
            row.role_mode === 'estudiante' || row.role_mode === 'entrenador'
              ? row.role_mode
              : 'docente'
          ) as UserRoleMode;
          const id = String(row.id);
          return {
            id,
            name: String(row.name),
            handle: String(row.handle),
            roleTitle: String(row.role_title || defaultRoleTitleForMode(roleMode)),
            institution: String(row.institution || 'PlanEFIcador'),
            city: String(row.city || ''),
            specialty: String(row.specialty || ''),
            avatarInitials: String(row.avatar_initials || 'PE'),
            avatarColor: String(row.avatar_color || '#0F0F0F'),
            avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
            publicPlansCount: Number(row.public_plans_count || 0),
            followersCount: Number(row.followers_count || 0),
            isFollowing: isFollowingFlag,
            followsMe: followsMeFlag,
            friendStatus: relMap.get(id) ?? 'none',
            followedAt: row.followed_at ? formatRelativeTimeEs(String(row.followed_at)) : undefined,
          };
        };

        const following = followingRes.rows.map((r) => {
          const rec = r as unknown as Record<string, unknown>;
          return mapFollowSummary(rec, true, Number(rec.follows_me || 0) > 0);
        });
        const followers = followersRes.rows.map((r) => {
          const rec = r as unknown as Record<string, unknown>;
          return mapFollowSummary(rec, Number(rec.is_following || 0) > 0, true);
        });

        return {
          followingIds: following.map((u) => u.id),
          following,
          followers,
        };
      };

      const [
        plansRes,
        coursesData,
        eventsData,
        unitsData,
        roomsData,
        collectionsData,
        notificationsData,
        friends,
        follows,
        feedPosts,
      ] = await Promise.all([
        client.execute({
          sql: `SELECT id, is_public, payload_json, created_at, updated_at
                FROM lesson_plans
                WHERE user_id = ?
                ORDER BY updated_at DESC
                LIMIT 200`,
          args: [user.id],
        }),
        runCloudGet('/api/courses'),
        runCloudGet('/api/events'),
        runCloudGet('/api/annual-units'),
        runCloudGet('/api/collab/rooms'),
        runCloudGet('/api/collections'),
        runCloudGet('/api/notifications'),
        loadFriends(),
        loadFollows(),
        loadFeedPostsHydrated(client, user.id, { limit: 80 }),
      ]);

      const plans: LessonPlan[] = [];
      for (const row of plansRes.rows) {
        const parsed = parsePlanRow(row as unknown as Record<string, unknown>);
        if (parsed) plans.push(parsed);
      }

      return jsonResponse({
        plans,
        courses: Array.isArray(coursesData.courses) ? coursesData.courses : [],
        events: Array.isArray(eventsData.events) ? eventsData.events : [],
        annualUnits: Array.isArray(unitsData.units) ? unitsData.units : [],
        collabRooms: Array.isArray(roomsData.rooms) ? roomsData.rooms : [],
        collections: Array.isArray(collectionsData.collections) ? collectionsData.collections : [],
        notificationsSnapshot: {
          pendingFriendRequests: Array.isArray(notificationsData.pendingFriendRequests)
            ? notificationsData.pendingFriendRequests
            : [],
          pendingCollabInvites: Array.isArray(notificationsData.pendingCollabInvites)
            ? notificationsData.pendingCollabInvites
            : [],
          outgoingCollabInvites: Array.isArray(notificationsData.outgoingCollabInvites)
            ? notificationsData.outgoingCollabInvites
            : [],
          recentActivity: Array.isArray(notificationsData.recentActivity)
            ? notificationsData.recentActivity
            : [],
          unreadCount: Number(notificationsData.unreadCount || 0),
        },
        friends,
        follows,
        feedPosts,
      });
    }

    // 4. PLANS ROUTES
    if (pathname === '/api/plans' && method === 'GET') {
      const result = await client.execute({
        sql: `SELECT id, is_public, payload_json, created_at, updated_at
              FROM lesson_plans
              WHERE user_id = ?
              ORDER BY updated_at DESC
              LIMIT 200`,
        args: [user.id],
      });
      const plans: LessonPlan[] = [];
      for (const row of result.rows) {
        const parsed = parsePlanRow(row as unknown as Record<string, unknown>);
        if (parsed) plans.push(parsed);
      }
      return jsonResponse({ plans });
    }

    if (pathname === '/api/plans/sync' && method === 'POST') {
      const body = await readJsonBody(request);
      const incoming = Array.isArray(body.plans) ? body.plans : [];
      if (incoming.length === 0) {
        return jsonResponse({ synced: 0, plans: [] });
      }
      const bounded = incoming.slice(0, 50);
      const userPrefix = user.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12);
      const statements = [];
      const saved: LessonPlan[] = [];

      for (const rawItem of bounded) {
        const sanitized = sanitizePlanPayload(rawItem as Partial<LessonPlan>);
        if (!sanitized.id.startsWith(`${userPrefix}_`)) {
          sanitized.id = `${userPrefix}_${sanitized.id}`.slice(0, 120);
        }
        statements.push(buildUpsertPlanStatement(user.id, sanitized));
        saved.push(sanitized);
      }

      await client.batch(statements, 'write');
      void maybeQualifyReferralAndReward(client, user.id, ctx.env);
      return jsonResponse({ synced: saved.length, plans: saved });
    }

    const planIdMatch = pathname.match(/^\/api\/plans\/([^/]+)$/);
    if (planIdMatch && method === 'PUT') {
      const paramId = decodeURIComponent(planIdMatch[1]).trim();
      if (!paramId || paramId.length > 120) {
        return jsonResponse({ error: 'Identificador de planificación inválido.' }, 400);
      }

      const body = await readJsonBody(request);
      const rawPlan = (body.plan && typeof body.plan === 'object' ? body.plan : body) as Partial<LessonPlan>;
      const sanitized = sanitizePlanPayload(rawPlan, paramId);
      sanitized.id = paramId;

      const upsertRes = await client.execute(buildUpsertPlanStatement(user.id, sanitized));
      if (Number(upsertRes.rowsAffected || 0) === 0) {
        return jsonResponse({ error: 'No tienes permiso para modificar esta planificación.' }, 403);
      }
      void recordAnalyticsEvent(client, { userId: user.id, eventName: 'plan_saved' });
      void maybeQualifyReferralAndReward(client, user.id, ctx.env);
      return jsonResponse({ plan: sanitized });
    }

    if (planIdMatch && method === 'DELETE') {
      const planId = decodeURIComponent(planIdMatch[1]).trim();
      await client.execute({
        sql: 'DELETE FROM lesson_plans WHERE id = ? AND user_id = ?',
        args: [planId, user.id],
      });
      return jsonResponse({ ok: true, id: planId });
    }

    // 4B. CLOUD WORKSPACE ROUTES (COURSES, EVENTS, ANNUAL UNITS, COLLAB ROOMS, REFERRALS, METRICS)
    const cloudWorkspaceResp = await handleWorkspaceCloudRequest({
      request,
      client,
      user,
      pathname,
      readJsonBody,
      formatRelativeTimeEs,
    });
    if (cloudWorkspaceResp) {
      return cloudWorkspaceResp;
    }

    // 5. SOCIAL, FOLLOWS & FRIEND SEARCH ROUTES (ALL REAL TURSO DATA)
    if (pathname === '/api/social/users' && method === 'GET') {
      const rawQuery = (url.searchParams.get('q') || '').trim().slice(0, 80);
      const relMap = await getFriendRelationshipMap(client, user.id);

      let rowsResult;
      if (rawQuery) {
        const like = `%${escapeLikePattern(rawQuery.toLowerCase())}%`;
        rowsResult = await client.execute({
          sql: `SELECT u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                       u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                       (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.following_id = u.id) AS followers_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = ? AND uf.following_id = u.id) AS is_following,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = u.id AND uf.following_id = ?) AS follows_me
                FROM users u
                WHERE u.id != ?
                  AND (
                    LOWER(u.name) LIKE ? ESCAPE '\\'
                    OR LOWER(u.handle) LIKE ? ESCAPE '\\'
                    OR LOWER(u.institution) LIKE ? ESCAPE '\\'
                    OR LOWER(u.specialty) LIKE ? ESCAPE '\\'
                  )
                ORDER BY
                  CASE WHEN LOWER(u.name) LIKE ? ESCAPE '\\' THEN 0 ELSE 1 END,
                  public_plans_count DESC,
                  u.name ASC
                LIMIT 30`,
          args: [
            user.id,
            user.id,
            user.id,
            like,
            like,
            like,
            like,
            `${escapeLikePattern(rawQuery.toLowerCase())}%`,
          ],
        });
      } else {
        rowsResult = await client.execute({
          sql: `SELECT u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                       u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                       (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                       (SELECT COUNT(*) FROM feed_posts fp WHERE fp.author_id = u.id) AS posts_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.following_id = u.id) AS followers_count,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = ? AND uf.following_id = u.id) AS is_following,
                       (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = u.id AND uf.following_id = ?) AS follows_me
                FROM users u
                WHERE u.id != ?
                ORDER BY is_following ASC, follows_me DESC, public_plans_count DESC, followers_count DESC, u.created_at DESC
                LIMIT 40`,
          args: [user.id, user.id, user.id],
        });
      }

      const myCityNorm = (user.city || '').trim().toLowerCase();
      const myInstNorm = (user.institution || '').trim().toLowerCase();
      const mySpecTokens = (user.specialty || '')
        .toLowerCase()
        .split(/[^a-z0-9áéíóúñ]+/)
        .filter((w) => w.length >= 4);

      const scoredUsers = rowsResult.rows.map((r) => {
        const rec = r as unknown as Record<string, unknown>;
        const id = String(rec.id);
        const mapped = mapFriendConnectionRow(rec, relMap.get(id) ?? 'none');
        const candidateCity = mapped.city.trim().toLowerCase();
        const candidateInst = mapped.institution.trim().toLowerCase();
        const candidateSpec = mapped.specialty.trim().toLowerCase();
        const postsCount = Number(rec.posts_count || 0);
        const candidateRole = String(rec.role_mode || 'docente');

        let score = 0;
        let reason = '';

        if (!mapped.isFollowing) score += 25;
        if (mapped.followsMe && !mapped.isFollowing) {
          score += 32;
          reason = 'Te sigue';
        }
        if (
          myInstNorm &&
          myInstNorm !== 'planeficador' &&
          candidateInst &&
          candidateInst === myInstNorm
        ) {
          score += 28;
          if (!reason) reason = 'Mismo establecimiento';
        }
        if (myCityNorm && candidateCity && candidateCity === myCityNorm) {
          score += 18;
          if (!reason) reason = `En ${mapped.city}`;
        }
        if (mySpecTokens.length > 0 && candidateSpec && mySpecTokens.some((t) => candidateSpec.includes(t))) {
          score += 20;
          if (!reason) reason = 'Especialidad afín';
        }
        if (candidateRole === user.roleMode) {
          score += 8;
        }
        if (mapped.publicPlansCount > 0) {
          score += Math.min(18, mapped.publicPlansCount * 4);
          if (!reason) reason = 'Comparte planificaciones';
        }
        if (postsCount > 0) {
          score += Math.min(12, postsCount * 2);
          if (!reason) reason = 'Activo en comunidad';
        }
        if ((mapped.followersCount ?? 0) > 0) {
          score += Math.min(10, mapped.followersCount ?? 0);
          if (!reason) reason = 'Popular en PlanEFIcador';
        }
        if (!reason) {
          reason =
            candidateRole === 'entrenador'
              ? 'Entrenador en PlanEFIcador'
              : candidateRole === 'estudiante'
              ? 'Estudiante de Pedagogía EF'
              : 'Colega de Educación Física';
        }

        return {
          user: { ...mapped, suggestionReason: reason },
          score,
        };
      });

      const users: FriendConnection[] = rawQuery
        ? scoredUsers.map((entry) => entry.user)
        : scoredUsers
            .sort((a, b) => b.score - a.score)
            .slice(0, 30)
            .map((entry) => entry.user);

      return jsonResponse({ users });
    }

    if (pathname === '/api/social/friends' && method === 'GET') {
      const result = await client.execute({
        sql: `SELECT f.requester_id, f.addressee_id, f.status, f.updated_at AS rel_updated_at,
                     u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                     u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                     (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                     (SELECT COUNT(*) FROM user_follows uf WHERE uf.following_id = u.id) AS followers_count,
                     (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = ? AND uf.following_id = u.id) AS is_following,
                     (SELECT COUNT(*) FROM user_follows uf WHERE uf.follower_id = u.id AND uf.following_id = ?) AS follows_me
              FROM friendships f
              INNER JOIN users u
                ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
              WHERE f.requester_id = ? OR f.addressee_id = ?
              ORDER BY f.updated_at DESC`,
        args: [user.id, user.id, user.id, user.id, user.id],
      });

      const friends: FriendConnection[] = result.rows.map((r) => {
        const rec = r as unknown as Record<string, unknown>;
        const rawStatus = String(rec.status);
        const status: FriendStatus =
          rawStatus === 'accepted'
            ? 'connected'
            : String(rec.requester_id) === user.id
            ? 'pending_outgoing'
            : 'pending_incoming';
        return mapFriendConnectionRow(rec, status);
      });

      return jsonResponse({ friends });
    }

    // --- ONE-WAY FOLLOWS (FOLLOW PLAN CREATORS) ---
    if (pathname === '/api/social/follows' && method === 'GET') {
      const relMap = await getFriendRelationshipMap(client, user.id);
      const [followingRes, followersRes] = await Promise.all([
        client.execute({
          sql: `SELECT uf.created_at AS followed_at,
                       u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                       u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                       (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                       (SELECT COUNT(*) FROM user_follows f2 WHERE f2.following_id = u.id) AS followers_count,
                       (SELECT COUNT(*) FROM user_follows f3 WHERE f3.follower_id = u.id AND f3.following_id = ?) AS follows_me
                FROM user_follows uf
                INNER JOIN users u ON u.id = uf.following_id
                WHERE uf.follower_id = ?
                ORDER BY uf.created_at DESC
                LIMIT 100`,
          args: [user.id, user.id],
        }),
        client.execute({
          sql: `SELECT uf.created_at AS followed_at,
                       u.id, u.name, u.handle, u.role_mode, u.role_title, u.institution,
                       u.city, u.specialty, u.avatar_initials, u.avatar_color, u.avatar_url,
                       (SELECT COUNT(*) FROM lesson_plans p WHERE p.user_id = u.id AND p.is_public = 1) AS public_plans_count,
                       (SELECT COUNT(*) FROM user_follows f2 WHERE f2.following_id = u.id) AS followers_count,
                       (SELECT COUNT(*) FROM user_follows f3 WHERE f3.follower_id = ? AND f3.following_id = u.id) AS is_following
                FROM user_follows uf
                INNER JOIN users u ON u.id = uf.follower_id
                WHERE uf.following_id = ?
                ORDER BY uf.created_at DESC
                LIMIT 100`,
          args: [user.id, user.id],
        }),
      ]);

      const mapFollowSummary = (
        row: Record<string, unknown>,
        isFollowingFlag: boolean,
        followsMeFlag: boolean
      ): FollowUserSummary => {
        const roleMode = (
          row.role_mode === 'estudiante' || row.role_mode === 'entrenador'
            ? row.role_mode
            : 'docente'
        ) as UserRoleMode;
        const id = String(row.id);
        return {
          id,
          name: String(row.name),
          handle: String(row.handle),
          roleTitle: String(row.role_title || defaultRoleTitleForMode(roleMode)),
          institution: String(row.institution || 'PlanEFIcador'),
          city: String(row.city || ''),
          specialty: String(row.specialty || ''),
          avatarInitials: String(row.avatar_initials || 'PE'),
          avatarColor: String(row.avatar_color || '#0F0F0F'),
          avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
          publicPlansCount: Number(row.public_plans_count || 0),
          followersCount: Number(row.followers_count || 0),
          isFollowing: isFollowingFlag,
          followsMe: followsMeFlag,
          friendStatus: relMap.get(id) ?? 'none',
          followedAt: row.followed_at ? formatRelativeTimeEs(String(row.followed_at)) : undefined,
        };
      };

      const following: FollowUserSummary[] = followingRes.rows.map((r) => {
        const rec = r as unknown as Record<string, unknown>;
        return mapFollowSummary(rec, true, Number(rec.follows_me || 0) > 0);
      });

      const followers: FollowUserSummary[] = followersRes.rows.map((r) => {
        const rec = r as unknown as Record<string, unknown>;
        return mapFollowSummary(rec, Number(rec.is_following || 0) > 0, true);
      });

      return jsonResponse({
        followingIds: following.map((u) => u.id),
        following,
        followers,
        counts: {
          following: following.length,
          followers: followers.length,
        },
      });
    }

    const followTargetMatch = pathname.match(/^\/api\/social\/follows\/([^/]+)$/);
    if (followTargetMatch && method === 'POST') {
      const targetUserId = decodeURIComponent(followTargetMatch[1]).trim();
      if (!targetUserId || targetUserId === user.id) {
        return jsonResponse({ error: 'No puedes seguirte a ti mismo.' }, 400);
      }
      const targetExists = await client.execute({
        sql: 'SELECT id FROM users WHERE id = ? LIMIT 1',
        args: [targetUserId],
      });
      if (targetExists.rows.length === 0) {
        return jsonResponse({ error: 'No encontramos esa cuenta.' }, 404);
      }
      const nowIso = new Date().toISOString();
      const insertRes = await client.execute({
        sql: `INSERT OR IGNORE INTO user_follows (follower_id, following_id, created_at)
              VALUES (?, ?, ?)`,
        args: [user.id, targetUserId, nowIso],
      });
      const countRes = await client.execute({
        sql: `SELECT COUNT(*) AS cnt FROM user_follows WHERE following_id = ?`,
        args: [targetUserId],
      });
      const followersCount = Number(countRes.rows[0]?.cnt || 0);
      const isNewFollow = Number(insertRes.rowsAffected || 0) > 0;
      const notif = isNewFollow
        ? await createUserNotification(client, {
            userId: targetUserId,
            actor: user,
            kind: 'new_follower',
            referenceId: user.id,
            title: `${user.name} comenzó a seguir tus planificaciones`,
            body: user.institution || user.roleTitle || 'Comunidad PlanEFIcador',
            createdAtIso: nowIso,
          })
        : undefined;

      emitRealtimeEvent([targetUserId], {
        type: 'social:followed',
        followerId: user.id,
        followerName: user.name,
        targetUserId,
        following: true,
        followersCount,
        notification: notif,
      });

      return jsonResponse(
        {
          ok: true,
          following: true,
          targetUserId,
          followersCount,
        },
        201
      );
    }

    if (followTargetMatch && method === 'DELETE') {
      const targetUserId = decodeURIComponent(followTargetMatch[1]).trim();
      await client.execute({
        sql: `DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?`,
        args: [user.id, targetUserId],
      });
      const countRes = await client.execute({
        sql: `SELECT COUNT(*) AS cnt FROM user_follows WHERE following_id = ?`,
        args: [targetUserId],
      });
      const followersCount = Number(countRes.rows[0]?.cnt || 0);

      emitRealtimeEvent([targetUserId], {
        type: 'social:followed',
        followerId: user.id,
        followerName: user.name,
        targetUserId,
        following: false,
        followersCount,
      });

      return jsonResponse({
        ok: true,
        following: false,
        targetUserId,
        followersCount,
      });
    }

    if (pathname === '/api/social/friends/request' && method === 'POST') {
      const body = await readJsonBody(request);
      const targetUserId = String(body.targetUserId ?? '').trim();
      if (!targetUserId || targetUserId === user.id) {
        return jsonResponse({ error: 'Usuario destino inválido.' }, 400);
      }

      const targetExists = await client.execute({
        sql: 'SELECT id FROM users WHERE id = ? LIMIT 1',
        args: [targetUserId],
      });
      if (targetExists.rows.length === 0) {
        return jsonResponse({ error: 'No encontramos esa cuenta.' }, 404);
      }

      const existing = await client.execute({
        sql: `SELECT id, requester_id, addressee_id, status
              FROM friendships
              WHERE (requester_id = ? AND addressee_id = ?)
                 OR (requester_id = ? AND addressee_id = ?)
              LIMIT 1`,
        args: [user.id, targetUserId, targetUserId, user.id],
      });

      const now = new Date().toISOString();
      if (existing.rows.length > 0) {
        const row = existing.rows[0];
        const status = String(row.status);
        if (status === 'accepted') {
          return jsonResponse({ ok: true, status: 'connected' });
        }
        // If the other user already sent a pending request, accept it automatically
        if (String(row.addressee_id) === user.id) {
          await client.execute({
            sql: `UPDATE friendships SET status = 'accepted', updated_at = ? WHERE id = ?`,
            args: [now, String(row.id)],
          });
          await client.execute({
            sql: `UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND kind = 'friend_request' AND reference_id = ?`,
            args: [user.id, targetUserId],
          });
          const notif = await createUserNotification(client, {
            userId: targetUserId,
            actor: user,
            kind: 'friend_accepted',
            referenceId: user.id,
            title: `${user.name} aceptó tu solicitud de amistad`,
            body: 'Ahora pueden compartir planificaciones y colaborar en salas.',
            createdAtIso: now,
          });
          emitRealtimeEvent([targetUserId, user.id], {
            type: 'friend:request_accepted',
            byUserId: user.id,
            byUserName: user.name,
            targetUserId,
            notification: notif,
          });
          return jsonResponse({ ok: true, status: 'connected' });
        }
        return jsonResponse({ ok: true, status: 'pending_outgoing' });
      }

      const friendshipId = `fr_${crypto.randomUUID()}`;
      await client.execute({
        sql: `INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
              VALUES (?, ?, ?, 'pending', ?, ?)`,
        args: [friendshipId, user.id, targetUserId, now, now],
      });

      const notif = await createUserNotification(client, {
        userId: targetUserId,
        actor: user,
        kind: 'friend_request',
        referenceId: user.id,
        title: `${user.name} te envió una solicitud de amistad`,
        body: user.institution || user.roleTitle || 'Colega en PlanEFIcador',
        createdAtIso: now,
      });

      emitRealtimeEvent([targetUserId], {
        type: 'friend:request_received',
        request: {
          id: friendshipId,
          userId: user.id,
          name: user.name,
          handle: user.handle,
          institution: user.institution || '',
          roleTitle: user.roleTitle || 'Profesor de Educación Física',
          avatarInitials: user.avatarInitials,
          avatarColor: user.avatarColor,
          avatarUrl: user.avatarUrl || null,
          createdAt: 'Ahora',
          createdAtIso: now,
        },
        notification: notif,
      });

      return jsonResponse({ ok: true, status: 'pending_outgoing' }, 201);
    }

    if (pathname === '/api/social/friends/respond' && method === 'POST') {
      const body = await readJsonBody(request);
      const targetUserId = String(body.targetUserId ?? '').trim();
      const action = String(body.action ?? '');

      if (!targetUserId || (action !== 'accept' && action !== 'decline')) {
        return jsonResponse({ error: 'Solicitud inválida.' }, 400);
      }

      const existing = await client.execute({
        sql: `SELECT id FROM friendships
              WHERE requester_id = ? AND addressee_id = ? AND status = 'pending'
              LIMIT 1`,
        args: [targetUserId, user.id],
      });

      if (existing.rows.length === 0) {
        return jsonResponse({ error: 'No existe una solicitud pendiente de este usuario.' }, 404);
      }

      const rowId = String(existing.rows[0].id);
      const now = new Date().toISOString();
      if (action === 'accept') {
        await client.batch(
          [
            {
              sql: `UPDATE friendships SET status = 'accepted', updated_at = ? WHERE id = ?`,
              args: [now, rowId],
            },
            {
              sql: `UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND kind = 'friend_request' AND reference_id = ?`,
              args: [user.id, targetUserId],
            },
          ],
          'write'
        );

        const notif = await createUserNotification(client, {
          userId: targetUserId,
          actor: user,
          kind: 'friend_accepted',
          referenceId: user.id,
          title: `${user.name} aceptó tu solicitud de amistad`,
          body: 'Ahora pueden compartir planificaciones y colaborar en salas.',
          createdAtIso: now,
        });

        emitRealtimeEvent([targetUserId], {
          type: 'friend:request_accepted',
          byUserId: user.id,
          byUserName: user.name,
          targetUserId,
          notification: notif,
        });
        emitRealtimeEvent([user.id], {
          type: 'friend:request_accepted',
          byUserId: user.id,
          byUserName: user.name,
          targetUserId,
        });

        return jsonResponse({ ok: true, status: 'connected' });
      }

      await client.batch(
        [
          {
            sql: 'DELETE FROM friendships WHERE id = ?',
            args: [rowId],
          },
          {
            sql: `UPDATE user_notifications SET is_read = 1 WHERE user_id = ? AND kind = 'friend_request' AND reference_id = ?`,
            args: [user.id, targetUserId],
          },
        ],
        'write'
      );

      emitRealtimeEvent([targetUserId, user.id], {
        type: 'friend:request_declined',
        byUserId: user.id,
        targetUserId,
      });

      return jsonResponse({ ok: true, status: 'none' });
    }

    const deleteFriendMatch = pathname.match(/^\/api\/social\/friends\/([^/]+)$/);
    if (deleteFriendMatch && method === 'DELETE') {
      const targetUserId = decodeURIComponent(deleteFriendMatch[1]).trim();
      await client.execute({
        sql: `DELETE FROM friendships
              WHERE (requester_id = ? AND addressee_id = ?)
                 OR (requester_id = ? AND addressee_id = ?)`,
        args: [user.id, targetUserId, targetUserId, user.id],
      });
      emitRealtimeEvent([targetUserId, user.id], {
        type: 'friend:request_declined',
        byUserId: user.id,
        targetUserId,
      });
      return jsonResponse({ ok: true, status: 'none' });
    }

    // REAL FEED BACKED BY TURSO (posts, plans, reposts, quotes, delete)
    if (pathname === '/api/social/feed' && method === 'GET') {
      const headId = (url.searchParams.get('headId') || '').trim();
      if (headId) {
        const latestRes = await client.execute(
          'SELECT id FROM feed_posts ORDER BY created_at DESC LIMIT 1'
        );
        const latestPostId = latestRes.rows.length > 0 ? String(latestRes.rows[0].id) : null;
        if (latestPostId === headId) {
          return jsonResponse({ unchanged: true, latestPostId });
        }
        const posts = await loadFeedPostsHydrated(client, user.id, { limit: 80 });
        return jsonResponse({ unchanged: false, latestPostId: posts[0]?.id ?? null, posts });
      }
      const posts = await loadFeedPostsHydrated(client, user.id, { limit: 80 });
      return jsonResponse({ unchanged: false, latestPostId: posts[0]?.id ?? null, posts });
    }

    if (pathname === '/api/social/feed' && method === 'POST') {
      const body = await readJsonBody(request);
      const rawPlan = body.plan as Partial<LessonPlan> | null | undefined;
      const rawCommentary = String(body.commentary ?? '').trim().slice(0, 800);
      const rawTopics = Array.isArray(body.topics)
        ? body.topics.map((t) => String(t ?? '')).slice(0, 8)
        : [];

      let plan: LessonPlan | null = null;
      if (rawPlan && typeof rawPlan === 'object' && String(rawPlan.title ?? '').trim()) {
        plan = sanitizePlanPayload({ ...rawPlan, isPublic: true });
        const ownerCheck = await client.execute({
          sql: 'SELECT user_id FROM lesson_plans WHERE id = ? LIMIT 1',
          args: [plan.id],
        });
        if (ownerCheck.rows.length > 0 && String(ownerCheck.rows[0].user_id) !== user.id) {
          const userPrefix = user.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12);
          plan.id = `${userPrefix}_${crypto.randomUUID()}`.slice(0, 120);
        }
      }

      if (!plan && !rawCommentary) {
        return jsonResponse(
          { error: 'Escribe un mensaje o adjunta una planificación para publicar.' },
          400
        );
      }

      const commentary =
        rawCommentary || (plan ? `Comparto esta planificación de ${plan.level}.` : '');
      const topics = extractHashtags(commentary, rawTopics);
      const postType: 'post' | 'plan' = plan ? 'plan' : 'post';
      const postId = `post_${crypto.randomUUID()}`;
      const now = new Date().toISOString();

      const batchStatements: Array<{ sql: string; args: unknown[] }> = [];
      if (plan) {
        batchStatements.push(buildUpsertPlanStatement(user.id, plan));
      }
      batchStatements.push({
        sql: `INSERT INTO feed_posts (id, author_id, plan_id, commentary, plan_snapshot_json, post_type, topics_json, repost_of_id, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
        args: [
          postId,
          user.id,
          plan?.id ?? '',
          commentary,
          plan ? JSON.stringify(plan) : '',
          postType,
          JSON.stringify(topics),
          now,
        ],
      });

      await client.batch(batchStatements as Parameters<Client['batch']>[0], 'write');
      if (plan) {
        await maybeQualifyReferralAndReward(client, user.id, ctx.env);
      }

      if (commentary) {
        await notifyMentionedUsers(client, {
          actor: user,
          text: commentary,
          kind: 'mention_feed',
          referenceId: postId,
          contextLabel: 'en una publicación del Feed',
          createdAtIso: now,
        });
      }

      const post: FeedPost = {
        id: postId,
        postType,
        authorId: user.id,
        authorName: user.name,
        authorHandle: user.handle,
        authorRole: user.roleTitle,
        authorInstitution: user.institution || 'PlanEFIcador',
        authorInitials: user.avatarInitials,
        authorColor: user.avatarColor,
        authorAvatarUrl: user.avatarUrl || null,
        createdAt: 'Ahora',
        commentary,
        topics,
        planSnapshot: plan,
        repostOfId: null,
        repostedPost: null,
        repostsCount: 0,
        repostedByMe: false,
        likes: 0,
        likedByMe: false,
        savedByMe: false,
        comments: [],
      };

      broadcastRealtimeEvent(
        {
          type: 'feed:post_created',
          post,
        },
        user.id
      );

      return jsonResponse({ post }, 201);
    }

    const feedDeleteMatch = pathname.match(/^\/api\/social\/feed\/([^/]+)$/);
    if (feedDeleteMatch && method === 'DELETE') {
      const postId = decodeURIComponent(feedDeleteMatch[1]).trim();
      const postRes = await client.execute({
        sql: 'SELECT id, author_id, repost_of_id FROM feed_posts WHERE id = ? LIMIT 1',
        args: [postId],
      });
      if (postRes.rows.length === 0) {
        return jsonResponse({ error: 'Publicación no encontrada.' }, 404);
      }
      const row = postRes.rows[0];
      const authorId = String(row.author_id || '');
      const repostOfId = row.repost_of_id ? String(row.repost_of_id) : null;
      if (authorId !== user.id && user.systemRole !== 'admin') {
        return jsonResponse({ error: 'Solo el autor puede eliminar esta publicación.' }, 403);
      }

      await client.batch(
        [
          {
            sql: "DELETE FROM feed_posts WHERE repost_of_id = ? AND TRIM(COALESCE(commentary, '')) = ''",
            args: [postId],
          },
          {
            sql: 'DELETE FROM feed_posts WHERE id = ?',
            args: [postId],
          },
        ],
        'write'
      );

      let updatedParentRepostsCount: number | undefined;
      if (repostOfId) {
        const cntRes = await client.execute({
          sql: 'SELECT COUNT(*) AS cnt FROM feed_posts WHERE repost_of_id = ?',
          args: [repostOfId],
        });
        updatedParentRepostsCount = Number(cntRes.rows[0]?.cnt || 0);
      }

      broadcastRealtimeEvent(
        {
          type: 'feed:post_deleted',
          postId,
          repostOfId,
          repostsCount: updatedParentRepostsCount,
        },
        user.id
      );

      return jsonResponse({
        ok: true,
        postId,
        repostOfId,
        repostsCount: updatedParentRepostsCount,
      });
    }

    const feedRepostMatch = pathname.match(/^\/api\/social\/feed\/([^/]+)\/repost$/);
    if (feedRepostMatch && method === 'POST') {
      const requestedPostId = decodeURIComponent(feedRepostMatch[1]).trim();
      const body = await readJsonBody(request);
      const quoteText = String(body.quoteText ?? '').trim().slice(0, 600);
      const rawTopics = Array.isArray(body.topics)
        ? body.topics.map((t) => String(t ?? '')).slice(0, 8)
        : [];

      const targetRes = await client.execute({
        sql: `SELECT id, author_id, commentary, repost_of_id
              FROM feed_posts WHERE id = ? LIMIT 1`,
        args: [requestedPostId],
      });
      if (targetRes.rows.length === 0) {
        return jsonResponse({ error: 'Publicación no encontrada.' }, 404);
      }

      const targetRow = targetRes.rows[0];
      // If reposting a simple repost without quote, point cleanly to the root post
      const rootPostId =
        targetRow.repost_of_id && !String(targetRow.commentary || '').trim()
          ? String(targetRow.repost_of_id)
          : String(targetRow.id);

      const rootRes = await client.execute({
        sql: `SELECT fp.id, fp.author_id, fp.commentary, fp.plan_snapshot_json, fp.topics_json, fp.created_at,
                     u.name AS author_name, u.handle AS author_handle, u.role_mode AS author_role_mode,
                     u.role_title AS author_role_title, u.institution AS author_institution,
                     u.avatar_initials AS author_initials, u.avatar_color AS author_color,
                     u.avatar_url AS author_avatar_url
              FROM feed_posts fp
              INNER JOIN users u ON u.id = fp.author_id
              WHERE fp.id = ? LIMIT 1`,
        args: [rootPostId],
      });
      if (rootRes.rows.length === 0) {
        return jsonResponse({ error: 'La publicación original ya no está disponible.' }, 404);
      }

      // Toggle off if simple repost already exists for this user
      if (!quoteText) {
        const existingSimple = await client.execute({
          sql: `SELECT id FROM feed_posts
                WHERE author_id = ? AND repost_of_id = ? AND TRIM(COALESCE(commentary, '')) = ''
                LIMIT 1`,
          args: [user.id, rootPostId],
        });
        if (existingSimple.rows.length > 0) {
          const removedId = String(existingSimple.rows[0].id);
          await client.execute({
            sql: 'DELETE FROM feed_posts WHERE id = ?',
            args: [removedId],
          });
          const cntRes = await client.execute({
            sql: 'SELECT COUNT(*) AS cnt FROM feed_posts WHERE repost_of_id = ?',
            args: [rootPostId],
          });
          const repostsCount = Number(cntRes.rows[0]?.cnt || 0);

          broadcastRealtimeEvent(
            {
              type: 'feed:post_deleted',
              postId: removedId,
              repostOfId: rootPostId,
              repostsCount,
            },
            user.id
          );
          broadcastRealtimeEvent(
            {
              type: 'feed:post_reposted',
              postId: rootPostId,
              repostsCount,
              actorId: user.id,
              reposted: false,
            },
            user.id
          );

          return jsonResponse({
            reposted: false,
            targetPostId: rootPostId,
            removedPostId: removedId,
            repostsCount,
          });
        }
      }

      const rootRow = rootRes.rows[0];
      const originPlan = safeParseLessonPlanJson(rootRow.plan_snapshot_json);
      const originTopics = safeParseStringArrayJson(rootRow.topics_json);
      const originRoleMode = (
        rootRow.author_role_mode === 'estudiante' || rootRow.author_role_mode === 'entrenador'
          ? rootRow.author_role_mode
          : 'docente'
      ) as UserRoleMode;

      const repostedOrigin: FeedRepostOrigin = {
        id: String(rootRow.id),
        authorId: String(rootRow.author_id),
        authorName: String(rootRow.author_name),
        authorHandle: String(rootRow.author_handle),
        authorRole: String(rootRow.author_role_title || defaultRoleTitleForMode(originRoleMode)),
        authorInstitution: String(rootRow.author_institution || 'PlanEFIcador'),
        authorInitials: String(rootRow.author_initials || 'PE'),
        authorColor: String(rootRow.author_color || '#0F0F0F'),
        authorAvatarUrl: rootRow.author_avatar_url ? String(rootRow.author_avatar_url) : null,
        createdAt: formatRelativeTimeEs(String(rootRow.created_at)),
        commentary: String(rootRow.commentary || ''),
        topics: originTopics,
        planSnapshot: originPlan,
      };

      const repostId = `post_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const topics = extractHashtags(quoteText, rawTopics);

      await client.execute({
        sql: `INSERT INTO feed_posts (id, author_id, plan_id, commentary, plan_snapshot_json, post_type, topics_json, repost_of_id, created_at)
              VALUES (?, ?, '', ?, '', 'repost', ?, ?, ?)`,
        args: [repostId, user.id, quoteText, JSON.stringify(topics), rootPostId, now],
      });

      const cntRes = await client.execute({
        sql: 'SELECT COUNT(*) AS cnt FROM feed_posts WHERE repost_of_id = ?',
        args: [rootPostId],
      });
      const repostsCount = Number(cntRes.rows[0]?.cnt || 0);

      const createdRepost: FeedPost = {
        id: repostId,
        postType: 'repost',
        authorId: user.id,
        authorName: user.name,
        authorHandle: user.handle,
        authorRole: user.roleTitle,
        authorInstitution: user.institution || 'PlanEFIcador',
        authorInitials: user.avatarInitials,
        authorColor: user.avatarColor,
        authorAvatarUrl: user.avatarUrl || null,
        createdAt: 'Ahora',
        commentary: quoteText,
        topics,
        planSnapshot: null,
        repostOfId: rootPostId,
        repostedPost: repostedOrigin,
        repostsCount: 0,
        repostedByMe: false,
        likes: 0,
        likedByMe: false,
        savedByMe: false,
        comments: [],
      };

      const rootAuthorId = String(rootRow.author_id || '');
      if (rootAuthorId && rootAuthorId !== user.id) {
        const notif = await createUserNotification(client, {
          userId: rootAuthorId,
          actor: user,
          kind: 'feed_comment',
          referenceId: repostId,
          title: quoteText
            ? `${user.name} citó tu publicación`
            : `${user.name} reposteó tu publicación`,
          body: (quoteText || repostedOrigin.commentary || originPlan?.title || '').slice(0, 120),
          createdAtIso: now,
        });
        emitRealtimeEvent([rootAuthorId], {
          type: 'feed:post_created',
          post: createdRepost,
        });
        if (notif) {
          emitRealtimeEvent([rootAuthorId], {
            type: 'feed:post_reposted',
            postId: rootPostId,
            repostsCount,
            actorId: user.id,
            reposted: true,
          });
        }
      }

      broadcastRealtimeEvent(
        {
          type: 'feed:post_created',
          post: createdRepost,
        },
        user.id
      );
      broadcastRealtimeEvent(
        {
          type: 'feed:post_reposted',
          postId: rootPostId,
          repostsCount,
          actorId: user.id,
          reposted: true,
        },
        user.id
      );

      return jsonResponse(
        {
          reposted: true,
          targetPostId: rootPostId,
          post: createdRepost,
          repostsCount,
        },
        201
      );
    }

    const feedLikeMatch = pathname.match(/^\/api\/social\/feed\/([^/]+)\/like$/);
    if (feedLikeMatch && method === 'POST') {
      const postId = decodeURIComponent(feedLikeMatch[1]).trim();
      const postExists = await client.execute({
        sql: 'SELECT id FROM feed_posts WHERE id = ? LIMIT 1',
        args: [postId],
      });
      if (postExists.rows.length === 0) {
        return jsonResponse({ error: 'Publicación no encontrada.' }, 404);
      }
      const existing = await client.execute({
        sql: 'SELECT 1 FROM feed_likes WHERE post_id = ? AND user_id = ? LIMIT 1',
        args: [postId, user.id],
      });
      if (existing.rows.length > 0) {
        await client.execute({
          sql: 'DELETE FROM feed_likes WHERE post_id = ? AND user_id = ?',
          args: [postId, user.id],
        });
      } else {
        await client.execute({
          sql: 'INSERT INTO feed_likes (post_id, user_id, created_at) VALUES (?, ?, ?)',
          args: [postId, user.id, new Date().toISOString()],
        });
      }
      const countRes = await client.execute({
        sql: 'SELECT COUNT(*) AS cnt FROM feed_likes WHERE post_id = ?',
        args: [postId],
      });
      const liked = existing.rows.length === 0;
      const likes = Number(countRes.rows[0]?.cnt || 0);

      broadcastRealtimeEvent(
        {
          type: 'feed:post_liked',
          postId,
          likes,
          actorId: user.id,
          liked,
        },
        user.id
      );

      return jsonResponse({
        postId,
        likedByMe: liked,
        likes,
      });
    }

    const feedCommentMatch = pathname.match(/^\/api\/social\/feed\/([^/]+)\/comments$/);
    if (feedCommentMatch && method === 'POST') {
      const postId = decodeURIComponent(feedCommentMatch[1]).trim();
      const body = await readJsonBody(request);
      const text = String(body.text ?? '').trim().slice(0, 600);
      if (!text) {
        return jsonResponse({ error: 'Escribe un comentario antes de enviar.' }, 400);
      }

      const postCheck = await client.execute({
        sql: 'SELECT id, author_id FROM feed_posts WHERE id = ? LIMIT 1',
        args: [postId],
      });
      if (postCheck.rows.length === 0) {
        return jsonResponse({ error: 'Publicación no encontrada.' }, 404);
      }
      const postAuthorId = String(postCheck.rows[0].author_id || '');

      const commentId = `cmt_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      await client.execute({
        sql: `INSERT INTO feed_comments (id, post_id, author_id, text, created_at)
              VALUES (?, ?, ?, ?, ?)`,
        args: [commentId, postId, user.id, text, now],
      });

      const comment: FeedComment = {
        id: commentId,
        authorId: user.id,
        authorName: user.name,
        authorHandle: user.handle,
        authorInitials: user.avatarInitials,
        authorColor: user.avatarColor,
        authorAvatarUrl: user.avatarUrl || null,
        text,
        createdAt: 'Ahora',
      };

      if (postAuthorId && postAuthorId !== user.id) {
        const notif = await createUserNotification(client, {
          userId: postAuthorId,
          actor: user,
          kind: 'feed_comment',
          referenceId: postId,
          title: `${user.name} comentó tu planificación`,
          body: text.slice(0, 120),
          createdAtIso: now,
        });
        emitRealtimeEvent([postAuthorId], {
          type: 'feed:comment_added',
          postId,
          comment,
          notification: notif,
        });
      }

      await notifyMentionedUsers(client, {
        actor: user,
        text,
        kind: 'mention_feed',
        referenceId: postId,
        contextLabel: 'en un comentario del Feed',
        createdAtIso: now,
      });

      broadcastRealtimeEvent(
        {
          type: 'feed:comment_added',
          postId,
          comment,
        },
        user.id
      );

      return jsonResponse({ comment }, 201);
    }

    // 6. GEMINI ROUTES (TIER-GATED + PER-USER MONTHLY TOKEN LEDGER + CACHE)
    if (pathname === '/api/gemini/usage' && method === 'GET') {
      const usage = await getUserAiTokenSummary(client, user, true);
      return jsonResponse({ usage });
    }

    if (pathname === '/api/gemini/plan' && method === 'POST') {
      const hasBasicGemini =
        user.systemRole === 'admin' ||
        user.subscriptionTier === 'plus' ||
        user.subscriptionTier === 'pro';
      if (!hasBasicGemini) {
        return jsonResponse(
          { error: 'El Asistente Pedagógico IA requiere tener Plan PLUS o PRO activo. El Diagnóstico Curricular sigue disponible gratis.' },
          403
        );
      }

      if (!checkRateLimit(`gemini_plan:${user.id}:${ctx.clientIp}`, 35)) {
        return jsonResponse(
          { error: 'Has alcanzado el límite temporal de análisis IA. Espera unos minutos.' },
          429
        );
      }

      const body = await readJsonBody(request);
      const action = body.action as 'review' | 'suggest' | 'correct' | undefined;
      const authorized = Boolean(body.authorized);
      const roleMode = (body.roleMode as UserRoleMode | undefined) ?? user.roleMode;
      const plan = body.plan as PlanPromptPayload | undefined;
      const referenceOAs = Array.isArray(body.referenceOAs) ? (body.referenceOAs as ReferenceOA[]) : [];

      if (!authorized) {
        return jsonResponse(
          { error: 'Activa primero el permiso del Asistente Pedagógico IA antes de analizar tu planificación.' },
          403
        );
      }
      if (!action || !['review', 'suggest', 'correct'].includes(action)) {
        return jsonResponse({ error: 'Acción de análisis inválida.' }, 400);
      }
      if (!plan) {
        return jsonResponse({ error: 'Faltan los datos de la planificación.' }, 400);
      }

      const cacheKey = buildAiCacheFingerprint({
        action,
        roleMode,
        level: plan.level || '',
        durationMinutes: plan.durationMinutes ?? 90,
        unidad: plan.unidad || '',
        oaCodes: Array.isArray(plan.oaCodes) ? plan.oaCodes : [],
        objetivoClase: plan.objetivoClase || '',
        inicio: plan.inicio || '',
        desarrollo: plan.desarrollo || '',
        cierre: plan.cierre || '',
        evaluacion: plan.evaluacion || '',
        adaptacionesDUA: plan.adaptacionesDUA || '',
        extra: `fmt:v2|sc:${plan.studentCount ?? ''}|b:${plan.inicioMinutes ?? ''}-${plan.desarrolloMinutes ?? ''}-${plan.cierreMinutes ?? ''}`,
      });

      const cachedData = await getCachedAiResponse(client, cacheKey);
      if (cachedData) {
        await recordAiTokenUsage(client, {
          userId: user.id,
          action,
          model: 'cache',
          totalTokens: 0,
          cached: true,
        });
        const usage = await getUserAiTokenSummary(client, user, true);
        return jsonResponse({
          action,
          data: cachedData,
          cached: true,
          tokensCharged: 0,
          usage,
        });
      }

      const currentQuota = await getUserAiTokenSummary(client, user, false);
      if (!currentQuota.canRunAi) {
        return jsonResponse(
          {
            error:
              'Alcanzaste tu cuota mensual de análisis IA para este mes. Puedes seguir usando gratis el Diagnóstico Curricular o mejorar tu plan.',
            usage: currentQuota,
          },
          429
        );
      }

      const ai = getGeminiClient(ctx.env);
      if (!ai) {
        return jsonResponse(
          { error: 'El Asistente Pedagógico IA no está disponible en este entorno por el momento.' },
          503
        );
      }

      const planPrompt = serializePlanForPrompt(plan, referenceOAs);
      const modeContext =
        roleMode === 'estudiante'
          ? 'El usuario es un ESTUDIANTE de Pedagogía en Educación Física en formación. Sé didáctico, formativo y explica el porqué curricular de cada observación según los Planes de Estudio MINEDUC.'
          : roleMode === 'entrenador'
          ? 'El usuario trabaja en MODO ENTRENADOR (academia o club deportivo). Evalúa periodización, progresión de carga (RPE/volumen), prevención de lesiones, densidad motriz y transferencia técnico-táctica.'
          : 'El usuario es un PROFESOR DE EDUCACIÓN FÍSICA en establecimiento educacional. Sé preciso, práctico, respetuoso y directamente útil para la clase en cancha o gimnasio.';

      try {
        if (action === 'review') {
          const { data: rawParsed, usage: aiUsage, modelUsed } = await runStructuredInteraction<{
            verdict: string;
            verdictLabel: string;
            summary: string;
            curriculumAlignment: string;
            strengths: string[];
            gaps: string[];
            missingElements: string[];
            baseReference: string;
          }>({
            ai,
            model: MODEL_NAME,
            fallbackModels: MODEL_FALLBACK_CHAIN,
            thinkingLevel: 'low',
            fallbackTotalTokens: 2000,
            input: `Revisa rigurosamente la siguiente planificación contra las Bases Curriculares y Planes de Estudio del nivel declarado.\n\n${planPrompt}`,
            systemInstruction: `Eres un especialista en currículum chileno de Educación Física y Salud (MINEDUC, desde Sala Cuna hasta IV° Medio) y metodología del entrenamiento deportivo. ${modeContext}
Evalúa si la planificación:
1) "cumple": Cumple un estándar de calidad suficiente, coherente con el nivel, OA, progresión motriz, seguridad y evaluación.
2) "requiere_complementar": Corresponde al nivel pero tiene vacíos, incoherencias de tiempo/evaluación, falta de progresión o DUA.
3) "no_corresponde": Las actividades, cargas o exigencias no corresponden al nivel ni a los OA estipulados.
${EDITORIAL_FORMAT_RULES}
Responde estrictamente en español de Chile y solo en el esquema JSON solicitado.`,
            schema: {
              type: 'object',
              properties: {
                verdict: { type: 'string' },
                verdictLabel: { type: 'string' },
                summary: { type: 'string' },
                curriculumAlignment: { type: 'string' },
                strengths: { type: 'array', items: { type: 'string' } },
                gaps: { type: 'array', items: { type: 'string' } },
                missingElements: { type: 'array', items: { type: 'string' } },
                baseReference: { type: 'string' },
              },
              required: [
                'verdict',
                'verdictLabel',
                'summary',
                'curriculumAlignment',
                'strengths',
                'gaps',
                'missingElements',
                'baseReference',
              ],
            },
          });

          const parsed = {
            ...rawParsed,
            summary: formatPlanFieldText(rawParsed.summary || ''),
            curriculumAlignment: formatPlanFieldText(rawParsed.curriculumAlignment || ''),
            strengths: Array.isArray(rawParsed.strengths) ? rawParsed.strengths : [],
            gaps: Array.isArray(rawParsed.gaps) ? rawParsed.gaps : [],
            missingElements: Array.isArray(rawParsed.missingElements) ? rawParsed.missingElements : [],
          };

          await Promise.all([
            recordAiTokenUsage(client, {
              userId: user.id,
              action: 'review',
              model: modelUsed,
              promptTokens: aiUsage.promptTokens,
              outputTokens: aiUsage.outputTokens,
              thoughtTokens: aiUsage.thoughtTokens,
              totalTokens: aiUsage.totalTokens,
            }),
            saveCachedAiResponse(client, cacheKey, 'review', parsed),
          ]);
          const usage = await getUserAiTokenSummary(client, user, true);
          return jsonResponse({ action: 'review', data: parsed, cached: false, tokensCharged: aiUsage.totalTokens, usage });
        }

        if (action === 'suggest') {
          const { data: rawParsed, usage: aiUsage, modelUsed } = await runStructuredInteraction<{
            overview: string;
            suggestions: Array<{
              section: string;
              issue: string;
              recommendation: string;
              priority: string;
            }>;
          }>({
            ai,
            model: FAST_MODEL_NAME,
            fallbackModels: FAST_FALLBACK_CHAIN,
            thinkingLevel: 'minimal',
            fallbackTotalTokens: 1100,
            input: `Analiza la planificación y entrega sugerencias accionables de mejora metodológica, curricular, de seguridad e inclusión (DUA), detectando también posibles errores.\n\n${planPrompt}`,
            systemInstruction: `Eres un mentor pedagógico experto en Educación Física y Salud (MINEDUC Chile) y entrenamiento deportivo. ${modeContext}
Entrega entre 3 y 5 sugerencias concretas, priorizadas (alta, media, baja), evitando clichés genéricos y apuntando a cambios reales aplicables en cancha o gimnasio.
${EDITORIAL_FORMAT_RULES}
En cada "recommendation", redacta con claridad y separa pasos o focos con "\\n\\n" cuando corresponda.
Responde en español de Chile en el esquema JSON solicitado.`,
            schema: {
              type: 'object',
              properties: {
                overview: { type: 'string' },
                suggestions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      section: { type: 'string' },
                      issue: { type: 'string' },
                      recommendation: { type: 'string' },
                      priority: { type: 'string' },
                    },
                    required: ['section', 'issue', 'recommendation', 'priority'],
                  },
                },
              },
              required: ['overview', 'suggestions'],
            },
          });

          const parsed = {
            overview: formatPlanFieldText(rawParsed.overview || ''),
            suggestions: (Array.isArray(rawParsed.suggestions) ? rawParsed.suggestions : []).map((item) => ({
              ...item,
              issue: formatPlanFieldText(item.issue || ''),
              recommendation: formatPlanFieldText(item.recommendation || ''),
            })),
          };

          await Promise.all([
            recordAiTokenUsage(client, {
              userId: user.id,
              action: 'suggest',
              model: modelUsed,
              promptTokens: aiUsage.promptTokens,
              outputTokens: aiUsage.outputTokens,
              thoughtTokens: aiUsage.thoughtTokens,
              totalTokens: aiUsage.totalTokens,
            }),
            saveCachedAiResponse(client, cacheKey, 'suggest', parsed),
          ]);
          const usage = await getUserAiTokenSummary(client, user, true);
          return jsonResponse({ action: 'suggest', data: parsed, cached: false, tokensCharged: aiUsage.totalTokens, usage });
        }

        const { data: rawParsed, usage: aiUsage, modelUsed } = await runStructuredInteraction<{
          rationale: string;
          tonePreservationNotes: string;
          correctedFields: {
            objetivoClase: string;
            aptitudesHabilidades: string;
            actitudes: string;
            inicio: string;
            desarrollo: string;
            cierre: string;
            evaluacion: string;
            adaptacionesDUA: string;
          };
        }>({
          ai,
          model: MODEL_NAME,
          fallbackModels: MODEL_FALLBACK_CHAIN,
          thinkingLevel: 'low',
          fallbackTotalTokens: 2400,
          input: `Reflexiona sobre las Bases Curriculares del nivel y sobre la forma exacta en que escribe el usuario (su extensión, vocabulario, registro y estilo personal). Luego corrige y mejora la planificación conservando su voz natural, con párrafos bien espaciados y fáciles de leer en cancha.\n\n${planPrompt}`,
          systemInstruction: `Eres un editor pedagógico de Educación Física (MINEDUC Chile) y entrenamiento deportivo. ${modeContext}
REGLAS FUNDAMENTALES DE CORRECCIÓN NATURAL Y FORMATO EDITORIAL:
- Analiza el estilo de escritura del usuario y MANTÉN ese mismo tono natural.
- NO reescribas innecesariamente lo que ya está bien ni infles el texto con lenguaje artificial.
- Corrige errores de alineación curricular, progresión motriz, tiempos, seguridad, inclusión o evaluación.
- En "objetivoClase", redacta 1 párrafo claro y directo (Habilidad observable + Contenido del OA + Contexto motriz + Actitud).
- En "inicio", "desarrollo", "cierre", "evaluacion" y "adaptacionesDUA", separa SIEMPRE cada sub-bloque, actividad o criterio con doble salto de línea ("\\n\\n") para dar aire visual. Usa pasos numerados ("1. ...", "2. ...") o viñetas ("• ...") limpias cuando enumeres tareas o indicadores.
${EDITORIAL_FORMAT_RULES}
Responde en español de Chile y solo en el esquema JSON solicitado.`,
          schema: {
            type: 'object',
            properties: {
              rationale: { type: 'string' },
              tonePreservationNotes: { type: 'string' },
              correctedFields: {
                type: 'object',
                properties: {
                  objetivoClase: { type: 'string' },
                  aptitudesHabilidades: { type: 'string' },
                  actitudes: { type: 'string' },
                  inicio: { type: 'string' },
                  desarrollo: { type: 'string' },
                  cierre: { type: 'string' },
                  evaluacion: { type: 'string' },
                  adaptacionesDUA: { type: 'string' },
                },
                required: [
                  'objetivoClase',
                  'aptitudesHabilidades',
                  'actitudes',
                  'inicio',
                  'desarrollo',
                  'cierre',
                  'evaluacion',
                  'adaptacionesDUA',
                ],
              },
            },
            required: ['rationale', 'tonePreservationNotes', 'correctedFields'],
          },
        });

        const parsed = formatGeminiCorrectionResult(rawParsed);
        await Promise.all([
          recordAiTokenUsage(client, {
            userId: user.id,
            action: 'correct',
            model: modelUsed,
            promptTokens: aiUsage.promptTokens,
            outputTokens: aiUsage.outputTokens,
            thoughtTokens: aiUsage.thoughtTokens,
            totalTokens: aiUsage.totalTokens,
          }),
          saveCachedAiResponse(client, cacheKey, 'correct', parsed),
        ]);
        const usage = await getUserAiTokenSummary(client, user, true);
        return jsonResponse({ action: 'correct', data: parsed, cached: false, tokensCharged: aiUsage.totalTokens, usage });
      } catch (aiErr: unknown) {
        console.error('Gemini /api/gemini/plan error:', aiErr);
        const formatted = formatAiUpstreamError(aiErr);
        return jsonResponse({ error: formatted.message }, formatted.status);
      }
    }

    if (pathname === '/api/gemini/realtime' && method === 'POST') {
      const hasRealtimeGemini =
        user.systemRole === 'admin' || user.subscriptionTier === 'pro';
      if (!hasRealtimeGemini) {
        return jsonResponse(
          { error: 'El Pulso Pedagógico IA requiere tener Plan PRO activo. El Diagnóstico Curricular sigue disponible gratis.' },
          403
        );
      }

      if (!checkRateLimit(`gemini_realtime:${user.id}:${ctx.clientIp}`, 40)) {
        return jsonResponse(
          { error: 'Has alcanzado el límite temporal del Asistente IA. Espera unos minutos.' },
          429
        );
      }

      const body = await readJsonBody(request);
      const authorized = Boolean(body.authorized);
      const roleMode = (body.roleMode as UserRoleMode | undefined) ?? user.roleMode;
      const plan = body.plan as PlanPromptPayload | undefined;
      const referenceOAs = Array.isArray(body.referenceOAs) ? (body.referenceOAs as ReferenceOA[]) : [];
      const activeField = typeof body.activeField === 'string' ? body.activeField : '';

      if (!authorized) {
        return jsonResponse(
          { error: 'Activa primero el permiso del Asistente Pedagógico IA para consultar el pulso rápido.' },
          403
        );
      }
      if (!plan) {
        return jsonResponse({ error: 'Faltan los datos de la planificación.' }, 400);
      }

      const cacheKey = buildAiCacheFingerprint({
        action: 'realtime',
        roleMode,
        level: plan.level || '',
        durationMinutes: plan.durationMinutes ?? 90,
        unidad: plan.unidad || '',
        oaCodes: Array.isArray(plan.oaCodes) ? plan.oaCodes : [],
        objetivoClase: plan.objetivoClase || '',
        inicio: plan.inicio || '',
        desarrollo: plan.desarrollo || '',
        cierre: plan.cierre || '',
        evaluacion: plan.evaluacion || '',
        adaptacionesDUA: plan.adaptacionesDUA || '',
        extra: `${activeField}|fmt:v2|sc:${plan.studentCount ?? ''}`,
      });

      const cachedData = await getCachedAiResponse(client, cacheKey);
      if (cachedData) {
        await recordAiTokenUsage(client, {
          userId: user.id,
          action: 'realtime',
          model: 'cache',
          totalTokens: 0,
          cached: true,
        });
        const usage = await getUserAiTokenSummary(client, user, true);
        return jsonResponse({ data: cachedData, cached: true, tokensCharged: 0, usage });
      }

      const currentQuota = await getUserAiTokenSummary(client, user, false);
      if (!currentQuota.canRunAi) {
        return jsonResponse(
          {
            error: 'Alcanzaste tu cuota mensual de análisis IA. El Diagnóstico Curricular sigue activo sin límite.',
            usage: currentQuota,
          },
          429
        );
      }

      const ai = getGeminiClient(ctx.env);
      if (!ai) {
        return jsonResponse(
          { error: 'El Asistente Pedagógico IA no está disponible en este entorno por el momento.' },
          503
        );
      }

      const planPrompt = serializePlanForPrompt(plan, referenceOAs);
      const modeContext =
        roleMode === 'entrenador'
          ? 'Modo Entrenador Deportivo: prioriza carga RPE, densidad de estímulos, prevención de lesiones y especificidad técnico-táctica.'
          : roleMode === 'estudiante'
          ? 'Modo Estudiante de Pedagogía: sugiere mejoras claras y formativas alineadas a MINEDUC.'
          : 'Modo Docente escolar MINEDUC: prioriza alineación con OA, tiempos de sesión, inclusión DUA y seguridad.';

      try {
        const { data: rawParsed, usage: aiUsage, modelUsed } = await runStructuredInteraction<{
          pulseSummary: string;
          coherenceLevel: 'alta' | 'media' | 'baja';
          liveTips: Array<{
            id: string;
            field: 'objetivoClase' | 'aptitudesHabilidades' | 'inicio' | 'desarrollo' | 'cierre' | 'evaluacion' | 'adaptacionesDUA';
            fieldLabel: string;
            reason: string;
            suggestedText: string;
          }>;
        }>({
          ai,
          model: FAST_MODEL_NAME,
          fallbackModels: FAST_FALLBACK_CHAIN,
          thinkingLevel: 'minimal',
          fallbackTotalTokens: 900,
          input: `El usuario solicitó un pulso rápido sobre su planificación${activeField ? ` (foco actual: ${activeField})` : ''}. Entrega un pulso breve y entre 2 y 3 cambios puntuales listos para aplicar con un clic.\n\n${planPrompt}`,
          systemInstruction: `Eres un asistente rápido para profesores de Educación Física y entrenadores en Chile. ${modeContext}
REGLAS ESTRICTAS:
- Sé claro y conciso: cada motivo máximo 1 oración corta.
- Cada sugerencia debe apuntar a uno de estos campos exactos: objetivoClase, aptitudesHabilidades, inicio, desarrollo, cierre, evaluacion, adaptacionesDUA.
- "suggestedText" debe ser el texto concreto mejorado y listo para reemplazar ese campo manteniendo el tono del usuario, usando párrafos cortos separados por "\\n\\n" (doble salto de línea) y viñetas o pasos limpios cuando haya más de una actividad o criterio.
- Responde solo en español de Chile en el esquema JSON pedido.`,
          schema: {
            type: 'object',
            properties: {
              pulseSummary: { type: 'string' },
              coherenceLevel: { type: 'string' },
              liveTips: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    field: { type: 'string' },
                    fieldLabel: { type: 'string' },
                    reason: { type: 'string' },
                    suggestedText: { type: 'string' },
                  },
                  required: ['id', 'field', 'fieldLabel', 'reason', 'suggestedText'],
                },
              },
            },
            required: ['pulseSummary', 'coherenceLevel', 'liveTips'],
          },
        });

        const parsed = {
          pulseSummary: formatPlanFieldText(rawParsed.pulseSummary || ''),
          coherenceLevel:
            rawParsed.coherenceLevel === 'alta' || rawParsed.coherenceLevel === 'baja'
              ? rawParsed.coherenceLevel
              : 'media',
          liveTips: formatGeminiRealtimeTips(Array.isArray(rawParsed.liveTips) ? rawParsed.liveTips : []),
        };

        await Promise.all([
          recordAiTokenUsage(client, {
            userId: user.id,
            action: 'realtime',
            model: modelUsed,
            promptTokens: aiUsage.promptTokens,
            outputTokens: aiUsage.outputTokens,
            thoughtTokens: aiUsage.thoughtTokens,
            totalTokens: aiUsage.totalTokens,
          }),
          saveCachedAiResponse(client, cacheKey, 'realtime', parsed),
        ]);
        const usage = await getUserAiTokenSummary(client, user, true);
        return jsonResponse({ data: parsed, cached: false, tokensCharged: aiUsage.totalTokens, usage });
      } catch (aiErr: unknown) {
        console.error('Gemini /api/gemini/realtime error:', aiErr);
        const formatted = formatAiUpstreamError(aiErr);
        return jsonResponse({ error: formatted.message }, formatted.status);
      }
    }

    if (pathname === '/api/gemini/autocomplete' && method === 'POST') {
      const hasRealtimeGemini =
        user.systemRole === 'admin' || user.subscriptionTier === 'pro';
      if (!hasRealtimeGemini) {
        return jsonResponse(
          { error: 'El autocompletado IA requiere Plan PRO. El autocompletado rápido sigue disponible gratis.' },
          403
        );
      }

      if (!checkRateLimit(`autocomplete:${user.id}:${ctx.clientIp}`, 60)) {
        return jsonResponse(
          { error: 'Has alcanzado temporalmente el límite de autocompletado IA.' },
          429
        );
      }

      const body = await readJsonBody(request);
      const authorized = Boolean(body.authorized);
      if (!authorized) {
        return jsonResponse(
          { error: 'Activa primero el permiso del Asistente Pedagógico IA para usar el autocompletado.' },
          403
        );
      }

      const fieldName = typeof body.fieldName === 'string' ? body.fieldName.trim().slice(0, 80) : '';
      const fieldLabel = typeof body.fieldLabel === 'string' ? body.fieldLabel.trim().slice(0, 120) : fieldName;
      const currentText = typeof body.currentText === 'string' ? body.currentText.slice(-1200) : '';
      const roleMode = (body.roleMode as UserRoleMode | undefined) ?? user.roleMode;
      const plan = body.plan as PlanPromptPayload | undefined;

      if (!fieldName || currentText.trim().length < MIN_AUTOCOMPLETE_CHARS) {
        return jsonResponse({ data: { completion: '' } });
      }

      const tailSnippet = currentText.slice(-500);
      const autoCacheKey = buildAiCacheFingerprint({
        action: 'autocomplete',
        roleMode,
        level: plan?.level || '',
        durationMinutes: plan?.durationMinutes ?? 90,
        unidad: plan?.unidad || '',
        oaCodes: Array.isArray(plan?.oaCodes) ? plan.oaCodes : [],
        objetivoClase: fieldName,
        inicio: tailSnippet,
        desarrollo: '',
        cierre: '',
        evaluacion: '',
        adaptacionesDUA: '',
        extra: `ac:v1`,
      });

      const cachedAuto = await getCachedAiResponse(client, autoCacheKey);
      if (cachedAuto && typeof (cachedAuto as { completion?: unknown }).completion === 'string') {
        return jsonResponse({
          data: { completion: (cachedAuto as { completion: string }).completion },
          cached: true,
        });
      }

      const currentQuota = await getUserAiTokenSummary(client, user, false);
      if (!currentQuota.canRunAi) {
        return jsonResponse({ data: { completion: '' }, usage: currentQuota });
      }

      const ai = getGeminiClient(ctx.env);
      if (!ai) {
        return jsonResponse(
          { error: 'El Asistente Pedagógico IA no está disponible en este entorno por el momento.' },
          503
        );
      }

      const compactContext = plan
        ? `Nivel: ${plan.level || ''} | Unidad: ${plan.unidad || ''} | OA: ${(plan.oaCodes || []).join(', ')} | Duración: ${plan.durationMinutes ?? 90} min`
        : '';
      const modeContext =
        roleMode === 'entrenador'
          ? 'Modo Entrenador Deportivo: usa lenguaje técnico deportivo (series, carga RPE, pausas, estímulos técnico-tácticos).'
          : roleMode === 'estudiante'
          ? 'Modo Estudiante de Pedagogía en EF: redacta con claridad didáctica y alineación a las Bases Curriculares MINEDUC.'
          : 'Modo Docente de Educación Física en Chile: redacta de forma natural, clara y práctica para el patio o gimnasio.';

      try {
        const { data: parsed, usage: aiUsage, modelUsed } = await runStructuredInteraction<{ completion?: string }>({
          ai,
          model: FAST_MODEL_NAME,
          fallbackModels: FAST_FALLBACK_CHAIN,
          thinkingLevel: 'minimal',
          timeoutMs: 9_000,
          fallbackTotalTokens: 280,
          input: `Campo: "${fieldLabel}" (${fieldName}). ${compactContext}\nTexto actual:\n${currentText.slice(-900)}\nSugiere SOLO la continuación inmediata (6 a 20 palabras).`,
          systemInstruction: `Eres el asistente de autocompletado inline de PlanEFIcador en Chile. ${modeContext}
Devuelve SOLO la continuación en "completion" (JSON), sin repetir el texto previo, en español de Chile.`,
          schema: {
            type: 'object',
            properties: {
              completion: { type: 'string' },
            },
            required: ['completion'],
          },
        });

        const rawCompletion = typeof parsed.completion === 'string' ? parsed.completion : '';
        const completion = sanitizeAutocompleteSuggestion(currentText, rawCompletion);

        await Promise.all([
          recordAiTokenUsage(client, {
            userId: user.id,
            action: 'autocomplete',
            model: modelUsed,
            promptTokens: aiUsage.promptTokens,
            outputTokens: aiUsage.outputTokens,
            thoughtTokens: aiUsage.thoughtTokens,
            totalTokens: aiUsage.totalTokens,
          }),
          completion
            ? saveCachedAiResponse(client, autoCacheKey, 'autocomplete', { completion })
            : Promise.resolve(),
        ]);

        return jsonResponse({ data: { completion }, cached: false });
      } catch (aiErr: unknown) {
        console.error('Gemini /api/gemini/autocomplete error:', aiErr);
        return jsonResponse({ data: { completion: '' } });
      }
    }

    return jsonResponse({ error: 'Ruta API no encontrada.' }, 404);
  } catch (err: unknown) {
    console.error('API Error:', err);
    const errorObj = err as { status?: number; message?: string };
    const status = typeof errorObj?.status === 'number' && errorObj.status >= 400 && errorObj.status < 600
      ? errorObj.status
      : 500;
    return jsonResponse(
      { error: status === 429 ? 'Límite temporal alcanzado. Intenta en unos segundos.' : 'No se pudo completar la solicitud.' },
      status
    );
  }
}
