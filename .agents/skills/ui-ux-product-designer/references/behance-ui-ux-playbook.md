# Playbook de Referencias UI/UX — Benchmark Behance & Apps Modernas (2025–2026)

Fuente principal de inspiración continua:
- **Behance App Projects:** `https://www.behance.net/search/projects/app?tracking_source=typeahead_search_direct`
- **Complementos de patrones móviles:** Mobbin, Pageflows, Material 3 Expressive, Apple HIG.

## Patrones Ganadores Observados en Apps Top (Deporte, Fitness, Productividad y Comunidad)

### 1. Arquitectura de Navegación y Pulgar (Thumb-Zone)
- **Bottom Navigation concisa (4–5 destinos máximo):** ícono + etiqueta corta, con estado activo inequívoco (pill oscuro `#0F0F0F` con acento `#C7FF2E`).
- **Acciones rápidas en Home (Bento Grid):** tarjetas asimétricas de 2 columnas en móvil y 12 columnas en desktop que exponen la acción del día ("Siguiente clase", "Modo Cancha", "Crear borrador") sin navegar 3 menús.
- **Sheets y Drawers nativos en móvil:** usar bottom sheets (`MobileMoreSheet`, drawers de chat/comentarios) en lugar de modales pesados de escritorio.

### 2. Polaridad Claro/Oscuro Inteligente
- **Espacio de trabajo editorial (Planificador, Cursos, Feed):** fondo claro puro (`#FAFAFA` / `#FFFFFF`) con tipografía `#0F0F0F` y bordes `#E5E5E5` para lectura cómoda y baja fatiga al redactar clases largas.
- **Contextos de ejecución y foco (Modo Clase en Cancha, Hero, Cards destacados):** modo oscuro estructurado (`#0F0F0F` + tarjetas elevadas `#1B1B1B` / `#2E2E2E`) con números grandes en `#FFFFFF` y acentos críticos en `#C7FF2E`.

### 3. Tipografía y Ritmo de Datos
- **Display expresivo (`Plus Jakarta Sans`)** para titulares cortos con `tracking-tight` y jerarquía inmediata.
- **Texto funcional (`DM Sans`)** con interlineado generoso (`leading-relaxed`) en bloques pedagógicos.
- **Datos deportivos y curriculares (`IBM Plex Mono` + `tabular-nums`)** para cronómetros, notas `1,0–7,0`, porcentajes de cobertura OA, cargas sRPE y precios en CLP.

### 4. Microinteracciones con Propósito
- Transiciones rápidas (`180–260ms`, curva `[0.16, 1, 0.3, 1]`) en cambios de tab, modales y confirmaciones de guardado.
- Feedback háptico/visual inmediato en acciones de 1 toque (like, guardar en colección, marcar presente en cancha, aplicar sugerencia IA).
- Evitar glassmorphism excesivo sobre tablas densas o efectos que degraden rendimiento en teléfonos Android gama media usados en colegios de Chile.

### 5. Checklist Rápido Pre-Handoff a `code-fixer-engineer`
- [ ] ¿Se puede completar la tarea principal en <= 3 toques desde móvil (`375px`)?
- [ ] ¿Todos los botones interactivos tienen `min-h-[44px]` o área táctil cómoda?
- [ ] ¿Hay un único CTA visualmente dominante por pantalla/tarjeta?
- [ ] ¿Los estados vacío, cargando, error y offline están cubiertos con copy humano en español de Chile?
- [ ] ¿El contraste cumple WCAG AA (`>= 4.5:1`), especialmente sobre `#C7FF2E` (siempre texto `#0F0F0F` / `#2E2E2E`, nunca blanco)?
