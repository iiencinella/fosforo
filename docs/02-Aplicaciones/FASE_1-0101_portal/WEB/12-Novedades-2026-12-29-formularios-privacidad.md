---
tags:
  - proyecto/fosforo
  - portal
  - novedades
  - formularios
  - privacidad
type: app-changelog
area: aplicaciones
status: vigente
created: 2026-12-29
updated: 2026-12-29
related:
  - "[[00-README|0101 Portal]]"
---

# Novedades - 2026-12-29 - Formularios, privacidad y errores amigables

## Que se implemento

Se completó la Sección 2 de mejoras del portal: ambos formularios ahora piden consentimiento explícito, muestran errores claros y accesibles, funcionan también sin JavaScript y comparten un contrato de errores amigable. Además se publicó el aviso de privacidad y se unificó el copy de la interfaz tocada.

### Comportamiento nuevo

- **Formulario de feedback con isla React:** se creó `PortalFeedbackForm` en `@repo/ui`, con estados de envío, errores por campo, foco en el primer campo inválido, `aria-invalid`/`aria-describedby`, anuncio accesible y conservación de lo escrito al fallar. Mantiene `method="post"` y `action="/api/feedback"` como fallback nativo.
- **Contacto alineado:** `PortalContactForm` reemplazó el `input hidden` de privacidad por un checkbox visible y obligatorio, muestra errores por campo devueltos por el servidor, enfoca el primer inválido y anuncia éxito/error con `role="status"`/`alert`.
- **Fallback sin JavaScript:** el backend ya no devuelve texto plano; redirige con `303` a `?ok=1` o `?error=validacion|limite|persistencia|inesperado`. Las páginas `/contacto` y `/feedback` usan `prerender = false` para mostrar el aviso amigable desde el servidor.
- **Contrato común de errores:** `src/lib/portal-api.ts` centraliza `PORTAL_VALIDATION_ERROR` (400), `PORTAL_INVALID_REQUEST` (400), `PORTAL_RATE_LIMITED` (429 con `Retry-After` y `retryAfterSeconds`), `PORTAL_PERSISTENCE_ERROR` (503) y `PORTAL_UNEXPECTED_ERROR` (500), con `fieldErrors` por campo y detalles técnicos solo en logs. `contact-api.ts` y `feedback-api.ts` comparten también el envío de email (`portal-email.ts`).
- **Privacidad:** nueva página `/privacidad` con responsable, datos recopilados y finalidad, obligatoriedad, consentimiento, destinatarios (Supabase, Resend, Vercel y reenvío de `contacto@fosforo.com.ar` a Outlook/Microsoft), conservación de hasta 12 meses, derechos con canal en `contacto@fosforo.com.ar` y `/contacto`, ausencia de cookies de analítica, almacenamiento local del tema y leyenda de la AAIP. Se enlaza desde ambos formularios y desde el footer compartido.
- **Copy:** marca `Fósforo` con tilde, voseo argentino en la interfaz tocada, corrección de tildes y textos de estado/error sin jerga técnica. El contenido editorial Markdown de apps y novedades queda para una pasada editorial separada.

## Validación

Se agregaron tests de contrato para contacto y feedback (validación, privacidad, JSON malformado, fallback HTML, 429 con `Retry-After`, 503 y email caído), tests DOM en `@repo/ui` para checkbox visible, errores accesibles, foco, éxito/limpieza y banners iniciales, y un test de la página de privacidad para verificar el canal `contacto@fosforo.com.ar`, el plazo de conservación, la leyenda AAIP y que no se exponga el correo personal del responsable. Resultados: `@repo/ui` 2 archivos y 16 tests; `portal` 8 archivos y 40 tests; `check-types`, `lint` de UI y builds de UI y portal en verde.

## Nota legal

El aviso se publicó con el responsable y el canal `contacto@fosforo.com.ar` definidos por el proyecto. Quedan dos pendientes explícitos: publicar el domicilio del responsable (art. 6 de la Ley 25.326) y automatizar la purga de envíos a los 12 meses. Los datos y plazos deben revisarse periódicamente y antes de considerarse definitivos.
