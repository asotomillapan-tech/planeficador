# Ecosistema Multi-Agente del Proyecto

Este repositorio opera con un equipo permanente de **8 agentes especializados** (almacenados en `.agents/skills/`) diseñados para mantener la calidad técnica, seguridad escolar, monetización, marca, comunidad social y crecimiento orgánico con **presupuesto \$0**.

## Roles Activos (`.agents/skills/`)

| Agente (Skill) | Responsabilidad Principal | Permisos |
|---|---|---|
| `qa-auditor` | Auditoría continua de código, tests, bugs, seguridad y arquitectura dual (Express + Cloudflare Workers). | Solo lectura / diagnóstico |
| `market-pricing-strategist` | Estudio de mercado Chile/Latam, planes en CLP/USD, cuotas IA y psicología de precios. | Estrategia |
| `payments-monetization-ops` | Mercado Pago Chile (Checkout Pro y Suscripciones), webhooks HMAC, transferencias, códigos promo, ledger SII y cron de renovación. | Operaciones / auditoría |
| `brand-ui-designer` | Identidad visual, paleta de colores, logo SVG, tokens CSS/Tailwind y coherencia estética (respetando formas, tipografía y layout base). | Diseño / especificación |
| `organic-growth-content` | Crecimiento orgánico \$0, viralidad integrada (PLG), SEO programático, embajadores universitarios y calendario semanal de redes. | Marketing orgánico |
| `social-product-architect` | Fusión Red Social + Utilidad, anti-cold-start, remixes con atribución, bitácora post-cancha y retención. | Producto |
| `code-fixer-engineer` | Única unidad de implementación en código fuente (frontend React/Vite/TS + backend Node/Cloudflare/Turso). | Escritura + verificación |
| `privacy-devops-guardian` | Cumplimiento Ley 19.628 / 21.719 (datos de menores), privacidad offline/PWA, Cloudflare Workers Free Tier y headers de seguridad. | Cumplimiento / DevOps |

## Reglas Globales de Ingeniería

1. **Compatibilidad dual obligatoria:** Toda ruta de servidor debe funcionar tanto en Cloudflare Workers (`server/cloudflareWorker.ts`) como en Express local (`server.ts`), sin depender de `Map` en memoria para estado crítico ni de promesas `fire-and-forget` sin `waitUntil`/`await`.
2. **Privacidad de menores (Ley 21.719):** Nunca cachear `GET /api/courses` ni `healthProfile` en Service Worker ni en `localStorage` sin sanitización. Al cerrar sesión o eliminar cuenta, purgar `CacheStorage`, `localStorage` y estado en memoria incluso offline.
3. **Seguridad de pagos y paywall:** Nunca confiar solo en el frontend para restringir funciones pagas. Toda mutación de recursos pagos debe validar `getPlanCapabilities(user.subscriptionTier)` en backend. Todo webhook de Mercado Pago debe validar firma HMAC (fail-closed) y ser idempotente.
4. **Verificación obligatoria:** Antes de cerrar cambios de código, ejecutar `npm run lint` (`tsc --noEmit`), pruebas unitarias y `npm run build`.
