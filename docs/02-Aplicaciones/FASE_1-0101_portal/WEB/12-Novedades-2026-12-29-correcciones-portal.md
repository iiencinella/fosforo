---
tags:
  - proyecto/fosforo
  - portal
  - novedades
  - correcciones
type: app-changelog
area: aplicaciones
status: vigente
created: 2026-12-29
updated: 2026-12-29
related:
  - "[[00-README|0101 Portal]]"
---

# Novedades - 2026-12-29 - Correcciones de catálogo, WhatsApp, health y persistencia

## Que se implemento

Se resolvieron cuatro problemas de base del portal identificados en la revisión técnica. El objetivo fue eliminar inconsistencias visibles y evitar que fallos secundarios afecten la experiencia de envío.

### Comportamiento nuevo

- **Catálogo:** las categorías se definen en `src/lib/catalog-categories.ts` y el schema de contenido las valida con `z.enum`. Chatbot pasa de `tecnologia` a `herramienta`, por lo que vuelve a mostrarse en `/apps` y coincide con `/api/apps`. El agrupado usa `groupCatalogEntries` y falla explícitamente ante una categoría desconocida en lugar de ocultar la app.
- **WhatsApp:** el enlace de ayuda del detalle de app se construye con `buildWhatsAppHelpHref`; el número se normaliza a dígitos y el mensaje se codifica una sola vez, conservando espacios, tildes y caracteres especiales.
- **Health:** `/api/health` expone la versión real de `package.json` mediante `src/lib/version.ts` tanto en `200 ok` como en `503 degraded`, en lugar del literal `0.0.1`.
- **Persistencia:** la fila principal del envío es la fuente de verdad. La auditoría en `portal_submission_audit` y el envío de email por Resend se ejecutan como best-effort; si fallan, se registra el error con `submissionId` y el envío igual responde éxito. Un fallo de persistencia sigue devolviendo error.

## Tests

Se agregaron tests para agrupado y contenido del catálogo, helper de WhatsApp, versión del health, auditoría fallida y handlers de contacto/feedback con Resend caído. La suite del portal queda en 7 archivos y 25 tests en verde.
