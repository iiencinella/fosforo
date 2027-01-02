---
tags:
  - proyecto/fosforo
  - portal
  - novedades
  - seo
  - accesibilidad
type: app-changelog
area: aplicaciones
status: vigente
created: 2027-01-02
updated: 2027-01-02
related:
  - "[[00-README|0101 Portal]]"
---

# Novedades - 2027-01-02 - SEO técnico y accesibilidad WCAG 2.2 AA

## Que se implemento

### SEO técnico

- **Helpers centralizados en `src/lib/seo.ts`:** canonical absoluto contra el origen configurado (`https://www.fosforo.com.ar`) sin query, hash ni barra final; builders de JSON-LD; `robots.txt` y sitemap. Nunca se usa el host del request, así que los previews canonicalizan a producción.
- **`robots.txt` y `sitemap.xml`:** endpoints prerenderizados (`src/pages/robots.txt.ts`, `src/pages/sitemap.xml.ts`) con 9 rutas fijas (incluye `/contacto` y `/feedback`, que se renderizan en servidor), las apps visibles y las novedades publicadas con `lastmod`. Excluye `/404` y `/api/`. Se descartó `@astrojs/sitemap` porque solo lista páginas prerenderizadas.
- **Metadatos en `Head.astro`/`BaseLayout.astro`:** `og:locale=es_AR`, `og:image:alt` con dimensiones de la imagen por defecto, `article:*` en novedades, y un único JSON-LD en `@graph` con `Organization` + `WebSite` más `BreadcrumbList`, `Article`, `CollectionPage`/`ItemList` y `WebPage` según la página. `serializeJsonLd` escapa `<`.
- **Previews no indexables:** `noindex, nofollow` salvo con `VERCEL_ENV=production`; la variable se declaró en `globalEnv` de `turbo.json`.
- **Sin datos inventados:** no se publican `sameAs` ni `SoftwareApplication`. Se retiró `twitter:site="@fosforo"` porque la cuenta no existe; queda como pendiente documentado.
- **Resúmenes de novedades:** `summarizeBody` (`src/lib/content-text.ts`) reemplaza el corte crudo de Markdown en la meta description, tarjetas y JSON-LD.

### Accesibilidad (objetivo WCAG 2.2 AA)

- **Skip link:** "Saltar al contenido principal" como primer elemento enfocable de `BaseLayout`, hacia `<main id="contenido-principal" tabindex="-1">` en las 12 páginas, con `scroll-margin-top` para no quedar bajo el header fijo (criterio 2.4.11). Estilos compartidos en `@repo/ui`.
- **Catálogo:** región `aria-live="polite"` que anuncia "Mostrando N aplicaciones de la categoría X"; el script de filtros se reinicia en cada `astro:page-load` y limpia sus listeners en `astro:before-swap` para seguir funcionando con las transiciones de Astro.
- **Breadcrumbs:** `aria-current="page"` en el ítem actual y `aria-label="Breadcrumb"` unificado.
- **`/equipo`:** el placeholder con el logo pasa a ser decorativo (`alt=""`); `TeamMemberAvatar` ya no inventa "Foto de ...". El footer ahora enlaza `/equipo` y `/privacidad`.
- **404:** enlaces "Abrir sección" con `aria-label` único por tarjeta; la página es `noindex`.

### Decisiones registradas

- El video del hero se mantiene en reproducción continua y **sin** control de pausa, también con `prefers-reduced-motion`: excepción aceptada a WCAG 2.2.2 (ADR-0101-PORTAL-014) y comentada en `portal.css`.
- `lang="es"` se mantiene; el objetivo documentado de accesibilidad pasa de WCAG 2.1 AA a WCAG 2.2 AA (NFR-0101-PORTAL-004).
- La cuenta de Twitter/X todavía no existe; cuando se cree, restaurar `twitter:site` y evaluar `Organization.sameAs`.

## Validación

- `pnpm --filter portal test:unit` → 11 archivos, 73 tests en verde (33 nuevos de `seo.test.ts` y `content-text.test.ts`).
- `pnpm --filter portal check-types` → 0 errores; `pnpm --filter @repo/ui check-types`, `lint` y `test:unit` → OK (20 tests).
- `pnpm --filter portal build` → genera `robots.txt` y `sitemap.xml` con 38 URLs; el canonical de cada página coincide con el sitemap; con `VERCEL_ENV=production` no se emite `noindex` y sin esa variable sí.
- Pendiente manual: auditoría Lighthouse/axe y lector de pantalla (checklist en `13-Runbook-Operativo.md`).
