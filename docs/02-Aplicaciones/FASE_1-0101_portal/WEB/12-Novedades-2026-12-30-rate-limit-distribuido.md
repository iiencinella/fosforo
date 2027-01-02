---
tags:
  - proyecto/fosforo
  - portal
  - novedades
  - seguridad
  - rate-limit
type: app-changelog
area: aplicaciones
status: vigente
created: 2026-12-30
updated: 2026-12-30
related:
  - "[[00-README|0101 Portal]]"
---

# Novedades - 2026-12-30 - Rate limit distribuido y retención automática

## Que se implemento

Se reemplazó el limitador en memoria por un rate limit distribuido en Supabase Postgres, se configuró el remitente verificado de Resend y se programaron la limpieza de claves y la purga de envíos a 12 meses con `pg_cron`.

### Comportamiento nuevo

- **Rate limit compartido:** `/api/contact`, `/api/v1/contact` y `/api/feedback` comparten un cupo de 5 solicitudes/min por IP en ventana fija de 60 s mediante la tabla `portal_rate_limits` y la RPC `check_portal_rate_limit` con lock de fila.
- **IP protegida:** la IP se valida con `isIP`, se normaliza (incluida IPv4 mapeada en IPv6) y se persiste como HMAC-SHA256 con `PORTAL_RATE_LIMIT_HASH_SECRET`; nunca se guarda en claro. Si falta o es inválida, se usa el bucket global `portal:submissions:unknown` (20/min) con log de advertencia.
- **Degradación controlada:** si el RPC falla o falta el secreto de hash en producción, se activa un fallback local acotado con limpieza y TTL, sin bypass silencioso y con logs de error.
- **Respuesta real:** `rateLimitJsonError` devuelve `Retry-After` y `retryAfterSeconds` calculados por el store; se conserva el contrato JSON y el fallback HTML `?error=limite` de la Sección 2.
- **Retención y limpieza:** `pg_cron` limpia claves de rate limit de más de 1 hora cada 15 minutos y purga diariamente envíos y auditoría con más de 12 meses.
- **Resend:** el remitente se lee de `PORTAL_EMAIL_FROM` (`Portal Fósforo <contacto@fosforo.com.ar>`) y se elimina `onboarding@resend.dev` de los handlers.
- **Privacidad:** `/privacidad` ahora menciona el tratamiento de la IP de forma seudonimizada para prevenir abuso y envíos repetidos.

## Validación

- `pnpm --filter portal test:unit` → 8 archivos, 47 tests en verde.
- `pnpm --filter @repo/env test:unit` → 1 archivo, 9 tests en verde.
- `pnpm --filter portal check-types` y `pnpm --filter @repo/env check-types` → OK.
- `pnpm --filter portal build` → OK.
- Revisión de migración SQL y `pnpm db:scripts:validate` (estructura).

## Despliegue

1. Aplicar `202612300001_portal_rate_limits_retention.sql` en Supabase (incluye `pg_cron` y los dos jobs).
2. Configurar en Vercel `PORTAL_EMAIL_FROM`, `PORTAL_RATE_LIMIT_HASH_SECRET`, `FEEDBACK_EMAIL_TO`, `RESEND_API_KEY` y `RESEND_WEBHOOK_SECRET`; redesplegar.
3. Verificar el dominio `fosforo.com.ar` en Resend y probar una ráfaga de 6 POST desde la misma IP.

## Pendientes asociados

El aviso de privacidad sigue sin domicilio legal, sección de derechos ni leyenda AAIP por decisión previa del proyecto. Los plazos y datos publicados deben revisarse periódicamente.
