---
tags:
  - proyecto/fosforo
  - portal
  - novedades
  - ui
type: app-changelog
area: aplicaciones
status: vigente
created: 2026-12-29
updated: 2026-12-29
related:
  - "[[00-README|0101 Portal]]"
---

# Novedades - 2026-12-29 - Tarjetas del catálogo

## Que se implemento

Se corrigió la presentación de las tarjetas de aplicaciones compartidas por el portal y Cancionero para evitar que los textos se pierdan en los límites de la tarjeta.

### Comportamiento nuevo

- **Sin textos recortados:** títulos, descripciones, categorías y el enlace de detalle pueden envolver dentro de la tarjeta. La descripción ya no conserva el margen nativo de párrafo y el pie de tarjeta queda alineado al fondo cuando sobra altura.
- **Estado adaptable:** cuando la tarjeta mide `16rem` o menos de ancho, el estado se ubica debajo del título. La decisión usa el ancho real de la tarjeta mediante una container query, por lo que también funciona en grillas bento y en distintos breakpoints.
- **Componente compartido:** el ajuste se aplica en `src/packages/ui/src/portal-app-card.tsx` y `src/packages/ui/src/catalog.css`, por lo que mejora también las tarjetas de Cancionero sin duplicar estilos.

## Validación

Se ejecutaron `pnpm --filter @repo/ui check-types`, `pnpm --filter @repo/ui lint`, `pnpm --filter @repo/ui build`, `pnpm --filter portal test:unit` (7 archivos, 25 tests), `pnpm --filter portal check-types`, `pnpm --filter portal build`, `pnpm --filter cancionero check-types` y `pnpm --filter cancionero build`. También se revisó `/apps` con Firefox headless en 1440 y 390 px: las tarjetas estrechas muestran el estado debajo del título, los textos envuelven sin recortarse y el pie de tarjeta permanece visible.
