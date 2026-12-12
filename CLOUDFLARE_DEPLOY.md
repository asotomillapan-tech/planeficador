# Despliegue de PlanEFIcador en Cloudflare Pages

PlanEFIcador está listo para desplegarse en **Cloudflare Pages** con **Cloudflare Pages Functions** (`/functions/api/[[path]].ts`) conectado directamente a **Turso** mediante `@libsql/client/web`.

## 1. Requisitos previos

- Repositorio Git (GitHub o GitLab) con este proyecto.
- Cuenta en [Cloudflare](https://dash.cloudflare.com/) (plan gratuito compatible).
- Base de datos creada en **Turso** (`TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`).
- Clave de **Google Gemini** (`GEMINI_API_KEY`) para cuentas con plan **Plus** o **Pro**.

## 2. Despliegue automático desde Git (recomendado)

1. En **Cloudflare Dashboard**, ve a **Workers & Pages → Create → Pages → Connect to Git**.
2. Selecciona el repositorio de **PlanEFIcador**.
3. Configura el build:
   - **Framework preset**: `Vite` (o `None`)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. En **Settings → Functions → Compatibility flags**, asegúrate de tener habilitado `nodejs_compat` (ya declarado en `wrangler.toml`).
5. En **Settings → Environment variables (Production y Preview)** agrega los siguientes **Secrets** (cifrados):

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `TURSO_DATABASE_URL` | Sí | URL de tu base Turso (`libsql://...turso.io` o `https://...turso.io`) |
| `TURSO_AUTH_TOKEN` | Sí | Token de acceso de Turso |
| `GEMINI_API_KEY` | Para Plus/Pro | API Key de Gemini para funciones de IA |
| `ADMIN_INITIAL_PASSWORD` | Opcional | Contraseña inicial de administrador si deseas sobrescribir el valor por defecto |

6. Guarda y lanza el despliegue (**Save and Deploy**).

## 3. Despliegue manual con Wrangler CLI

```bash
npm install
npm run build
npx wrangler pages deploy dist --project-name planeficador
```

Para configurar los secrets por terminal:

```bash
npx wrangler pages secret put TURSO_DATABASE_URL --project-name planeficador
npx wrangler pages secret put TURSO_AUTH_TOKEN --project-name planeficador
npx wrangler pages secret put GEMINI_API_KEY --project-name planeficador
```

## 4. Rutas y verificación post-despliegue

- **Inicio promocional**: `/`
- **Ingreso y registro `@ufromail.cl`**: `/login` y `/registro`
- **Perfiles públicos compartibles**: `/u/<usuario>` (sin necesidad de iniciar sesión)
- **Panel administrador (activar planes Plus / Pro)**: `/app/admin` (solo `a.sotomillapan@gmail.com`)
- **Estado de la API y base de datos**: `/api/health`
