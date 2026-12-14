import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { ensureDatabaseReady, handleApiRequest, handleSitemapRequest } from './server/coreApi.ts';
import { getDbClient, getStorageEngine } from './server/db.ts';
import { attachRealtimeWebSocketServer } from './server/realtimeHub.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  try {
    await ensureDatabaseReady(getDbClient(), process.env);
    console.log(`PlanEFIcador database ready (engine: ${getStorageEngine()})`);
  } catch (err) {
    console.error('Database initialization warning:', err);
  }

  // Dynamic SEO Sitemap XML
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const protocol = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${protocol}://${req.headers.host || `localhost:${PORT}`}`;
      const webRequest = new Request(`${origin}/sitemap.xml`, { method: 'GET' });
      const client = getDbClient();
      await ensureDatabaseReady(client, process.env);
      const xmlRes = await handleSitemapRequest(webRequest, client, process.env.APP_URL);
      res.status(xmlRes.status);
      xmlRes.headers.forEach((value, key) => res.setHeader(key, value));
      res.send(await xmlRes.text());
    } catch (err) {
      console.error('Sitemap generation error:', err);
      res.status(500).send('Error generating sitemap');
    }
  });

  // Forward all /api/* requests through the unified Web-Fetch API handler
  app.all('/api/*', async (req, res) => {
    try {
      const protocol = req.protocol === 'https' ? 'https' : 'http';
      const origin = `${protocol}://${req.headers.host || `localhost:${PORT}`}`;
      const targetUrl = new URL(req.originalUrl, origin);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) {
        if (typeof v === 'string') {
          headers.set(k, v);
        } else if (Array.isArray(v)) {
          headers.set(k, v.join(', '));
        }
      }

      const method = req.method.toUpperCase();
      const hasBody = method !== 'GET' && method !== 'HEAD';
      const bodyStr = hasBody && req.body !== undefined ? JSON.stringify(req.body) : undefined;

      const webRequest = new Request(targetUrl.toString(), {
        method,
        headers,
        body: bodyStr,
      });

      const webResponse = await handleApiRequest(webRequest, {
        getDb: getDbClient,
        storageEngine: getStorageEngine(),
        env: process.env,
        clientIp: req.ip || 'unknown',
      });

      res.status(webResponse.status);
      const getSetCookie = (webResponse.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
      const setCookies = typeof getSetCookie === 'function' ? getSetCookie.call(webResponse.headers) : [];
      webResponse.headers.forEach((value, key) => {
        if (key.toLowerCase() === 'set-cookie') return;
        res.setHeader(key, value);
      });
      if (setCookies.length > 0) {
        res.setHeader('Set-Cookie', setCookies);
      } else {
        const singleCookie = webResponse.headers.get('set-cookie');
        if (singleCookie) res.setHeader('Set-Cookie', singleCookie);
      }

      const text = await webResponse.text();
      const acceptEncoding = String(req.headers['accept-encoding'] || '');
      const shouldGzip =
        method !== 'HEAD' &&
        text.length >= 1024 &&
        /\bgzip\b/i.test(acceptEncoding) &&
        !res.getHeader('Content-Encoding');

      if (shouldGzip) {
        const compressed = zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 6 });
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.send(compressed);
      } else {
        res.send(text);
      }
    } catch (err) {
      console.error('Express API bridge error:', err);
      res.status(500).json({ error: 'Error interno en el servidor.' });
    }
  });

  const httpServer = http.createServer(app);
  attachRealtimeWebSocketServer(httpServer, getDbClient);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distPath, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PlanEFIcador server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start PlanEFIcador server:', err);
  process.exit(1);
});
