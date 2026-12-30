import type { Client } from '@libsql/client';

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Permanently removes a user account and all associated personal, pedagogical,
 * coaching, health/client, and shared-portal records across all tables.
 */
export async function deleteUserAndRelatedData(client: Client, userId: string): Promise<void> {
  await client.batch(
    [
      { sql: 'DELETE FROM sessions WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM progress_share_links WHERE owner_user_id = ?', args: [userId] },
      { sql: 'DELETE FROM user_feedback WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM plan_collections WHERE owner_id = ?', args: [userId] },
      { sql: 'DELETE FROM collab_section_comments WHERE author_id = ?', args: [userId] },
      { sql: 'DELETE FROM collab_plan_versions WHERE author_id = ?', args: [userId] },
      { sql: 'DELETE FROM feed_likes WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM feed_comments WHERE author_id = ?', args: [userId] },
      { sql: 'DELETE FROM feed_posts WHERE author_id = ?', args: [userId] },
      {
        sql: 'DELETE FROM friendships WHERE requester_id = ? OR addressee_id = ?',
        args: [userId, userId],
      },
      {
        sql: 'DELETE FROM user_follows WHERE follower_id = ? OR following_id = ?',
        args: [userId, userId],
      },
      { sql: 'DELETE FROM code_redemptions WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM payment_orders WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM lesson_plans WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM courses WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM calendar_events WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM annual_units WHERE user_id = ?', args: [userId] },
      { sql: 'DELETE FROM collab_messages WHERE sender_id = ?', args: [userId] },
      {
        sql: 'DELETE FROM collab_invitations WHERE inviter_id = ? OR invitee_id = ?',
        args: [userId, userId],
      },
      {
        sql: 'DELETE FROM user_notifications WHERE user_id = ? OR actor_id = ?',
        args: [userId, userId],
      },
      { sql: 'DELETE FROM collab_rooms WHERE owner_id = ?', args: [userId] },
      { sql: 'DELETE FROM ai_token_usage WHERE user_id = ?', args: [userId] },
      {
        sql: 'DELETE FROM referrals WHERE referrer_user_id = ? OR referred_user_id = ?',
        args: [userId, userId],
      },
      { sql: 'DELETE FROM users WHERE id = ?', args: [userId] },
    ],
    'write'
  );
}

/**
 * Builds a complete, portable JSON export of the authenticated user's data
 * (excluding sensitive server-side credentials such as password hashes or session tokens).
 */
export async function buildPersonalDataExport(
  client: Client,
  userId: string
): Promise<Record<string, unknown>> {
  const [
    userRes,
    plansRes,
    coursesRes,
    eventsRes,
    unitsRes,
    linksRes,
    feedbackRes,
  ] = await Promise.all([
    client.execute({
      sql: `SELECT id, email, name, handle, role_mode, subscription_tier, role_title,
                   institution, city, specialty, bio, created_at
            FROM users WHERE id = ? LIMIT 1`,
      args: [userId],
    }),
    client.execute({
      sql: `SELECT id, title, level, subject, status, is_public, payload_json, created_at, updated_at
            FROM lesson_plans WHERE user_id = ? ORDER BY updated_at DESC`,
      args: [userId],
    }),
    client.execute({
      sql: `SELECT id, name, level, context, institution, payload_json, updated_at
            FROM courses WHERE user_id = ? ORDER BY updated_at DESC`,
      args: [userId],
    }),
    client.execute({
      sql: `SELECT id, title, event_date, type, payload_json
            FROM calendar_events WHERE user_id = ? ORDER BY event_date DESC`,
      args: [userId],
    }),
    client.execute({
      sql: `SELECT id, title, year, semester, payload_json, updated_at
            FROM annual_units WHERE user_id = ? ORDER BY updated_at DESC`,
      args: [userId],
    }),
    client.execute({
      sql: `SELECT token, course_id, student_id, student_name, course_name,
                   include_grades, include_fitness, include_attendance, created_at, expires_at, revoked_at
            FROM progress_share_links WHERE owner_user_id = ? ORDER BY created_at DESC`,
      args: [userId],
    }),
    client.execute({
      sql: `SELECT id, category, section, subject, description, status, created_at
            FROM user_feedback WHERE user_id = ? ORDER BY created_at DESC`,
      args: [userId],
    }),
  ]);

  const userRow = userRes.rows[0] ?? null;

  return {
    schemaVersion: 'planeficador-export-v1',
    exportedAt: new Date().toISOString(),
    account: userRow
      ? {
          id: String(userRow.id),
          email: String(userRow.email),
          name: String(userRow.name),
          handle: String(userRow.handle),
          roleMode: String(userRow.role_mode),
          subscriptionTier: String(userRow.subscription_tier),
          roleTitle: String(userRow.role_title ?? ''),
          institution: String(userRow.institution ?? ''),
          city: String(userRow.city ?? ''),
          specialty: String(userRow.specialty ?? ''),
          bio: String(userRow.bio ?? ''),
          createdAt: String(userRow.created_at ?? ''),
        }
      : null,
    lessonPlans: plansRes.rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      level: String(r.level),
      subject: String(r.subject),
      status: String(r.status),
      isPublic: Number(r.is_public) === 1,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      data: safeParseJson<Record<string, unknown>>(r.payload_json, {}),
    })),
    coursesAndClients: coursesRes.rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      level: String(r.level),
      context: String(r.context),
      institution: String(r.institution),
      updatedAt: String(r.updated_at),
      data: safeParseJson<Record<string, unknown>>(r.payload_json, {}),
    })),
    calendarEvents: eventsRes.rows.map((r) => {
      const data = safeParseJson<Record<string, unknown>>(r.payload_json, {});
      return {
        id: String(r.id),
        title: String(r.title),
        date: String(r.event_date ?? data.date ?? ''),
        startTime: String(data.startTime ?? ''),
        endTime: String(data.endTime ?? ''),
        type: String(r.type),
        data,
      };
    }),
    annualUnits: unitsRes.rows.map((r) => {
      const data = safeParseJson<Record<string, unknown>>(r.payload_json, {});
      return {
        id: String(r.id),
        title: String(r.title),
        year: Number(r.year ?? data.year ?? 0),
        level: String(data.level ?? ''),
        semester: String(r.semester),
        updatedAt: String(r.updated_at),
        data,
      };
    }),
    progressShareLinks: linksRes.rows.map((r) => ({
      tokenPrefix: `${String(r.token).slice(0, 8)}…`,
      studentName: String(r.student_name),
      courseName: String(r.course_name),
      includeGrades: Number(r.include_grades) === 1,
      includeFitness: Number(r.include_fitness) === 1,
      includeAttendance: Number(r.include_attendance) === 1,
      createdAt: String(r.created_at),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      revokedAt: r.revoked_at ? String(r.revoked_at) : null,
    })),
    feedbackReports: feedbackRes.rows.map((r) => ({
      id: String(r.id),
      category: String(r.category),
      section: String(r.section),
      subject: String(r.subject),
      description: String(r.description),
      status: String(r.status),
      createdAt: String(r.created_at),
    })),
  };
}
