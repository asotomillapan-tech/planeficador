# Checklist de Liberación en Cloudflare Workers (`planeficador`)

## Pre-Deploy (antes de push / `npx wrangler deploy`)
1. `npm run lint` (`tsc --noEmit`) — 0 errores de TypeScript.
2. Tests unitarios (`paymentLogic.test.ts`, `promoCodeLogic.test.ts`, `realtimeCollabLogic.test.ts`, etc.) — 100% aprobados.
3. `npm run build` — genera `./dist` incluyendo `public/icon.svg`, PNGs PWA y assets de `src/assets`.
4. **Auditoría de subrequests Free Tier (< 50):**
   - `ensureDatabaseReady` NO debe iterar `client.execute` por decenas de `ALTER TABLE`. Debe usar `client.batch` + `SELECT name FROM pragma_table_info(...)`.
   - Verificar que `wrangler.toml` conserva `name = "planeficador"`, `compatibility_flags = ["nodejs_compat"]` y `run_worker_first = ["/api/*", "/sitemap.xml", "/progreso/*"]`.

## Variables y Secrets en Cloudflare Dashboard (`Settings → Variables and Secrets`)
| Secret | Uso |
|---|---|
| `TURSO_DATABASE_URL` | Base de datos Turso (`libsql://...` o `https://...`) |
| `TURSO_AUTH_TOKEN` | Token de autenticación Turso |
| `APP_URL` | URL pública (`https://planeficador.cl`) |
| `GEMINI_API_KEY` | Asistente Pedagógico IA (Plus/Pro) |
| `GOOGLE_CLIENT_ID` | Inicio de sesión con Google (GIS Web Client ID) |
| `RESEND_API_KEY` | Correos automáticos (OTP, bienvenida, recibos, recordatorios) |
| `EMAIL_FROM` | Remitente verificado (ej. `PlanEFIcador <hola@planeficador.cl>`) |
| `MERCADOPAGO_ACCESS_TOKEN` | Pagos y suscripciones Mercado Pago Chile |
| `MERCADOPAGO_WEBHOOK_SECRET` | Verificación HMAC obligatoria (fail-closed) |
| `ADMIN_SETUP_TOKEN` | Solo si se usa activación inicial web (>=16 chars) |

## Post-Deploy Smoke Check
- [ ] Check GitHub `Workers Builds: planeficador` en estado `success`.
- [ ] `GET /api/health` responde `200 OK` con `storageEngine: "turso"`.
- [ ] `GET /api/auth/bootstrap-status` responde `200 OK`.
- [ ] Login existente + registro nuevo responden `200`/`201` sin errores `Too many subrequests`.
- [ ] `GET /sitemap.xml` responde `200 OK`.
- [ ] Cron Trigger `0 12 * * *` visible en Triggers del Worker.
