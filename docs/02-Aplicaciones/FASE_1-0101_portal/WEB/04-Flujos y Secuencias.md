---
tags:
  - proyecto/fosforo
  - portal
  - arquitectura
  - flujos
  - aplicación
type: app-flujos
area: aplicaciónes
status: vigente
created: 2026-03-07
updated: 2027-01-02
related:
  - "[[00-README|0101 Portal]]"
---

# Flujos y Secuencias - 0101 Portal

## Objetivo

Describir como interactua el usuario con las funcionalidades principales de la app.

## Flujo principal

1. El visitante ingresa al portal y visualiza hero, catálogo de aplicaciónes, novedades y accesos a contacto/colaboración.
2. El visitante revisa el estado de una o más aplicaciónes y elige navegar a una app disponible o profundizar en su estado.
3. Si necesita soporte o quiere colaborar, selecciona el formulario adecuado, completa el envío y recibe confirmación.

## Flujos secundarios

- Flujo A - Consulta de soporte: el visitante abre el formulario de contacto, completa datos mínimos, acepta el aviso de privacidad, envía la consulta y el sistema registra el ticket de entrada.
- Flujo B - Feedback general: el visitante selecciona categoría de sugerencia, completa sus datos, acepta el aviso de privacidad, envía su propuesta y el sistema la clasifica para priorización.
- Flujo C - Contribución técnica: el desarrollador revisa lineamientos, navega al repositorio y propone la corrección mediante pull request.

## Secuencias clave

### Secuencia 1 - Descubrimiento de aplicaciónes

1. Usuario: abre la home del portal.
2. Sistema: recupera y renderiza catálogo de aplicaciónes y su estado actual.
3. Usuario: selecciona una aplicación o revisa su disponibilidad.
4. Sistema: redirige al destino correspondiente o informa que la app aún no está publicada.

### Secuencia 2 - Envío de consulta o feedback

1. Usuario: elige un formulario del portal, completa los campos requeridos y acepta explícitamente el aviso de privacidad enlazado en `/privacidad`; con JavaScript activo el botón de envío se habilita recién al aceptar.
2. Sistema (cliente con JavaScript): valida campos, marca errores con `aria-invalid`/`aria-describedby` y enfoca el primer campo inválido; si todo es válido, envía JSON al endpoint.
3. Sistema (backend): verifica el rate limit distribuido en Supabase (5 req/min por IP, cupo compartido entre endpoints y fallback local acotado si el store falla), valida datos y persiste primero el envío principal (`portal_contact_requests` o `portal_feedback_items`).
4. Sistema (backend): ejecuta auditoría y notificación por Resend como operaciones best-effort; si fallan, registra log con `submissionId` sin revertir el éxito.
5. Sistema: responde éxito con confirmación amigable o error con `code` y `fieldErrors`; en el fallback sin JavaScript redirige con `303` a `?ok=1` o `?error=<tipo>` y la página muestra el aviso.
6. Usuario: ve la confirmación anunciada o el error recuperable conservando lo escrito y puede reintentar.

### Secuencia 3 - Derivación a pull request técnico

1. Usuario: abre la sección para desarrolladores del portal.
2. Sistema: muestra lineamientos de contribución y acceso al repositorio del ecosistema.
3. Usuario: revisa la documentación y prepara la contribución técnica.
4. Sistema: deriva al flujo externo de pull request como canal oficial de aporte.

### Secuencia 4 - Reenvío de correo entrante de contacto

1. Usuario: envía un correo a `contacto@fosforo.com.ar`.
2. Resend Inbound: recibe el mensaje y envía el webhook `email.received` a `POST /api/webhooks/resend`.
3. Sistema (backend): lee el cuerpo crudo, valida la firma Svix con `RESEND_WEBHOOK_SECRET` y descarta solicitudes inválidas con `400`.
4. Sistema (backend): ignora eventos distintos de `email.received`, destinatarios fuera de `contacto@fosforo.com.ar` y casos de bucle; en caso válido llama a `resend.emails.receiving.forward` con `from` de `PORTAL_EMAIL_FROM`, destino `FEEDBACK_EMAIL_TO` e idempotencia por `svix-id`.
5. Sistema (backend): responde `200` con el resultado o `500` si falta configuración o falla el reenvío para que Resend reintente sin duplicar.

### Secuencia 5 - Navegación accesible y filtrado del catálogo

1. Usuario (teclado): al cargar cualquier página el primer foco es el enlace "Saltar al contenido principal"; al activarlo el foco pasa a `<main id="contenido-principal">`, por debajo del encabezado fijo.
2. Usuario (móvil): abre el menú con el botón hamburguesa; el foco entra al panel, queda retenido dentro, `Escape` o el overlay lo cierran y el foco vuelve al botón.
3. Usuario: en `/apps` elige un chip de categoría. Los chips son enlaces reales: sin JavaScript llevan a la sección del grupo; con JavaScript el filtrado oculta los grupos que no corresponden, marca el chip activo con `aria-current` y actualiza la URL sin navegar.
4. Sistema (cliente): una región `aria-live="polite"` anuncia "Mostrando N aplicaciones de la categoría X"; los listeners se reinician en cada `astro:page-load` para que el filtrado siga funcionando al volver a la página con las transiciones de Astro.
