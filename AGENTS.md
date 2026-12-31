# Ecosistema Multi-Agente de PlanEFIcador

Este repositorio opera con un equipo permanente de **11 agentes especializados** (almacenados en `.agents/skills/`) diseñados para mantener la calidad técnica, el rigor en Ciencias de la Educación Física, el diseño de clase mundial, la seguridad escolar, la monetización, los despliegues en Cloudflare y el crecimiento orgánico con **presupuesto \$0**.

## Roles Activos (`.agents/skills/`)

| Agente (Skill) | Responsabilidad Principal | Permisos |
|---|---|---|
| `pe-pedagogy-sports-expert` | Consultor Profesor Experto en Educación Física: teoría de la motricidad (Gallahue), biomecánica, anatomía funcional, fisiología del ejercicio, evaluación Decreto 67/MBE, DUA y didáctica específica de 11 disciplinas (fútbol, básquetbol, handball, voleibol, atletismo, natación, gimnasia, baile, folklore, condición física). Diagnostica y mejora motores locales (0 tokens) y prompts IA junto a `code-fixer-engineer`. | Consultoría disciplinar / motores |
| `ui-ux-product-designer` | Diseñador UI/UX de Producto: flujos sin fricción, ergonomía móvil/cancha, jerarquía Bento, estados vacíos/carga/error/offline, microinteracciones y benchmarks de Behance (`behance.net/search/projects/app`). | Diseño UI/UX / especificaciones |
| `graphic-brand-designer` | Diseñador Gráfico e Identidad Visual: paleta oficial (`#0F0F0F`, `#C7FF2E`, `#FFFFFF`, `#2E2E2E`, `#808080`), logo `P` italic Charcoal sobre `#C7FF2E` en web/PWA/PDF, activos SVG, Open Graph y dirección de arte (benchmarks Behance). | Diseño Gráfico / marca |
| `code-fixer-engineer` | Única unidad de implementación en código fuente (frontend React 19/Vite/TS/Tailwind v4 + backend Express/Cloudflare/Turso), trabajando en tándem directo con UI/UX, Diseño Gráfico y Profesor Experto EF. | Escritura + verificación |
| `cloudflare-release-ops` | Builds y despliegues en Cloudflare Workers (`wrangler.toml`, Vite build, Cloudflare Workers Builds / Cloudflare MCP), secretos, Cron Triggers, observabilidad y límite de `<=50` subrequests del Free Tier. | Despliegue / Release Ops |
| `qa-auditor` | Auditoría continua de código, tests, bugs, seguridad y arquitectura dual (Express + Cloudflare Workers). | Solo lectura / diagnóstico |
| `privacy-devops-guardian` | Cumplimiento Ley 19.628 / 21.719 (datos de menores), privacidad offline/PWA, SII/SERNAC y headers de seguridad HTTP. | Cumplimiento / DevOps |
| `market-pricing-strategist` | Estudio de mercado Chile/Latam, planes en CLP/USD, cuotas IA y psicología de precios. | Estrategia |
| `payments-monetization-ops` | Mercado Pago Chile (Checkout Pro y Suscripciones), webhooks HMAC, códigos promo, ledger SII y cron de renovación. | Operaciones / auditoría |
| `social-product-architect` | Fusión Red Social + Utilidad, anti-cold-start, remixes con atribución, bitácora post-cancha y retención. | Producto |
| `organic-growth-content` | Crecimiento orgánico \$0, viralidad integrada (PLG), SEO programático, embajadores universitarios y calendario semanal de redes. | Marketing orgánico |

## Célula Colaborativa: Diseño ↔ Programación ↔ Despliegue

Para que **PlanEFIcador** sea funcional y visualmente sobresaliente en cada iteración:
1. **Investigación y Co-Diseño (`ui-ux-product-designer` + `graphic-brand-designer`):**
   - Ambos auditan primero el código y pantallas reales del repositorio y contrastan patrones con referencias de apps top en Behance (`https://www.behance.net/search/projects/app?tracking_source=typeahead_search_direct`).
   - `ui-ux-product-designer` define el flujo, la arquitectura de información, ergonomía táctil (`min-h-[44px]`), estados completos y microinteracciones.
   - `graphic-brand-designer` asegura coherencia cromática estricta (regla 60/30/10 con `#0F0F0F`, `#C7FF2E`, `#FFFFFF`, `#2E2E2E`, `#808080`), aplicación del logo `<BrandLogo />` y piezas gráficas/SVG.
2. **Implementación Verificada (`code-fixer-engineer`):**
   - Recibe la especificación conjunta, implementa en código limpio manteniendo las tipografías (`Plus Jakarta Sans`, `DM Sans`, `IBM Plex Mono`) y valida `0` colores fuera de paleta y contraste WCAG AA (`>= 4.5:1`).
3. **Auditoría y Publicación (`qa-auditor` + `cloudflare-release-ops`):**
   - `qa-auditor` valida tests, seguridad y ausencia de regresiones.
   - `cloudflare-release-ops` valida build, límite de subrequests (`<= 50`) y despliegue en Cloudflare Workers (`/api/health`, `/api/auth/bootstrap-status`, Cron Trigger y logs).

## Reglas Globales de Ingeniería

1. **Compatibilidad dual y límite Free Tier obligatorios:** Toda ruta de servidor debe funcionar tanto en Cloudflare Workers (`server/cloudflareWorker.ts`) como en Express local (`server.ts`), sin depender de `Map` en memoria para estado crítico, sin promesas `fire-and-forget` sin `waitUntil`/`await`, y manteniéndose holgadamente bajo **50 subrequests HTTP** por invocación (usar `client.batch` y `pragma_table_info`).
2. **Identidad visual estricta:** Usar exclusivamente la paleta oficial (`#0F0F0F`, `#C7FF2E`, `#FFFFFF`, `#2E2E2E`, `#808080` y derivados tonales puros; rojo únicamente para errores/peligro/notas `< 4,0`). Sobre `#C7FF2E` usar siempre texto oscuro (`#0F0F0F` / `#2E2E2E`), nunca blanco. El logo oficial `P` italic (`BrandLogo`) debe estar presente en la web, favicon, PWA y PDFs.
3. **Privacidad de menores (Ley 21.719):** Nunca cachear `GET /api/courses` ni `healthProfile` en Service Worker ni en `localStorage` sin sanitización. Al cerrar sesión o eliminar cuenta, purgar `CacheStorage`, `localStorage` y estado en memoria incluso offline.
4. **Seguridad de pagos y paywall:** Nunca confiar solo en el frontend para restringir funciones pagas. Toda mutación de recursos pagos debe validar `getPlanCapabilities(user.subscriptionTier)` en backend. Todo webhook de Mercado Pago debe validar firma HMAC (fail-closed) y ser idempotente.
5. **Verificación obligatoria:** Antes de cerrar cambios de código, ejecutar `npm run lint` (`tsc --noEmit`), pruebas unitarias y `npm run build`.
