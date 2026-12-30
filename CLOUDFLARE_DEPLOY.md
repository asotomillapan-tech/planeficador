# Despliegue de Muvik en Cloudflare Workers

Muvik está configurado para desplegarse en **Cloudflare Workers con Static Assets** (`wrangler.toml` + `server/cloudflareWorker.ts`), sirviendo el frontend SPA desde `./dist` y la API `/api/*` conectada a **Turso** mediante `@libsql/client/web`.

> Nota: `wrangler.toml` mantiene `name = "planeficador"` para conservar intactos el Worker existente, el dominio conectado y los Secrets configurados en Cloudflare.

## 1. Requisitos previos

- Repositorio Git (GitHub o GitLab) con este proyecto.
- Cuenta en [Cloudflare](https://dash.cloudflare.com/) (plan gratuito compatible).
- Base de datos creada en **Turso** (`TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`).
- Clave de **Google Gemini** (`GEMINI_API_KEY`) para cuentas con plan **Plus** o **Pro**.

## 2. Despliegue automático desde Git (Cloudflare Workers Builds)

1. En **Cloudflare Dashboard**, ve a **Workers & Pages → Create → Import a repository**.
2. Selecciona el repositorio de **Muvik** (`asotomillapan-tech/planeficador`).
3. Configura los comandos:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
4. En **Settings → Variables and Secrets** agrega los siguientes **Secrets** (cifrados):

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Sí | URL de tu base Turso (`libsql://...turso.io` o `https://...turso.io`) |
| `TURSO_AUTH_TOKEN` | Sí | Token de acceso de Turso |
| `APP_URL` | Recomendada | URL pública de la app (ej. `https://muvik.cl` o `https://planeficador.cl`) para enlaces de pago y correos |
| `GEMINI_API_KEY` | Para Plus/Pro | API Key de Gemini para funciones de IA |
| `GOOGLE_CLIENT_ID` | Para Google OAuth | Web Client ID de Google Cloud Console (habilita "Continuar con Google") |
| `RESEND_API_KEY` | Para correos | API Key de Resend (plan gratuito: 3.000 correos/mes) para recuperación de contraseña, bienvenida, recibos y recordatorios |
| `EMAIL_FROM` | Para correos | Remitente verificado en Resend (ej. `Muvik <hola@tudominio.cl>` o `Muvik <onboarding@resend.dev>` para pruebas) |
| `MERCADOPAGO_ACCESS_TOKEN` | Para pagos MP | Access Token de producción Mercado Pago Chile |
| `MERCADOPAGO_WEBHOOK_SECRET` | Obligatoria con MP | Secreto HMAC de webhook Mercado Pago (rechaza webhooks sin firma válida) |
| `PAYMENT_BANK_INFO` | Opcional | Datos de cuenta bancaria para transferencias manuales |
| `ADMIN_INITIAL_PASSWORD` | Recomendada | Contraseña inicial de administrador (se solicita rotar en primer acceso) |
| `ADMIN_SETUP_TOKEN` | Solo si omites clave inicial | Token secreto (>=16 caracteres) requerido para habilitar `/api/auth/admin-setup` |

5. Guarda y lanza el despliegue (**Save and Deploy**). El Worker incluye un **Cron Trigger diario** (`0 12 * * *` UTC) para reconciliar suscripciones vencidas y enviar recordatorios automáticos.

## 3. Despliegue manual con Wrangler CLI

```bash
npm install
npm run deploy:cloudflare
```

Para configurar los secrets por terminal:

```bash
npx wrangler secret put TURSO_DATABASE_URL
npx wrangler secret put TURSO_AUTH_TOKEN
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put EMAIL_FROM
npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN
npx wrangler secret put MERCADOPAGO_WEBHOOK_SECRET
```

## 4. Rutas y verificación post-despliegue

- **Inicio promocional**: `/`
- **Ingreso, Google OAuth, registro abierto y recuperación**: `/login` y `/registro`
- **Perfiles públicos compartibles**: `/u/<usuario>` (sin necesidad de iniciar sesión)
- **Panel administrador (cuentas, pagos y keys)**: `/app/admin` (solo cuenta administradora)
- **Mapa del sitio SEO**: `/sitemap.xml`
- **Estado de la API y base de datos**: `/api/health`
