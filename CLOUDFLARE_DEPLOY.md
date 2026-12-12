# Despliegue de PlanEFIcador en Cloudflare Workers

PlanEFIcador está configurado para desplegarse en **Cloudflare Workers con Static Assets** (`wrangler.toml` + `server/cloudflareWorker.ts`), sirviendo el frontend SPA desde `./dist` y la API `/api/*` conectada a **Turso** mediante `@libsql/client/web`.

## 1. Requisitos previos

- Repositorio Git (GitHub o GitLab) con este proyecto.
- Cuenta en [Cloudflare](https://dash.cloudflare.com/) (plan gratuito compatible).
- Base de datos creada en **Turso** (`TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`).
- Clave de **Google Gemini** (`GEMINI_API_KEY`) para cuentas con plan **Plus** o **Pro**.

## 2. Despliegue automático desde Git (Cloudflare Workers Builds)

1. En **Cloudflare Dashboard**, ve a **Workers & Pages → Create → Import a repository**.
2. Selecciona el repositorio de **PlanEFIcador**.
3. Configura los comandos:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
4. En **Settings → Variables and Secrets** agrega los siguientes **Secrets** (cifrados):

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Sí | URL de tu base Turso (`libsql://...turso.io` o `https://...turso.io`) |
| `TURSO_AUTH_TOKEN` | Sí | Token de acceso de Turso |
| `GEMINI_API_KEY` | Para Plus/Pro | API Key de Gemini para funciones de IA |
| `ADMIN_INITIAL_PASSWORD` | Opcional | Contraseña inicial de administrador si deseas sobrescribir el valor por defecto |

5. Guarda y lanza el despliegue (**Save and Deploy**).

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
```

## 4. Rutas y verificación post-despliegue

- **Inicio promocional**: `/`
- **Ingreso y registro `@ufromail.cl`**: `/login` y `/registro`
- **Perfiles públicos compartibles**: `/u/<usuario>` (sin necesidad de iniciar sesión)
- **Panel administrador (cuentas y keys)**: `/app/admin` (solo `a.sotomillapan@gmail.com`)
- **Estado de la API y base de datos**: `/api/health`
