---
tags:
  - proyecto/fosforo
  - portal
  - owasp
  - seguridad
  - aplicación
type: app-owasp
area: aplicaciónes
status: vigente
created: 2026-03-07
updated: 2026-12-31
related:
  - "[[00-README|0101 Portal]]"
---

# OWASP - 0101 Portal

## 1. Ficha

- ID base: `SEC-0101-PORTAL-*`
- Plataforma: WEB
- Owner seguridad: Iván Ezequiel Iencinella
- Fecha: 2026-05-08

## 2. Baseline aplicable

- Web: OWASP Top 10 + ASVS.
- El MVP del portal prioriza controles sobre formularios públicos, manejo de datos de contacto, secretos e integraciónes server-side.

## 3. Checklist de controles

| ID                  | Control                                                                                               | Estado                      | Evidencia                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SEC-0101-PORTAL-001 | Los formularios del MVP permanecen publicos y no dependen de autenticación de usuario final.          | Aceptado para MVP           | `00-README.md`, `02-SRS.md`, `08-Decisiones de Arquitectura.md`                                                                                                                                                                                                                                                                                                                                                                  |
| SEC-0101-PORTAL-002 | Autorización por rol/recurso para operaciónes administrativas o de backoffice.                        | Definido a nivel documental | `docs/01-Arquitectura/Capacidades Compartidas/SRS-Identidad-y-Acceso.md`                                                                                                                                                                                                                                                                                                                                                         |
| SEC-0101-PORTAL-003 | Validación y sanitización de entradas en todos los formularios.                                       | Implementado en código      | `portal-api.ts` (contrato común con `fieldErrors` y mensajes amigables), `contact-api.ts`, `feedback-api.ts`, `03-FRD.md`, `09-Especificacion Tecnica.md`, tests `contact.test.ts` y `feedback.test.ts`                                                                                                                                                                                                                          |
| SEC-0101-PORTAL-004 | Proteccion contra abuso, rate limiting y minimización de datos de contacto.                           | Implementado en código      | `rate-limit.ts` (IP validada, HMAC-SHA256, bucket global, fallback local acotado), `portal_rate_limits` + RPC `check_portal_rate_limit` (migración `202612300001`), `pg_cron` para limpieza y purga a 12 meses, `contact-api.ts`, `feedback-api.ts`, tests `rate-limit.test.ts`; requiere aplicar la migración en Supabase                                                                                                       |
| SEC-0101-PORTAL-005 | Logging y auditoria de eventos sensibles de submit y fallo.                                           | Implementado en código      | `submissions.ts` (auditoría best-effort con `submissionId`), `contact-api.ts`, `feedback-api.ts`, `portal-email.ts`, migración `202608190001_create_portal_submissions.sql`                                                                                                                                                                                                                                                      |
| SEC-0101-PORTAL-006 | Manejo seguro de secretos y acceso server-side a Supabase.                                            | Implementado en código      | `08-Decisiones de Arquitectura.md`, `09-Especificacion Tecnica.md`, `src/lib/supabase-server.ts`; secretos server-only `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `PORTAL_RATE_LIMIT_HASH_SECRET` y `SUPABASE_SERVICE_ROLE_KEY`                                                                                                                                                                                                  |
| SEC-0101-PORTAL-007 | Consentimiento explícito, aviso de privacidad visible y tratamiento transparente de datos personales. | Parcial                     | `/privacidad` con responsable, datos, finalidad (incluida IP seudonimizada para rate limit), consentimiento, destinatarios, conservación, seguridad y cookies; canal `contacto@fosforo.com.ar`; checkbox visible en `PortalContactForm` y `PortalFeedbackForm`; validación server-side de `privacy`; enlace en footer y tests `portal-forms.test.tsx`. Pendientes: domicilio del responsable, sección de derechos y leyenda AAIP |
| SEC-0101-PORTAL-008 | Evitar fuga de detalles técnicos o datos personales en respuestas de error y logs.                    | Implementado en código      | `portal-api.ts` devuelve códigos y copy amigable sin mensajes internos; logs correlacionan por `submissionId` sin incluir cuerpo, email ni nombre; el webhook solo registra `emailId` y errores técnicos sin cuerpo ni direcciones                                                                                                                                                                                               |
| SEC-0101-PORTAL-009 | Verificar autenticidad de webhooks entrantes y evitar bucles o reenvíos duplicados.                   | Implementado en código      | `resend-webhook.ts` valida firma Svix con `RESEND_WEBHOOK_SECRET` sobre el cuerpo crudo, filtra `email.received` y destinatario `contacto@fosforo.com.ar`, omite bucles y usa `Idempotency-Key` por `svix-id`; tests `resend-webhook.test.ts`; configuración y verificación en `13-Runbook-Operativo.md`                                                                                                                         |

## 4. Riesgo aceptado

- Excepcion: no se exige autenticación de usuario final para consultar catalogo y enviar formularios durante el MVP.
- Justificación: se prioriza baja friccion de descubrimiento y colaboración temprana; se compensa con anti abuso y moderación.
- Aprobado por: producto.
- Fecha: 2026-05-08

## 5. Trazabilidad Seguridad -> Requisitos

| Seguridad           | Requisito relaciónado                                       |
| ------------------- | ----------------------------------------------------------- |
| SEC-0101-PORTAL-001 | NFR-0101-PORTAL-003                                         |
| SEC-0101-PORTAL-003 | FR-0101-PORTAL-004, FR-0101-PORTAL-005, FR-0101-PORTAL-006  |
| SEC-0101-PORTAL-004 | NFR-0101-PORTAL-003, ERM-0101-PORTAL-002                    |
| SEC-0101-PORTAL-005 | FR-0101-PORTAL-008, NFR-0101-PORTAL-005                     |
| SEC-0101-PORTAL-007 | FR-0101-PORTAL-004, FR-0101-PORTAL-005, FR-0101-PORTAL-011  |
| SEC-0101-PORTAL-008 | NFR-0101-PORTAL-003, NFR-0101-PORTAL-005                    |
| SEC-0101-PORTAL-009 | FR-0101-PORTAL-012, IR-0101-PORTAL-005, NFR-0101-PORTAL-003 |
