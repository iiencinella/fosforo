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
created: 2026-12-31
updated: 2026-12-31
related:
  - "[[00-README|0101 Portal]]"
---

# Novedades - 2026-12-31 - Botón de envío condicionado a la privacidad

## Que se implemento

Los formularios de contacto (`PortalContactForm`) y feedback (`PortalFeedbackForm`) en `@repo/ui` mantienen el botón de envío deshabilitado hasta que la persona acepta el aviso de privacidad. Si se desmarca el checkbox, el botón vuelve a deshabilitarse; durante el envío sigue deshabilitado con el texto "Enviando tu mensaje...".

### Comportamiento nuevo

- **Botón condicionado:** `disabled` depende de `privacyAccepted` y del estado `pending` una vez hidratado el componente React.
- **Fallback sin JavaScript preservado:** el HTML inicial que renderiza Astro deja el botón habilitado; recién al hidratar con JavaScript se deshabilita hasta aceptar la privacidad. Así, con JavaScript desactivado el envío nativo sigue funcionando y el checkbox `required` más la validación server-side continúan bloqueando envíos sin consentimiento.
- **Accesibilidad:** se conserva el checkbox visible, obligatorio y asociado al aviso de privacidad; no se agregan controles nuevos.

## Validación

- `pnpm --filter @repo/ui test:unit` → 2 archivos, 20 tests en verde (4 tests nuevos para el estado del botón en ambos formularios y el HTML inicial sin `disabled`).
- `pnpm --filter @repo/ui lint` y `pnpm --filter @repo/ui check-types` → OK.
