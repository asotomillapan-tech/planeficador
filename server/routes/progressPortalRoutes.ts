import crypto from 'node:crypto';
import type { Client } from '@libsql/client';
import type { AuthUser } from '../../src/types.ts';
import { getPlanCapabilities } from '../../src/utils/subscriptionLogic.ts';

export interface ProgressPortalRouteHelpers {
  jsonResponse: (body: unknown, status?: number, extraHeaders?: Record<string, string>) => Response;
  readJsonBody: (request: Request) => Promise<Record<string, unknown>>;
  checkRateLimit: (key: string, maxRequests: number) => boolean;
  resolvePublicOrigin: (request: Request) => string;
}

const PORTAL_PRIVACY_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Cache-Control': 'private, no-store',
};

function hashPortalPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPortalPin(pin: string, storedHash: string): boolean {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function buildPortalPayloadFromRow(row: Record<string, unknown>) {
  let snap: Record<string, unknown> = {};
  try {
    snap = JSON.parse(String(row.snapshot_json || '{}')) as Record<string, unknown>;
  } catch {
    snap = {};
  }

  const ownerIsPro = String(row.subscription_tier || '') === 'pro';
  const includeAttendance = Number(row.include_attendance) === 1;
  const includeGrades = Number(row.include_grades) === 1;
  const includeFitness = Number(row.include_fitness) === 1;

  return {
    token: String(row.token),
    studentName: String(row.student_name || 'Estudiante'),
    courseName: String(row.course_name || 'Grupo'),
    institutionName: String(row.institution || 'PlanEFIcador'),
    institutionSubtitle:
      ownerIsPro && row.institution_subtitle ? String(row.institution_subtitle) : null,
    institutionAccentColor:
      ownerIsPro && row.institution_accent_color ? String(row.institution_accent_color) : null,
    coachName: String(row.coach_name || 'Docente / Entrenador'),
    updatedAt: String(row.created_at),
    includeAttendance,
    attendancePct:
      includeAttendance && typeof snap.attendancePct === 'number'
        ? snap.attendancePct
        : undefined,
    includeGrades,
    averageGrade:
      includeGrades && typeof snap.averageGrade === 'number' ? snap.averageGrade : null,
    grades: includeGrades && Array.isArray(snap.grades) ? snap.grades : [],
    includeFitness,
    fitnessRecords:
      includeFitness && Array.isArray(snap.fitnessRecords) ? snap.fitnessRecords : [],
    recentWeeklyLoad: Array.isArray(snap.recentWeeklyLoad) ? snap.recentWeeklyLoad : [],
  };
}

/**
 * Public read-only tokenized endpoints:
 * - GET /api/public/progress/:token (returns portal or requiresPin challenge)
 * - POST /api/public/progress/:token/unlock (verifies PIN via scrypt + rate limiting)
 */
export async function handlePublicProgressPortalRoute(params: {
  request?: Request;
  pathname: string;
  method: string;
  clientIp: string;
  client: Client;
  helpers: ProgressPortalRouteHelpers;
}): Promise<Response | null> {
  const { request, pathname, method, clientIp, client, helpers } = params;
  const getMatch =
    method === 'GET' ? pathname.match(/^\/api\/public\/progress\/([A-Za-z0-9_-]{16,80})$/) : null;
  const unlockMatch =
    method === 'POST'
      ? pathname.match(/^\/api\/public\/progress\/([A-Za-z0-9_-]{16,80})\/unlock$/)
      : null;

  if (!getMatch && !unlockMatch) return null;

  const token = (getMatch ?? unlockMatch)![1];

  if (unlockMatch) {
    // Strict per-IP + token rate limit to prevent PIN brute-force
    if (!helpers.checkRateLimit(`public-progress-pin:${clientIp}:${token}`, 8)) {
      return helpers.jsonResponse(
        { error: 'Demasiados intentos de PIN. Espera unos minutos antes de volver a intentar.' },
        429,
        PORTAL_PRIVACY_HEADERS
      );
    }
  } else if (!helpers.checkRateLimit(`public-progress:${clientIp}`, 60)) {
    return helpers.jsonResponse(
      { error: 'Demasiadas consultas seguidas. Intenta nuevamente en unos momentos.' },
      429,
      PORTAL_PRIVACY_HEADERS
    );
  }

  const linkRes = await client.execute({
    sql: `SELECT l.token, l.student_name, l.course_name, l.include_grades, l.include_fitness,
                 l.include_attendance, l.snapshot_json, l.pin_hash, l.created_at, l.expires_at, l.revoked_at,
                 u.name AS coach_name, u.institution, u.institution_subtitle, u.institution_accent_color,
                 u.subscription_tier
          FROM progress_share_links l
          LEFT JOIN users u ON u.id = l.owner_user_id
          WHERE l.token = ?
          LIMIT 1`,
    args: [token],
  });
  if (linkRes.rows.length === 0) {
    return helpers.jsonResponse(
      { error: 'Este enlace de progreso no existe o fue eliminado.' },
      404,
      PORTAL_PRIVACY_HEADERS
    );
  }

  const row = linkRes.rows[0] as Record<string, unknown>;
  if (row.revoked_at) {
    return helpers.jsonResponse(
      { error: 'Este enlace fue revocado por el profesor o entrenador.' },
      410,
      PORTAL_PRIVACY_HEADERS
    );
  }
  const nowIso = new Date().toISOString();
  if (row.expires_at && String(row.expires_at) < nowIso) {
    return helpers.jsonResponse(
      { error: 'Este enlace de progreso ya expiró.' },
      410,
      PORTAL_PRIVACY_HEADERS
    );
  }

  const pinHash = row.pin_hash ? String(row.pin_hash) : '';

  if (getMatch && pinHash) {
    return helpers.jsonResponse(
      {
        requiresPin: true,
        portalMeta: {
          courseName: String(row.course_name || 'Grupo'),
          institutionName: String(row.institution || 'PlanEFIcador'),
          coachName: String(row.coach_name || 'Docente / Entrenador'),
          updatedAt: String(row.created_at),
        },
      },
      200,
      PORTAL_PRIVACY_HEADERS
    );
  }

  if (unlockMatch) {
    const body = request ? await helpers.readJsonBody(request) : {};
    const rawPin = String(body.pin || '').trim();
    if (pinHash && (!/^\d{4,6}$/.test(rawPin) || !verifyPortalPin(rawPin, pinHash))) {
      return helpers.jsonResponse(
        { error: 'PIN incorrecto. Verifica el código con tu profesor o entrenador.' },
        401,
        PORTAL_PRIVACY_HEADERS
      );
    }
    return helpers.jsonResponse(
      { portal: buildPortalPayloadFromRow(row) },
      200,
      PORTAL_PRIVACY_HEADERS
    );
  }

  return helpers.jsonResponse(
    {
      requiresPin: false,
      portal: buildPortalPayloadFromRow(row),
    },
    200,
    PORTAL_PRIVACY_HEADERS
  );
}

/**
 * Authenticated owner routes for /api/progress-links (GET, POST, DELETE /:token).
 */
export async function handleAuthenticatedProgressPortalRoutes(params: {
  request: Request;
  pathname: string;
  method: string;
  user: AuthUser;
  client: Client;
  helpers: ProgressPortalRouteHelpers;
}): Promise<Response | null> {
  const { request, pathname, method, user, client, helpers } = params;

  if (pathname === '/api/progress-links' && method === 'GET') {
    const res = await client.execute({
      sql: `SELECT token, course_id, student_id, student_name, course_name,
                   include_grades, include_fitness, include_attendance, pin_hash, created_at, expires_at
            FROM progress_share_links
            WHERE owner_user_id = ? AND revoked_at IS NULL
            ORDER BY created_at DESC
            LIMIT 200`,
      args: [user.id],
    });
    const links = res.rows.map((r) => ({
      token: String(r.token),
      courseId: String(r.course_id),
      studentId: String(r.student_id),
      studentName: String(r.student_name),
      courseName: String(r.course_name),
      includeGrades: Number(r.include_grades) === 1,
      includeFitness: Number(r.include_fitness) === 1,
      includeAttendance: Number(r.include_attendance) === 1,
      hasPin: Boolean(r.pin_hash),
      createdAt: String(r.created_at),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
    }));
    return helpers.jsonResponse({ links });
  }

  if (pathname === '/api/progress-links' && method === 'POST') {
    const caps = getPlanCapabilities(user.subscriptionTier);
    if (!caps.canUseClientPortal && user.systemRole !== 'admin') {
      return helpers.jsonResponse(
        { error: 'El Portal Privado de Progreso está disponible en Plan Entrenador y PRO.' },
        403
      );
    }

    const activeCountRes = await client.execute({
      sql: `SELECT COUNT(*) AS cnt FROM progress_share_links WHERE owner_user_id = ? AND revoked_at IS NULL`,
      args: [user.id],
    });
    const activeCount = Number(activeCountRes.rows[0]?.cnt ?? 0);
    if (user.systemRole !== 'admin' && activeCount >= caps.maxClientPortals) {
      return helpers.jsonResponse(
        {
          error: `Alcanzaste el límite de ${caps.maxClientPortals} portales activos de tu plan. Revoca enlaces antiguos o pasa a PRO para portales ilimitados.`,
        },
        403
      );
    }

    const body = await helpers.readJsonBody(request);
    const courseId = String(body.courseId || '').trim().slice(0, 80);
    const studentId = String(body.studentId || '').trim().slice(0, 80);
    const studentName = String(body.studentName || '').trim().slice(0, 80);
    const courseName = String(body.courseName || '').trim().slice(0, 100);
    if (!courseId || !studentId || !studentName || !courseName) {
      return helpers.jsonResponse(
        { error: 'Faltan datos del estudiante o grupo para generar el portal.' },
        400
      );
    }

    const rawPin = typeof body.pin === 'string' ? body.pin.trim() : '';
    if (rawPin && !/^\d{4,6}$/.test(rawPin)) {
      return helpers.jsonResponse(
        { error: 'El PIN opcional debe tener entre 4 y 6 dígitos numéricos.' },
        400
      );
    }
    const pinHash = rawPin ? hashPortalPin(rawPin) : null;

    const requestedDays = Number(body.expiresInDays);
    const safeExpiryDays =
      Number.isFinite(requestedDays) && requestedDays >= 7 && requestedDays <= 180
        ? Math.round(requestedDays)
        : 30;

    const includeGrades = body.includeGrades !== false;
    const includeFitness = body.includeFitness !== false;
    const includeAttendance = body.includeAttendance !== false;

    // Strictly allowlist safe non-medical fields only (never store health/notes/RUT/payments)
    const rawSnap = (body.snapshot && typeof body.snapshot === 'object'
      ? body.snapshot
      : {}) as Record<string, unknown>;
    const safeGrades = Array.isArray(rawSnap.grades)
      ? rawSnap.grades.slice(0, 40).map((g) => {
          const item = g as Record<string, unknown>;
          return {
            title: String(item.title || 'Evaluación').slice(0, 80),
            score: Math.max(1, Math.min(7, Number(item.score || 0))),
            date: String(item.date || '').slice(0, 10),
            category: String(item.category || 'Práctica').slice(0, 30),
          };
        })
      : [];
    const safeFitness = Array.isArray(rawSnap.fitnessRecords)
      ? rawSnap.fitnessRecords.slice(0, 40).map((f) => {
          const item = f as Record<string, unknown>;
          return {
            testId: String(item.testId || 'circuito_oa').slice(0, 40),
            phase: String(item.phase || 'diagnostica').slice(0, 20),
            value: Number(item.value || 0),
            grade: Math.max(1, Math.min(7, Number(item.grade || 0))),
            date: String(item.date || '').slice(0, 10),
          };
        })
      : [];
    const safeWeeklyLoad = Array.isArray(rawSnap.recentWeeklyLoad)
      ? rawSnap.recentWeeklyLoad.slice(0, 8).map((w) => {
          const item = w as Record<string, unknown>;
          return {
            weekLabel: String(item.weekLabel || '').slice(0, 24),
            totalLoad: Math.max(0, Math.round(Number(item.totalLoad || 0))),
            avgRpe: Math.max(0, Math.min(10, Number(item.avgRpe || 0))),
            sessionsCount: Math.max(0, Math.round(Number(item.sessionsCount || 0))),
          };
        })
      : [];

    const safeSnapshot = {
      attendancePct:
        typeof rawSnap.attendancePct === 'number'
          ? Math.max(0, Math.min(100, Math.round(rawSnap.attendancePct)))
          : undefined,
      averageGrade:
        typeof rawSnap.averageGrade === 'number'
          ? Math.max(1, Math.min(7, Math.round(rawSnap.averageGrade * 10) / 10))
          : null,
      grades: safeGrades,
      fitnessRecords: safeFitness,
      recentWeeklyLoad: safeWeeklyLoad,
    };

    const token = crypto.randomBytes(24).toString('base64url');
    const nowDate = new Date();
    const now = nowDate.toISOString();
    const expiresAt = new Date(
      nowDate.getTime() + safeExpiryDays * 24 * 60 * 60 * 1000
    ).toISOString();

    await client.execute({
      sql: `INSERT INTO progress_share_links (
              token, owner_user_id, course_id, student_id, student_name, course_name,
              include_grades, include_fitness, include_attendance, snapshot_json, pin_hash, created_at, expires_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        token,
        user.id,
        courseId,
        studentId,
        studentName,
        courseName,
        includeGrades ? 1 : 0,
        includeFitness ? 1 : 0,
        includeAttendance ? 1 : 0,
        JSON.stringify(safeSnapshot),
        pinHash,
        now,
        expiresAt,
      ],
    });

    const origin = helpers.resolvePublicOrigin(request);
    const portalUrl = `${origin}/progreso/${encodeURIComponent(token)}`;
    return helpers.jsonResponse(
      {
        link: {
          token,
          courseId,
          studentId,
          studentName,
          courseName,
          includeGrades,
          includeFitness,
          includeAttendance,
          hasPin: Boolean(pinHash),
          createdAt: now,
          expiresAt,
        },
        portalUrl,
      },
      201
    );
  }

  const revokeProgressMatch = pathname.match(/^\/api\/progress-links\/([A-Za-z0-9_-]{16,80})$/);
  if (revokeProgressMatch && method === 'DELETE') {
    const token = revokeProgressMatch[1];
    const now = new Date().toISOString();
    const res = await client.execute({
      sql: `UPDATE progress_share_links
            SET revoked_at = ?
            WHERE token = ? AND owner_user_id = ? AND revoked_at IS NULL`,
      args: [now, token, user.id],
    });
    if ((res.rowsAffected ?? 0) === 0) {
      return helpers.jsonResponse({ error: 'Enlace no encontrado o ya revocado.' }, 404);
    }
    return helpers.jsonResponse({ ok: true });
  }

  return null;
}
