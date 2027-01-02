---
tags:
  - proyecto/fosforo
  - portal
  - arquitectura
  - especificación-tecnica
  - aplicación
type: app-tech-spec
area: aplicaciónes
status: vigente
created: 2026-03-07
updated: 2027-01-02
related:
  - "[[00-README|0101 Portal]]"
---

# Especificación Tecnica - 0101 Portal

## Herramientas y tecnologias

- Plataforma: WEB
- Framework principal: Astro para routing, render híbrido y endpoints.
- Lenguaje principal: TypeScript.
- Herramientas de build: Astro build, pnpm y Turborepo.
- Testing: Vitest para lógica y componentes aislados; tests de integración/smoke a definir cuando exista workspace.

## Arquitectura tecnica

- Patrón de arquitectura: web app por capas con páginas Astro, componentes UI reutilizables, servicios de aplicación y endpoints server-side.
- Modulos principales: `home/catalog`, `news`, `contact`, `feedback`, `developer-guide`, `error-pages`, `api`, `observability`, `shared-ui`.
- Dependencias compartidas: `@repo/ui`, `@repo/tailwind-config`, contratos utilitarios compartidos y futuras capacidades de observabilidad/autenticación del ecosistema.

## Modelos de datos

- Modelo 1: catálogo de aplicaciónes manual en `src/content/apps-catalog/` con frontmatter versionado (`slug`, `name`, `resume`, `category`, `status`) y cuerpo Markdown por app. `category` se valida con `z.enum` contra las categorías canónicas de `src/lib/catalog-categories.ts`; `groupCatalogEntries` agrupa en el orden editorial y falla explícitamente ante una categoría desconocida en lugar de ocultar la app. Chatbot pertenece a `herramienta`.
- Modelo 2: novedades editoriales manuales en `src/content/novedades/` con frontmatter versionado (`titulo`, `slug`, `autor`, `fecha_creación`, `fecha_modificación`, `tags`) y cuerpo Markdown.
- Modelo 3: modelos de envíos (`portal_contact_requests`, `portal_feedback_items`), auditoría de procesamiento (`portal_submission_audit`) y rate limit distribuido (`portal_rate_limits` con `rate_key`, `window_started_at`, `request_count`, `updated_at`).
- El rate limit usa la RPC `check_portal_rate_limit` con lock de fila, ventana fija de 60 s y cupo compartido de 5/min por IP para `/api/contact`, `/api/v1/contact` y `/api/feedback`; la IP se guarda como HMAC-SHA256 con `PORTAL_RATE_LIMIT_HASH_SECRET` y nunca en claro. IP ausente/inválida usa el bucket global `portal:submissions:unknown` (20/min); si la RPC falla se usa un fallback local acotado con TTL.
- `pg_cron` habilita dos jobs: limpieza de `portal_rate_limits` cada 15 min (filas de más de 1 h) y purga diaria de envíos y auditoría con más de 12 meses.
- Variables de entorno nuevas del portal: `PORTAL_EMAIL_FROM` (remitente verificado de Resend), `RESEND_WEBHOOK_SECRET` (secreto de firma del webhook de Resend Inbound) y `PORTAL_RATE_LIMIT_HASH_SECRET` (secreto server-only para HMAC de IP). `FEEDBACK_EMAIL_TO` recibe las notificaciones de formularios y los correos entrantes reenviados desde `contacto@fosforo.com.ar`.
- La escritura de los modelos de envíos se realiza únicamente desde endpoints server-side mediante `SUPABASE_SERVICE_ROLE_KEY`; las claves privilegiadas nunca se exponen al navegador.
- El catálogo y las novedades continúan siendo contenido versionado en Git durante el MVP; `portal_app_registry` queda reservado para una futura necesidad de administración operativa y no se usa como segunda fuente de verdad.
- El enlace de ayuda por WhatsApp del detalle de app se construye con `buildWhatsAppHelpHref` (`src/lib/whatsapp.ts`): normaliza el número a dígitos e interpola el nombre de la app antes de codificar el mensaje una sola vez.

## Endpoints (si aplica)

| Metodo | Ruta                   | Proposito                                                                                                    |
| ------ | ---------------------- | ------------------------------------------------------------------------------------------------------------ |
| GET    | `/api/apps`            | Devolver el catálogo público de aplicaciónes visibles en el portal desde contenido versionado.               |
| POST   | `/api/contact`         | Recibir consultas de soporte o contacto general (JSON o formulario HTML nativo).                             |
| POST   | `/api/v1/contact`      | Alias del handler de contacto para integraciónes v1.                                                         |
| POST   | `/api/feedback`        | Recibir ideas, sugerencias o feedback general (JSON o formulario HTML nativo).                               |
| POST   | `/api/webhooks/resend` | Recibir webhooks de Resend Inbound y reenviar correos de `contacto@fosforo.com.ar`.                          |
| GET    | `/api/health`          | Exponer salud básica y versión desplegada del portal.                                                        |
| GET    | `/robots.txt`          | Reglas de rastreo generadas en build a partir del origen configurado (bloquea `/api/` y declara el sitemap). |
| GET    | `/sitemap.xml`         | Sitemap generado en build con rutas fijas, apps visibles y novedades publicadas.                             |

Los endpoints de escritura persisten primero el envío principal (`portal_contact_requests` o `portal_feedback_items`), que es la fuente de verdad de la respuesta. El evento `created` en `portal_submission_audit` y la notificación por Resend se ejecutan después como operaciones best-effort: si fallan, se registra un log con `submissionId` y el envío igual responde éxito. Solo un fallo de persistencia devuelve error. `/api/health` expone `version` leída de `package.json` mediante `src/lib/version.ts` tanto en `200 ok` como en `503 degraded`.

### Contrato de respuestas de error

`POST /api/contact`, `POST /api/v1/contact` y `POST /api/feedback` comparten el contrato definido en `src/lib/portal-api.ts`:

```json
{
  "success": false,
  "code": "PORTAL_VALIDATION_ERROR",
  "message": "Revisá los campos marcados para continuar.",
  "fieldErrors": {
    "email": "Revisá el email. Debe tener el formato nombre@correo.com."
  }
}
```

| Codigo                     | HTTP | Cuando                                         | Extras                                    |
| -------------------------- | ---- | ---------------------------------------------- | ----------------------------------------- |
| `PORTAL_VALIDATION_ERROR`  | 400  | Falla validación de campos (incluye `privacy`) | `fieldErrors` por campo                   |
| `PORTAL_INVALID_REQUEST`   | 400  | JSON malformado o cuerpo ilegible              | —                                         |
| `PORTAL_RATE_LIMITED`      | 429  | Límite de envíos excedido (5/min por IP)       | `Retry-After`, `retryAfterSeconds` reales |
| `PORTAL_PERSISTENCE_ERROR` | 503  | No se pudo guardar el envío                    | —                                         |
| `PORTAL_UNEXPECTED_ERROR`  | 500  | Error no controlado                            | —                                         |

- Los detalles técnicos (Zod, Supabase, Resend) solo se escriben en logs del servidor; nunca se envían al cliente.

### Webhook de Resend Inbound

`POST /api/webhooks/resend` (`src/pages/api/webhooks/resend.ts`, lógica en `src/lib/resend-webhook.ts`) recibe los eventos `email.received` de Resend Inbound:

- Lee el cuerpo crudo y verifica la firma Svix (`svix-id`, `svix-timestamp`, `svix-signature`) con `resend.webhooks.verify` y `RESEND_WEBHOOK_SECRET`; sin headers o con firma inválida responde `400` con `PORTAL_WEBHOOK_INVALID_REQUEST`.
- Si el evento no es `email.received` o el destinatario (`to`/`received_for`) no es `contacto@fosforo.com.ar`, responde `200` con `{ success: true, skipped: "event" | "recipient" }` sin reenviar.
- Omite casos de bucle (remitente o destino igual a `contacto@fosforo.com.ar`) con `{ success: true, skipped: "loop" }`.
- Reenvía el correo original con `resend.emails.receiving.forward` usando `PORTAL_EMAIL_FROM` como remitente, `FEEDBACK_EMAIL_TO` como destino e `Idempotency-Key` derivada del `svix-id` (`portal-inbound-<id>`).
- Si falta configuración (`RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `PORTAL_EMAIL_FROM` o `FEEDBACK_EMAIL_TO`) o falla el reenvío, responde `500` (`PORTAL_WEBHOOK_CONFIG_ERROR`, `PORTAL_WEBHOOK_FORWARD_FAILED` o `PORTAL_WEBHOOK_UNEXPECTED_ERROR`) para que Resend reintente; los cuerpos de correo no se persisten en Supabase ni se escriben en logs.
- Las ramas HTML sin JavaScript no devuelven texto plano: redirigen con `303` a `/contacto?ok=1` o `/feedback?ok=1` y, ante error, a `?error=validacion|limite|persistencia|inesperado`. Las páginas `/contacto` y `/feedback` usan `prerender = false` para leer el parámetro en servidor y renderizar el aviso.
- El fallback nativo conserva el envío porque los formularios mantienen `method="post"` y `action` al endpoint; el checkbox de privacidad viaja como `privacy=true` o `privacy=on` y el backend normaliza ambos valores.

El catálogo y las novedades del MVP pueden renderizarse directamente desde archivos locales sin endpoint dedicado adicional, salvo que en implementación se justifique exponer rutas de lectura internas.

La colaboración técnica del MVP no requiere endpoint propio: el portal debe enlazar al repositorio y a la guía de contribución para que el aporte se materialice mediante pull request.

## SEO técnico

- **URLs canónicas:** `getCanonicalUrl(Astro.site, Astro.url.pathname)` en `src/lib/seo.ts` devuelve `https://www.fosforo.com.ar/<ruta>` sin query, hash ni barra final (la raíz conserva `/`). Es la misma forma que usan los enlaces internos y el sitemap; nunca se usa el host del request.
- **`robots.txt`:** endpoint prerenderizado `src/pages/robots.txt.ts` con `User-agent: *`, `Allow: /`, `Disallow: /api/` y `Sitemap: https://www.fosforo.com.ar/sitemap.xml`.
- **Sitemap:** endpoint prerenderizado `src/pages/sitemap.xml.ts` con 9 rutas fijas (incluye `/contacto` y `/feedback`, que se renderizan en servidor), las apps visibles y las novedades publicadas con `lastmod`. Excluye `/404` y `/api/*`. No se usa `@astrojs/sitemap` porque solo lista páginas prerenderizadas.
- **Metadatos:** `Head.astro` acepta `type`, `noindex`, `publishedTime`, `modifiedTime`, `author`, `imageAlt`, `imageWidth`, `imageHeight`, `canonicalUrl` y `jsonLd`; `BaseLayout` los propaga. Emite `og:locale=es_AR`, `og:image:alt` y las dimensiones de la imagen por defecto. `lang` se mantiene en `es`.
- **Indexación por ambiente:** `Head.astro` emite `<meta name="robots" content="noindex, nofollow">` salvo cuando `VERCEL_ENV=production`, así que previews y builds locales no se indexan. `VERCEL_ENV` está declarado en `globalEnv` de `turbo.json` para que el cache de Turborepo no reutilice un build de otro ambiente.
- **Datos estructurados:** un único JSON-LD en `@graph` con `Organization` y `WebSite` en todas las páginas, más `BreadcrumbList` (detalle de app, detalle de novedad, sobre nosotros y equipo), `Article` (novedades), `CollectionPage` con `ItemList` (`/apps`) y `WebPage` (detalle de app). `serializeJsonLd` escapa `<`. No se publican `sameAs`, `SoftwareApplication` ni valoraciones porque no hay datos verificados.
- **Resúmenes de novedades:** `summarizeBody` en `src/lib/content-text.ts` convierte el cuerpo Markdown a texto plano para la meta description, las tarjetas y el JSON-LD; antes el detalle usaba un corte crudo del Markdown.
- **Pendiente:** la cuenta de Twitter/X aún no existe. Se retiró `twitter:site="@fosforo"` de `Head.astro`; cuando exista la cuenta, volver a agregarlo con el handle real y evaluar `Organization.sameAs`.

## Consideraciónes UI/UX

- El menú compartido se presenta sin navegación inferior; los chips de categoría respetan movimiento reducido y el estado de historial existente. El chip activo se marca con `aria-current="true"` y una región `aria-live="polite"` anuncia cuántas aplicaciones muestra el filtro. El script de filtrado se inicializa en cada `astro:page-load` y limpia sus listeners en `astro:before-swap`, de modo que sigue funcionando al volver a `/apps` con las transiciones de Astro.
- Las tarjetas de aplicación (`PortalAppCard` en `@repo/ui`) ajustan su cabecera según el ancho real de la tarjeta mediante una container query: en tarjetas estrechas el estado baja debajo del título. El contenido envuelve sin recortarse y el pie de tarjeta se mantiene alineado al fondo.
- Navegación principal: landing con acceso visible a catálogo, novedades, soporte y colaboración, reutilizando shell del ecosistema y patrón móvil con hamburguesa.
- Estados de interfaz (loading/empty/error/success): skeleton, vacío informativo, error recuperable y confirmación breve coherentes con el ecosistema. En formularios, el botón se deshabilita y muestra "Enviando tu mensaje..." mientras procesa.
- Formularios (`PortalContactForm` y `PortalFeedbackForm` en `@repo/ui`): checkbox de privacidad visible, obligatorio y vacío por defecto; label de consentimiento y texto cercano con enlace a `/privacidad`; botón de envío deshabilitado mientras la privacidad no está aceptada o el envío está pendiente (el HTML inicial lo deja habilitado y el estado hidratado lo deshabilita para no romper el fallback sin JavaScript); `autocomplete` en nombre, apellido, email y medio de contacto; conservación de valores al fallar; errores por campo con `aria-invalid`, `aria-describedby`, foco en el primer campo inválido y anuncio con `role="alert"`/`aria-live`; éxito anunciado con `role="status"`/`aria-live="polite"`.
- Aviso de privacidad: página `/privacidad` (`src/pages/privacidad.astro`) enlazada desde ambos formularios y el footer compartido (`EcosystemFooter` con prop opcional `links`). Detalla responsable, datos recopilados y finalidad, obligatoriedad, consentimiento, destinatarios (Supabase, Resend, Vercel y reenvío de la casilla `contacto@fosforo.com.ar` a Outlook/Microsoft), conservación de hasta 12 meses, seguridad, ausencia de cookies de analítica y almacenamiento local de tema.
- Deudas legales/operativas del aviso: falta publicar el domicilio del responsable (art. 6 de la Ley 25.326) y automatizar la eliminación de envíos a los 12 meses. La página final no incluye una sección de derechos ni la leyenda de autoridad de control de la AAIP; hasta implementar la purga, el plazo debe considerarse una obligación operativa pendiente.
- Error pages: la experiencia pública incluye `src/pages/404.astro` con shell compartido, CTAs de recuperación y acceso directo a inicio, catálogo, novedades y contacto.
- Accesibilidad base (objetivo WCAG 2.2 AA): foco visible, navegación por teclado, labels explícitos en formularios, contraste AA y soporte a `prefers-reduced-motion`.
- Skip link: `BaseLayout` renderiza "Saltar al contenido principal" como primer elemento enfocable, fuera de `.app-shell` para que persista entre navegaciones; apunta a `<main id="contenido-principal" tabindex="-1">`, presente en las 12 páginas, con `scroll-margin-top` para no quedar bajo el encabezado fijo (criterio 2.4.11). Los estilos `.skip-link` viven en `src/packages/ui/src/portal.css` para reutilización.
- Imágenes y enlaces: `TeamMemberAvatar` trata la imagen como decorativa (`alt=""` y `aria-hidden`) cuando no recibe `imageAlt`, que es el caso del logo usado como placeholder en `/equipo`; los enlaces "Abrir sección" del 404 llevan `aria-label` con el título de la tarjeta; el ítem actual de los breadcrumbs usa `aria-current="page"` y todos los breadcrumbs comparten `aria-label="Breadcrumb"`.
- Video del hero: se mantiene con reproducción continua y sin control de pausa, también con `prefers-reduced-motion`. Es una excepción aceptada a WCAG 2.2.2 (ADR-0101-PORTAL-014).
