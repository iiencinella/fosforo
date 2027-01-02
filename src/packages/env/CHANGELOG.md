# @repo/env

## 0.0.1

### Patch Changes

- 1c419c2: Implementa rate limit distribuido en Supabase con hash HMAC de IP, bucket global restrictivo, fallback local acotado, limpieza y retención de 12 meses con `pg_cron`, remitente Resend configurable por `PORTAL_EMAIL_FROM` y reenvío de correos entrantes de Resend Inbound mediante webhook firmado con guarda anti-bucle e idempotencia.
