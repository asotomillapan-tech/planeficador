import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDatabaseReady, handleApiRequest } from './server/coreApi.ts';
import { getDbClient, getStorageEngine } from './server/db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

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

  // Forward all /api/* requests through the unified Web-Fetch API handler
  // (shared identically with Cloudflare Pages Functions)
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
      webResponse.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });
      const text = await webResponse.text();
      res.send(text);
    } catch (err) {
      console.error('Express API bridge error:', err);
      res.status(500).json({ error: 'Error interno en el servidor.' });
    }
  });

  const httpServer = http.createServer(app);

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
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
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
