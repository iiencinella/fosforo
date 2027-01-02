---
tags:
  - proyecto/fosforo
  - portal
  - novedades
  - resend
  - webhook
type: app-changelog
area: aplicaciones
status: vigente
created: 2026-12-31
updated: 2026-12-31
related:
  - "[[00-README|0101 Portal]]"
---

# Novedades - 2026-12-31 - Reenvío de correo entrante con Resend Inbound

## Que se implemento

Se agregó el endpoint `POST /api/webhooks/resend` para recibir eventos `email.received` de Resend Inbound, verificar su autenticidad y reenviar los correos dirigidos a `contacto@fosforo.com.ar` a la casilla del responsable configurada en `FEEDBACK_EMAIL_TO`.

### Comportamiento nuevo

- **Verificación de firma:** lee el cuerpo crudo y valida la firma Svix (`svix-id`, `svix-timestamp`, `svix-signature`) con el SDK de Resend y `RESEND_WEBHOOK_SECRET`; sin headers o con firma inválida responde `400` sin reenviar.
- **Filtro de eventos y destinatario:** ignora con `200` los eventos distintos de `email.received` y los correos que no están dirigidos a `contacto@fosforo.com.ar` (considera `to` y `received_for`).
- **Guarda anti-bucle:** omite correos cuyo remitente sea `contacto@fosforo.com.ar` o cuando el destino de reenvío coincide con la casilla entrante.
- **Reenvío con idempotencia:** usa `resend.emails.receiving.forward` con `PORTAL_EMAIL_FROM` como remitente, `FEEDBACK_EMAIL_TO` como destino e `Idempotency-Key` derivada del `svix-id` para evitar duplicados ante reintentos.
- **Reintentos seguros:** si falta configuración o falla Resend, responde `500` para que Resend reintente; los cuerpos de correo no se persisten ni se escriben en logs.
- **Variables nuevas:** `RESEND_WEBHOOK_SECRET` en `@repo/env`, `.env.example` raíz, `.env.example` del portal y Vercel; `FEEDBACK_EMAIL_TO` cumple doble rol como destinatario de notificaciones y de reenvío inbound.
- **Privacidad:** el aviso precisa que las notificaciones de formularios se envían por Resend directamente a la casilla del responsable en Outlook/Microsoft y que los correos recibidos en `contacto@fosforo.com.ar` se reenvían a esa misma casilla.

## Validación

- `pnpm --filter portal test:unit` → 9 archivos, 59 tests en verde (incluye `resend-webhook.test.ts`).
- `pnpm --filter @repo/env test:unit` → 1 archivo, 9 tests en verde.
- `pnpm --filter portal check-types` y `pnpm --filter @repo/env check-types` → OK.
- `pnpm --filter portal build` → OK.

## Despliegue

1. Configurar `RESEND_WEBHOOK_SECRET` en Vercel Production (`fosforo-portal`).
2. Mantener `FEEDBACK_EMAIL_TO` apuntando a la casilla del responsable en Outlook/Microsoft y `PORTAL_EMAIL_FROM` con el remitente verificado de `fosforo.com.ar`.
3. En Resend, configurar el webhook `email.received` hacia `https://www.fosforo.com.ar/api/webhooks/resend` y confirmar que el dominio tenga `Enable Receiving` activo y los MX de la raíz apunten solo a Resend.
4. Enviar un correo de prueba a `contacto@fosforo.com.ar` y confirmar recepción en la casilla destino y log `[portal-resend-webhook] email reenviado`.
