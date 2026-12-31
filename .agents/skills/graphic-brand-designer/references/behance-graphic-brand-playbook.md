# Playbook de Dirección de Arte y Diseño Gráfico — Benchmark Behance (2025–2026)

Fuente principal de referencia continua:
- **Behance App & Brand Showcase:** `https://www.behance.net/search/projects/app?tracking_source=typeahead_search_direct`

## Estándares Gráficos de Apps Sport-Tech y Productividad de Alto Impacto

### 1. Regla de Equilibrio Cromático (60 / 30 / 10)
- **60% Superficies Limpias (`#FFFFFF`, `#FAFAFA`, `#F4F4F4`):** dan aire, legibilidad y aspecto editorial profesional.
- **30% Contraste Estructural (`#0F0F0F`, `#2E2E2E`, `#808080`):** aporta autoridad, seriedad docente y solidez deportiva.
- **10% Chispa de Marca (`#C7FF2E`):** concentra la atención exactamente en el logo, la acción clave y las métricas ganadoras. Si todo es verde neón, nada destaca.

### 2. Construcción de Marca e Isotipo Minimalista
- **Escalabilidad extrema:** el isotipo `P` italic debe reconocerse al instante desde un favicon de `16×16 px` hasta una pantalla de splash PWA de `512×512 px` sin detalles frágiles ni trazos finos que desaparezcan.
- **Sensación de movimiento:** la inclinación hacia la derecha (`-15°`) evoca zancada, impulso y progreso físico; evitar añadir sombras sucias, bordes gruesos o adornos que rompan el minimalismo.

### 3. Iconografía, Ilustraciones y Fotografía
- **Iconografía UI:** trazo uniforme con `lucide-react` (`stroke-width` limpio), siempre heredando `#0F0F0F`, `#2E2E2E`, `#808080`, `#FFFFFF` o `#C7FF2E` según la polaridad del contenedor.
- **Gráficos vectoriales y Empty States:** priorizar geometría limpia, siluetas monocromáticas (`#0F0F0F` / `#2E2E2E`) con un único acento `#C7FF2E`, evitando ilustraciones stock genéricas con colores ajenos a la marca.
- **Open Graph y Social Assets (`1200×630` y `1080×1920`):** fondo `#0F0F0F` o `#FFFFFF`, logo `<BrandLogo />` visible en esquina superior, titular en `Plus Jakarta Sans` ExtraBold y una tarjeta/badge en `#C7FF2E`.

### 4. Checklist de Auditoría Visual (antes de entregar a `code-fixer-engineer`)
- [ ] ¿0 colores fuera de la paleta oficial y sus derivados puros?
- [ ] ¿`<BrandLogo />` visible y consistente en headers web, favicon, PWA y PDF?
- [ ] ¿El verde `#C7FF2E` siempre lleva texto/íconos oscuros (`#0F0F0F` / `#2E2E2E`) y nunca blanco?
- [ ] ¿El balance visual respeta la regla 60/30/10 sin saturar la pantalla?
- [ ] ¿Los correos HTML y PDFs exportados reflejan exactamente la misma marca que la app web?
