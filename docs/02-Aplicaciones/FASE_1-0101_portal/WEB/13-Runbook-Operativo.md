---
tags:
  - proyecto/fosforo
  - portal
  - runbook
  - operaciones
type: app-runbook
area: aplicaciones
status: vigente
created: 2026-08-25
updated: 2027-01-02
related:
  - "[[00-README|0101 Portal]]"
---

# Runbook Operativo - 0101 Portal

## Ficha

- Deployment: Vercel, proyecto `fosforo-portal` (`https://fosforo-portal.vercel.app`).
- Datos: Supabase PostgreSQL — `portal_contact_requests`, `portal_feedback_items`, `portal_submission_audit`, `portal_rate_limits`; jobs de retención/limpieza con `pg_cron`.
- Email: Resend (`RESEND_API_KEY`, `FEEDBACK_EMAIL_TO`, `PORTAL_EMAIL_FROM=Portal Fósforo <contacto@fosforo.com.ar>`, `RESEND_WEBHOOK_SECRET`). El dominio `fosforo.com.ar` debe estar verificado en Resend con envío e Inbound habilitados. `FEEDBACK_EMAIL_TO` apunta a la casilla del responsable en Outlook/Microsoft: recibe las notificaciones de los formularios y los correos reenviados desde `contacto@fosforo.com.ar`. Sin configuración, el envío persiste en DB pero no notifica por email (warn en log).
- Inbound: webhook de Resend `email.received` configurado en `https://www.fosforo.com.ar/api/webhooks/resend` (usar `www` para evitar redirecciones `301/308` en el POST). El host del endpoint valida la firma Svix, filtra `contacto@fosforo.com.ar`, omite bucles y reenvía con `resend.emails.receiving.forward` e idempotencia por `svix-id`. El DNS MX de la raíz debe apuntar solo al receptor de Resend para no partir la entrega con otro proveedor.

## Verificación diaria (o post-alerta)

1. Health: `GET /api/health` → esperado `200 {"status":"ok","version":"<version de package.json>"}`.
   - `503 degraded` con `supabase: unavailable` y `version`: faltan variables de entorno o Supabase inalcanzable. Estado actual conocido hasta configurar `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` en Vercel.
   - La versión se toma de `src/apps/portal/package.json`; si no coincide con el release esperado, verificar que el build se haya hecho con el `package.json` actualizado.
2. Formulario contacto: POST a `/api/contact` con JSON válido (incluyendo `"privacy": true`) → `200 {"success":true}` y fila nueva en `portal_contact_requests`. Sin `privacy` o con `privacy: false` debe responder `400` con `code: "PORTAL_VALIDATION_ERROR"` y `fieldErrors.privacy`.
3. Formulario feedback: POST a `/api/feedback` con JSON válido (incluyendo `"privacy": true` y mensaje de al menos 20 caracteres) → `200 {"success":true}` y fila en `portal_feedback_items`.
4. Si el envío persiste pero falla email o auditoría, la respuesta sigue siendo exitosa. Revisar en logs `[portal-contact] Error inesperado al enviar email`, `[portal-contact] Error al enviar email:`, `[portal-feedback] Error inesperado al enviar email`, `[portal-feedback] Error al enviar email:` o `[portal-submissions] audit failed`, correlacionando por `submissionId`.
5. Página de privacidad: `GET /privacidad` → `200` con el aviso de privacidad y enlaces desde el footer y ambos formularios. Verificar que sigan vigentes el responsable, `contacto@fosforo.com.ar`, el reenvío a Outlook/Microsoft y el plazo de conservación de 12 meses.
6. Formularios: con JavaScript activo, confirmar que el botón de envío de `/contacto` y `/feedback` está deshabilitado hasta marcar el checkbox de privacidad y se vuelve a deshabilitar si se desmarca. Fallback sin JavaScript: desactivar JS en el navegador, enviar `/contacto` o `/feedback` con campos válidos y privacidad aceptada → redirección `303` a `?ok=1` con confirmación visible; enviar inválido → `?error=validacion` con mensaje amigable y sin perder el formulario en la URL.
7. Retención: revisar que `FEEDBACK_EMAIL_TO` apunte a `contacto@fosforo.com.ar` y que el reenvío esté activo. La purga automática de envíos mayores a 12 meses sigue pendiente; mientras tanto, revisar manualmente Supabase y eliminar filas vencidas de `portal_contact_requests` y `portal_feedback_items` junto con su auditoría asociada en `portal_submission_audit`.
8. SEO técnico (post-deploy): `GET /robots.txt` → `200` con `Allow: /`, `Disallow: /api/` y `Sitemap: https://www.fosforo.com.ar/sitemap.xml`; `GET /sitemap.xml` → `200` con las rutas fijas, las apps visibles y las novedades publicadas. En `/`, `/apps`, `/apps/<slug>`, `/novedades/<slug>`, `/contacto` y `/equipo` confirmar en el HTML que `<link rel="canonical">` apunta a `https://www.fosforo.com.ar/<ruta>` sin query ni barra final, que el JSON-LD se parsea (Rich Results Test) y que **no** aparece `<meta name="robots" content="noindex">`. Si aparece en producción, revisar que la variable `VERCEL_ENV` llegue al build (`globalEnv` en `turbo.json`) y que el cache de Turborepo no haya restaurado un build de preview.
9. En un preview de Vercel, confirmar lo contrario: el HTML sí incluye `noindex, nofollow` y el canonical sigue apuntando al dominio de producción.
10. Accesibilidad (smoke manual, tras cada cambio de UI): navegar `/` y `/apps` solo con teclado (el primer Tab muestra "Saltar al contenido principal" y lleva el foco a `<main>`), abrir y cerrar el menú móvil en un viewport menor a 900px, filtrar el catálogo y escuchar el anuncio "Mostrando N aplicaciones..." con un lector de pantalla, y verificar que el video del hero se sigue reproduciendo con `prefers-reduced-motion: reduce` (comportamiento esperado, ver ADR-0101-PORTAL-014).

## Protección anti-abuso

- Rate limit distribuido en Supabase: 5 solicitudes/min por IP sobre `/api/contact`, `/api/v1/contact` y `/api/feedback`, ventana fija de 60 s y cupo compartido entre los tres POST.
- La IP se valida con `isIP`, se normaliza y se envía a la RPC como HMAC-SHA256 con `PORTAL_RATE_LIMIT_HASH_SECRET`; la IP cruda nunca se persiste. Si falta o es inválida, se usa el bucket global `portal:submissions:unknown` con 20 solicitudes/min y log de advertencia.
- Si la RPC falla, se usa un fallback local acotado con TTL y log `[portal-rate-limit] store failed; using local fallback`; nunca se aplica bypass.
- `pg_cron` limpia claves de más de 1 hora cada 15 minutos y purga envíos con más de 12 meses diariamente.

## Problemas conocidos

- Health 500 histórico resuelto: ahora cualquier falta de configuración degrada a 503 (ver `src/pages/api/health.ts`).
- Resend: requiere `PORTAL_EMAIL_FROM` con dominio verificado (`fosforo.com.ar`); si falta, el email se omite con warning y el envío persiste.
- Reenvío inbound: si falla el reenvío, revisar logs `[portal-resend-webhook]` (`error al reenviar email`, `firma de webhook inválida`, `faltan headers de firma`), confirmar `RESEND_WEBHOOK_SECRET` en Vercel Production, que la API key de Resend tenga permiso `Full access`, que `contacto@fosforo.com.ar` esté recibiendo en Resend (MX raíz sin conflicto) y que `FEEDBACK_EMAIL_TO` no sea la misma casilla entrante. Los `5xx` hacen que Resend reintente; la idempotencia evita duplicados.
- Retención de 12 meses y limpieza de rate limit: dependen de que `pg_cron` esté habilitado y la migración `202612300001_portal_rate_limits_retention.sql` aplicada. Revisar `cron.job` y `cron.job_run_details` si se detecta acumulación.
- Domicilio legal del responsable: pendiente de publicación en `/privacidad`; el art. 6 de la Ley 25.326 exige identidad y domicilio. No publicar un domicilio inventado.
- Derechos y autoridad de control: la página final no incluye una sección de derechos ni la leyenda de la AAIP. Si se retoma el cumplimiento completo, restaurar ambas secciones y actualizar `privacidad.test.ts` y las referencias documentales.
- Categoría de catálogo inválida: el build falla o el agrupado lanza error; revisar `src/lib/catalog-categories.ts` y el frontmatter de la app afectada.
- Auditoría o email caídos: el envío queda persistido; buscar el `submissionId` en logs y reprocesar la notificación manualmente si hiciera falta.

## Escalado

1. Envíos sin persistencia → revisar logs `[portal-contact] persistence failed`; validar service role key y RLS de las tablas portal_*.
2. Fallo del rate limit → revisar logs `[portal-rate-limit] store failed; using local fallback`, verificar `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` y que la migración `202612300001` esté aplicada; el fallback local sigue activo mientras tanto.
3. Spam sostenido → revisar logs `[portal-rate-limit] request blocked` y activar WAF/desafío (Turnstile) antes de escalar.
4. Sin resolución en 30 min → abrir issue con logs del panel Log (app `portal`).
