import { createClient } from '@libsql/client/web';
import type { Client } from '@libsql/client';
import { handleApiRequest, type ApiEnv } from '../../server/coreApi.ts';

interface CloudflarePagesEnv extends ApiEnv {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  GEMINI_API_KEY?: string;
  ADMIN_INITIAL_PASSWORD?: string;
}

interface CloudflarePagesContext {
  request: Request;
  env: CloudflarePagesEnv;
}

function normalizeTursoWebUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('libsql://')) {
    return `https://${trimmed.slice('libsql://'.length)}`;
  }
  return trimmed;
}

let cachedUrl = '';
let cachedToken = '';
let cachedClient: Client | null = null;

function getTursoWebClient(env: CloudflarePagesEnv): Client {
  const rawUrl = env.TURSO_DATABASE_URL?.trim() || '';
  const authToken = env.TURSO_AUTH_TOKEN?.trim() || '';

  if (!rawUrl || !authToken) {
    throw new Error(
      'Faltan variables TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en Cloudflare Pages Secrets.'
    );
  }

  const normalizedUrl = normalizeTursoWebUrl(rawUrl);
  if (cachedClient && cachedUrl === normalizedUrl && cachedToken === authToken) {
    return cachedClient;
  }

  cachedClient = createClient({
    url: normalizedUrl,
    authToken,
  }) as unknown as Client;
  cachedUrl = normalizedUrl;
  cachedToken = authToken;
  return cachedClient;
}

export async function onRequest(context: CloudflarePagesContext): Promise<Response> {
  const { request, env } = context;

  if (!env.TURSO_DATABASE_URL?.trim() || !env.TURSO_AUTH_TOKEN?.trim()) {
    return new Response(
      JSON.stringify({
        error:
          'Configuración pendiente en Cloudflare Pages: define TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en Settings → Environment variables.',
      }),
      {
        status: 503,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  const clientIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';

  return handleApiRequest(request, {
    getDb: () => getTursoWebClient(env),
    storageEngine: 'turso',
    env: {
      GEMINI_API_KEY: env.GEMINI_API_KEY,
      ADMIN_INITIAL_PASSWORD: env.ADMIN_INITIAL_PASSWORD,
      TURSO_DATABASE_URL: env.TURSO_DATABASE_URL,
      TURSO_AUTH_TOKEN: env.TURSO_AUTH_TOKEN,
    },
    clientIp,
  });
}
