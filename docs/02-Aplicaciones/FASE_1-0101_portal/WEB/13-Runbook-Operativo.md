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
updated: 2026-12-31
related:
  - "[[00-README|0101 Portal]]"
---

# Runbook Operativo - 0101 Portal

## Ficha

- Deployment: Vercel, proyecto `fosforo-portal` (`https://fosforo-portal.vercel.app`).
- Datos: Supabase PostgreSQL — `portal_contact_requests`, `portal_feedback_items`, `portal_submission_audit`.
- Email: Resend (`RESEND_API_KEY`, `FEEDBACK_EMAIL_TO=contacto@fosforo.com.ar`). La casilla `contacto@fosforo.com.ar` se reenvía a la bandeja del responsable en Outlook/Microsoft. Sin configuración, el envío persiste en DB pero no notifica por email (warn en log).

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

## Protección anti-abuso

- Rate limit por IP: 5 requests/minuto sobre `/api/contact` y `/api/feedback` (ventana fija en memoria).
- **Limitación conocida:** el contador vive en cada instancia serverless; un atacante distribuido puede multiplicar la cuota. El limitador distribuido (Upstash/Vercel KV) queda como pendiente del MVP.

## Problemas conocidos

- Health 500 histórico resuelto: ahora cualquier falta de configuración degrada a 503 (ver `src/pages/api/health.ts`).
- Emails desde dominio `onboarding@resend.dev`: migrar a dominio propio cuando Resend esté verificado para fosforo.
- Retención de 12 meses: falta implementar la purga automática; el aviso de privacidad ya publica el plazo y la limpieza manual queda a cargo del responsable hasta contar con un job programado.
- Domicilio legal del responsable: pendiente de publicación en `/privacidad`; el art. 6 de la Ley 25.326 exige identidad y domicilio. No publicar un domicilio inventado.
- Derechos y autoridad de control: la página final no incluye una sección de derechos ni la leyenda de la AAIP. Si se retoma el cumplimiento completo, restaurar ambas secciones y actualizar `privacidad.test.ts` y las referencias documentales.
- Categoría de catálogo inválida: el build falla o el agrupado lanza error; revisar `src/lib/catalog-categories.ts` y el frontmatter de la app afectada.
- Auditoría o email caídos: el envío queda persistido; buscar el `submissionId` en logs y reprocesar la notificación manualmente si hiciera falta.

## Escalado

1. Envíos sin persistencia → revisar logs `[portal-contact] persistence failed`; validar service role key y RLS de las tablas portal_*.
2. Spam sostenido → activar limitador distribuido o desafío (Turnstile) antes de escalar.
3. Sin resolución en 30 min → abrir issue con logs del panel Log (app `portal`).
