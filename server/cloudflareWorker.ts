import { createClient } from '@libsql/client/web';
import type { Client } from '@libsql/client';
import {
  ensureDatabaseReady,
  handleApiRequest,
  handleSitemapRequest,
  type ApiEnv,
} from './coreApi.ts';

interface AssetsFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface CloudflareWorkerEnv extends ApiEnv {
  ASSETS?: AssetsFetcher;
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  GEMINI_API_KEY?: string;
  ADMIN_INITIAL_PASSWORD?: string;
  APP_URL?: string;
  MERCADOPAGO_ACCESS_TOKEN?: string;
  MERCADOPAGO_WEBHOOK_SECRET?: string;
  PAYMENT_BANK_INFO?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
}

function normalizeTursoWebUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('libsql://')) {
    return `https://${trimmed.slice('libsql://'.length)}`;
  }
  return trimmed;
}

function createTursoWebClient(env: CloudflareWorkerEnv): Client {
  const rawUrl = env.TURSO_DATABASE_URL?.trim() || '';
  const authToken = env.TURSO_AUTH_TOKEN?.trim() || '';

  if (!rawUrl || !authToken) {
    throw new Error(
      'Faltan variables TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en Cloudflare Workers Secrets.'
    );
  }

  return createClient({
    url: normalizeTursoWebUrl(rawUrl),
    authToken,
  }) as unknown as Client;
}

export default {
  async fetch(request: Request, env: CloudflareWorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/sitemap.xml' && request.method.toUpperCase() === 'GET') {
      if (env.TURSO_DATABASE_URL?.trim() && env.TURSO_AUTH_TOKEN?.trim()) {
        const db = createTursoWebClient(env);
        await ensureDatabaseReady(db, env);
        return handleSitemapRequest(request, db, env.APP_URL);
      }
      return new Response(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${url.origin}/</loc></url><url><loc>${url.origin}/catalogo</loc></url></urlset>`,
        { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
      );
    }

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      if (!env.TURSO_DATABASE_URL?.trim() || !env.TURSO_AUTH_TOKEN?.trim()) {
        return new Response(
          JSON.stringify({
            error:
              'Configuración pendiente en Cloudflare: define TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en Settings → Variables and Secrets.',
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

      const db = createTursoWebClient(env);

      return handleApiRequest(request, {
        getDb: () => db,
        storageEngine: 'turso',
        env: {
          GEMINI_API_KEY: env.GEMINI_API_KEY,
          ADMIN_INITIAL_PASSWORD: env.ADMIN_INITIAL_PASSWORD,
          TURSO_DATABASE_URL: env.TURSO_DATABASE_URL,
          TURSO_AUTH_TOKEN: env.TURSO_AUTH_TOKEN,
          APP_URL: env.APP_URL,
          MERCADOPAGO_ACCESS_TOKEN: env.MERCADOPAGO_ACCESS_TOKEN,
          MERCADOPAGO_WEBHOOK_SECRET: env.MERCADOPAGO_WEBHOOK_SECRET,
          PAYMENT_BANK_INFO: env.PAYMENT_BANK_INFO,
          RESEND_API_KEY: env.RESEND_API_KEY,
          EMAIL_FROM: env.EMAIL_FROM,
        },
        clientIp,
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
