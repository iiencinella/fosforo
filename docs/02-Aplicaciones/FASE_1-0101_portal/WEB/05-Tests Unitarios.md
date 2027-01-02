---
tags:
  - proyecto/fosforo
  - portal
  - tests
  - aplicación
type: app-tests
area: aplicaciónes
status: vigente
created: 2026-03-07
updated: 2027-01-02
related:
  - "[[00-README|0101 Portal]]"
---

# Tests Unitarios - 0101 Portal

## 1. Ficha

- ID base: `TC-0101-PORTAL-*`
- Owner QA: Iván Ezequiel Iencinella
- Fecha: 2026-12-29

## 2. Estrategia

- Framework: Vitest para servicios, validadores, utilidades y componentes aislados; Testing Library para componentes React si la implementación lo requiere.
- Alcance unitario: carga y transformación de catálogo/novedades desde archivos versionados, validación de formularios, mapeo de estados visuales y servicios de persistencia desacoplados de la infraestructura.
- Exclusiones justificadas: navegación end-to-end, integración real con Supabase y despliegue en Vercel, que corresponden a integración o smoke tests posteriores.

## 3. Matriz de pruebas

| ID                 | Requisito trazado                                           | Tipo                | Archivo(s)                                                         | Estado                                                                                                                                                                                                                          |
| ------------------ | ----------------------------------------------------------- | ------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TC-0101-PORTAL-001 | FR-0101-PORTAL-001, FR-0101-PORTAL-002                      | Unitario            | `apps-catalog.test.ts`                                             | Aprobado: agrupado, orden, categoría canónica y Chatbot                                                                                                                                                                         |
| TC-0101-PORTAL-002 | FR-0101-PORTAL-003                                          | Unitario            | —                                                                  | Pendiente                                                                                                                                                                                                                       |
| TC-0101-PORTAL-003 | FR-0101-PORTAL-004, FR-0101-PORTAL-011                      | Integración liviana | `contact.test.ts`, `submissions.test.ts`, `portal-forms.test.tsx`  | Aprobado: envío, consentimiento, errores por campo, fallback HTML, rate limit, persistencia y email caído                                                                                                                       |
| TC-0101-PORTAL-004 | FR-0101-PORTAL-005, FR-0101-PORTAL-011                      | Integración liviana | `feedback.test.ts`, `submissions.test.ts`, `portal-forms.test.tsx` | Aprobado: envío, mínimo de mensaje, consentimiento, errores por campo, fallback HTML, rate limit y persistencia                                                                                                                 |
| TC-0101-PORTAL-005 | FR-0101-PORTAL-006                                          | Unitario            | —                                                                  | Pendiente                                                                                                                                                                                                                       |
| TC-0101-PORTAL-006 | FR-0101-PORTAL-007, FR-0101-PORTAL-008                      | Unitario            | `submissions.test.ts`                                              | Parcial: persistencia y auditoría best-effort                                                                                                                                                                                   |
| TC-0101-PORTAL-007 | FR-0101-PORTAL-009, NFR-0101-PORTAL-004                     | Unitario / DOM      | `rate-limit.test.ts`, `portal-forms.test.tsx`                      | Parcial: rate limit en memoria y estados/validación accesible de formularios; faltan estados de carga de catálogo/novedades                                                                                                     |
| TC-0101-PORTAL-008 | FR-0101-PORTAL-010                                          | DOM                 | `mobile-surfaces.test.tsx`                                         | Parcial: menú móvil accesible compartido                                                                                                                                                                                        |
| TC-0101-PORTAL-009 | NFR-0101-PORTAL-005                                         | Unitario            | `health.test.ts`                                                   | Aprobado: estados ok/degraded y versión de `package.json`                                                                                                                                                                       |
| TC-0101-PORTAL-010 | UC-0101-PORTAL-001                                          | Unitario            | `whatsapp.test.ts`                                                 | Aprobado: codificación única y normalización del número                                                                                                                                                                         |
| TC-0101-PORTAL-011 | NFR-0101-PORTAL-003                                         | Unitario            | `submissions.test.ts`, `contact.test.ts`, `feedback.test.ts`       | Aprobado: fallos de auditoría/email no revierten el envío                                                                                                                                                                       |
| TC-0101-PORTAL-012 | FR-0101-PORTAL-004, FR-0101-PORTAL-005, NFR-0101-PORTAL-004 | DOM                 | `portal-forms.test.tsx`                                            | Aprobado: checkbox de privacidad visible, botón deshabilitado hasta aceptar la privacidad y habilitado en el HTML inicial para el fallback sin JavaScript, errores accesibles, foco inicial, éxito/limpieza y banners iniciales |
| TC-0101-PORTAL-013 | FR-0101-PORTAL-011                                          | Unitario            | `privacidad.test.ts`                                               | Aprobado: canal `contacto@fosforo.com.ar`, plazo de 12 meses y no exposición del correo personal                                                                                                                                |
| TC-0101-PORTAL-014 | NFR-0101-PORTAL-004, NFR-0101-PORTAL-007                    | Unitario            | `seo.test.ts`, `content-text.test.ts`                              | Aprobado: canonical sin query/hash ni barra final y con origen configurado, JSON-LD escapado y con breadcrumbs/artículo/colección, `robots.txt`, sitemap XML y resumen de texto plano de novedades                              |

### 3.1 Suite actual

- Portal: 11 archivos (`apps-catalog.test.ts`, `rate-limit.test.ts`, `submissions.test.ts`, `whatsapp.test.ts`, `contact.test.ts`, `feedback.test.ts`, `health.test.ts`, `privacidad.test.ts`, `resend-webhook.test.ts`, `seo.test.ts`, `content-text.test.ts`) y 73 tests.
- UI compartida: 2 archivos (`mobile-surfaces.test.tsx`, `portal-forms.test.tsx`) y 20 tests.
- Evidencia de ejecución 2027-01-02: `pnpm --filter portal test:unit` → 11 archivos, 73 tests en verde; `pnpm --filter @repo/ui test:unit` → 2 archivos, 20 tests en verde; `pnpm --filter portal build` genera `robots.txt` y `sitemap.xml` con 38 URLs (9 fijas, 27 apps y 2 novedades).
- Verificación de build para SEO: `robots.txt` bloquea `/api/` y declara el sitemap; el canonical de cada página coincide con las URLs del sitemap; con `VERCEL_ENV=production` no se emite `noindex`.
- Pendiente manual: skip link, menú móvil y filtros con lector de pantalla, y auditoría Lighthouse/axe (ver `13-Runbook-Operativo.md`).
- Comando de verificación de tipos: `pnpm --filter portal check-types` y `pnpm --filter @repo/ui check-types` → 0 errores.

## 4. Cobertura objetivo

- Cobertura global: [>= 70%]
- Modulos criticos: [>= 85%]

## 5. Criterios de aprobación

- [ ] Tests unitarios criticos en verde
- [ ] Cobertura minima alcanzada
- [ ] Trazabilidad FR -> TC actualizada
- [ ] Validaciónes anti abuso y errores esperados cubiertos en formularios
