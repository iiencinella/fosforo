---
"@repo/env": patch
"portal": minor
---

Implementa rate limit distribuido en Supabase con hash HMAC de IP, bucket global restrictivo, fallback local acotado, limpieza y retención de 12 meses con `pg_cron`, y remitente Resend configurable por `PORTAL_EMAIL_FROM`.
