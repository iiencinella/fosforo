# portal

## 1.1.0

### Minor Changes

- 864d96e: Adapta la cabecera y el hero del portal a la experiencia web móvil.
- 826083a: Agrega consentimiento visible de privacidad y errores accesibles en los formularios de contacto y feedback, incorpora `PortalFeedbackForm` con fallback nativo, unifica el contrato de errores del portal, publica `/privacidad` con canal `contacto@fosforo.com.ar` y corrige el copy de la interfaz tocada.
- 1c419c2: Implementa rate limit distribuido en Supabase con hash HMAC de IP, bucket global restrictivo, fallback local acotado, limpieza y retención de 12 meses con `pg_cron`, remitente Resend configurable por `PORTAL_EMAIL_FROM` y reenvío de correos entrantes de Resend Inbound mediante webhook firmado con guarda anti-bucle e idempotencia.
- 4e4a7fe: Agrega SEO técnico al portal: URLs canónicas absolutas sin query ni barra final, `robots.txt` y `sitemap.xml` generados en build, datos estructurados JSON-LD (Organization, WebSite, BreadcrumbList, Article, CollectionPage y WebPage), `og:locale` con dimensiones de imagen y `noindex` automático en previews. Actualiza el objetivo de accesibilidad a WCAG 2.2 AA con skip link al contenido principal, filtrado del catálogo anunciado por `aria-live`, breadcrumbs con `aria-current`, `/equipo` en el footer y enlaces únicos en el 404. En `@repo/ui`, `TeamMemberAvatar` trata como decorativas las imágenes sin `imageAlt` y `portal.css` agrega los estilos del skip link con la excepción documentada del video del hero.

### Patch Changes

- ace71d0: Deshabilita el botón de envío de los formularios de contacto y feedback hasta aceptar el aviso de privacidad, manteniendo el HTML inicial habilitado para conservar el fallback sin JavaScript.
- e26c774: Corrige la categoría de Chatbot, el enlace de WhatsApp, la versión de `/api/health` y evita errores falsos cuando falla auditoría o email después de persistir.
- a8cf620: Corrige el desborde de texto en las tarjetas de aplicaciones y muestra el estado debajo del título cuando la tarjeta es estrecha.
- Updated dependencies [864d96e]
- Updated dependencies [ace71d0]
- Updated dependencies [826083a]
- Updated dependencies [1c419c2]
- Updated dependencies [4e4a7fe]
- Updated dependencies [a8cf620]
  - @repo/ui@0.3.0
  - @repo/env@0.0.1

## 1.0.3

### Patch Changes

- a8760fd: Fix deployment 404: revert vercel.json build overrides (the Build Output API was being copied as flat static files) and set the canonical `site` to the production domain `https://www.fosforo.com.ar` (the previous value `fosforo.org` belongs to an unrelated site).
- b9f55b2: Build the shared UI package before compiling the portal so Vercel can resolve its workspace exports from a clean checkout.
- c6697ef: Performance: optimize card and cover images through `astro:assets` (WebP at 800/1600px instead of full-size ~1.8MB PNGs, cutting ~12MB from the home payload), replace the non-composited `box-shadow` glow animation on `.app-card`/`.card` with a composited `opacity` pulse on pseudo-elements, and hydrate the site header with `client:idle` instead of `client:load` to unblock the initial render. Adds `sharp` as a direct dependency so Astro can process images in the build.
- Updated dependencies [1a836d6]
  - @repo/ui@0.2.0

## 1.0.2

### Patch Changes

- 0e92e92: Prevent Vitest files from being treated as Astro API routes during the portal build.

## 1.0.1

### Patch Changes

- Updated dependencies [1434aae]
  - @repo/ui@0.1.0
