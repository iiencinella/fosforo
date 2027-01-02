---
tags:
  - proyecto/fosforo
  - portal
  - frd
  - aplicación
type: app-frd
area: aplicaciónes
status: vigente
created: 2026-03-07
updated: 2027-01-02
related:
  - "[[00-README|0101 Portal]]"
  - "[[../../00-General/08-FRD-Maestro|FRD Maestro]]"
---

# FRD - 0101 Portal

## 1. Ficha

- ID base: `RB-0101-PORTAL-*`, `UC-0101-PORTAL-*`
- Plataforma: WEB
- Owner funcional: Iván Ezequiel Iencinella
- Fecha: 2026-05-08

## 2. Casos de uso

| ID                 | Caso de uso                                    | Flujo principal                                                                                                                                                         | Excepciones                                                                                                       |
| ------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| UC-0101-PORTAL-001 | Descubrir aplicaciónes del ecosistema.         | El visitante entra al portal, revisa el catálogo y navega a una app o a su detalle/estado.                                                                              | No hay apps publicadas, falla la lectura o existe una app sin enlace activo.                                      |
| UC-0101-PORTAL-002 | Consultar novedades del ecosistema.            | El visitante abre la sección de noticias, revisa novedades y sigue enlaces relaciónados.                                                                                | No hay novedades publicadas o la fuente editorial falla.                                                          |
| UC-0101-PORTAL-003 | Enviar una consulta de soporte o contacto.     | El visitante completa el formulario, valida campos y recibe confirmación de envío.                                                                                      | Campos inválidos, abuso detectado o error de persistencia.                                                        |
| UC-0101-PORTAL-004 | Enviar feedback o ideas sobre aplicaciónes.    | El visitante selecciona la categoría de feedback, escribe el mensaje y lo envía.                                                                                        | Falta contexto mínimo, envío duplicado o error de backend.                                                        |
| UC-0101-PORTAL-005 | Proponer una corrección o integración técnica. | El desarrollador accede a la sección técnica, revisa lineamientos y navega al repositorio para abrir un pull request.                                                   | Faltan lineamientos claros, el enlace al repositorio no funciona o no queda claro el proceso.                     |
| UC-0101-PORTAL-006 | Recibir y reenviar correos de contacto.        | Una persona escribe a `contacto@fosforo.com.ar`; Resend Inbound dispara `email.received`, el portal verifica la firma y reenvía el correo a la casilla del responsable. | Firma inválida, evento ajeno, destinatario fuera de `contacto@fosforo.com.ar`, potencial bucle o fallo de Resend. |

## 3. Reglas de negocio

| ID                 | Regla                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RB-0101-PORTAL-001 | Toda aplicación publicada en el portal debe exhibir un estado explícito y un texto breve que explique disponibilidad o siguiente acción.                                                                                                                                                                                                 |
| RB-0101-PORTAL-002 | Una novedad sólo puede publicarse si está asociada al ecosistema o a una aplicación concreta y tiene fecha visible.                                                                                                                                                                                                                      |
| RB-0101-PORTAL-006 | La grilla de novedades sólo debe mostrar posteos cuya `fecha_creación` sea igual o anterior a la fecha local del usuario.                                                                                                                                                                                                                |
| RB-0101-PORTAL-003 | Los formularios públicos deben solicitar únicamente la información mínima necesaria para responder o clasificar el envío.                                                                                                                                                                                                                |
| RB-0101-PORTAL-004 | Las sugerencias técnicas del MVP no se registran por formulario propio: deben canalizarse mediante pull requests al repositorio.                                                                                                                                                                                                         |
| RB-0101-PORTAL-005 | Ningún error de envío debe dejar al usuario sin feedback; siempre debe mostrarse estado de éxito o fallo recuperable.                                                                                                                                                                                                                    |
| RB-0101-PORTAL-007 | Ambos formularios deben mostrar un checkbox de privacidad vacío por defecto y enlazar al aviso de privacidad de `/privacidad`; con JavaScript activo el botón de envío permanece deshabilitado hasta aceptar la privacidad, el HTML inicial lo deja habilitado para el fallback sin JavaScript y sin aceptación no se persiste el envío. |
| RB-0101-PORTAL-010 | El pie de página enlaza `/equipo` y `/privacidad`. El filtrado del catálogo marca el chip activo con `aria-current`, anuncia el resultado a lectores de pantalla y sigue funcionando al volver a la página con las transiciones de Astro. La página actual se marca con `aria-current="page"` en la navegación y en los breadcrumbs.     |

## 4. Validaciónes y errores esperados

| Contexto                     | Validación                                                                                                                                                                  | Error                                                                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo de apps             | Cada app debe incluir `slug`, `name`, `resume`, `category` y `status` en frontmatter versionado.                                                                            | `PORTAL_APPS_INVALID_DATA` - El catálogo no pudo renderizarse por datos incompletos.                                                                                                            |
| Novedades                    | Sólo se renderizan posteos con `fecha_creación` <= fecha local del dispositivo del visitante.                                                                               | `PORTAL_NEWS_NOT_PUBLISHED_YET` - La novedad aún no está publicada para tu fecha.                                                                                                               |
| Formulario de contacto       | `nombre`, `email`, `mensaje` y `privacidad` son obligatorios.                                                                                                               | `PORTAL_VALIDATION_ERROR` (400) con `fieldErrors` y copy amigable; `PORTAL_INVALID_REQUEST` (400) si el cuerpo no se puede leer.                                                                |
| Feedback general             | `nombre`, `contact_channel`, `categoria`, `mensaje` (mínimo 20 caracteres) y `privacidad` son obligatorios.                                                                 | `PORTAL_VALIDATION_ERROR` (400) con `fieldErrors` y copy amigable; `PORTAL_INVALID_REQUEST` (400) si el cuerpo no se puede leer.                                                                |
| Sección para desarrolladores | Debe exponer repositorio, expectativas mínimas de contribución y referencia al flujo de PR.                                                                                 | `PORTAL_DEV_GUIDE_UNAVAILABLE` - No se pudo cargar la guía de contribución técnica.                                                                                                             |
| Envíos públicos              | Se valida rate limit distribuido (5/min por IP en ventana fija de 60 s) y anti spam antes de persistir; IP hasheada con HMAC y bucket global para IP desconocida.           | `PORTAL_RATE_LIMITED` (429) con `Retry-After` y `retryAfterSeconds` reales; mensaje: "Recibimos varios envíos seguidos. Esperá un minuto y volvé a intentar." En HTML: `303` a `?error=limite`. |
| Persistencia de envíos       | La fila principal del envío es la fuente de verdad; auditoría y email son best-effort.                                                                                      | `PORTAL_PERSISTENCE_ERROR` (503) solo si falla guardar; `PORTAL_UNEXPECTED_ERROR` (500) ante fallo no controlado.                                                                               |
| Webhook Resend Inbound       | Se exige firma Svix válida con `RESEND_WEBHOOK_SECRET`, evento `email.received` y destinatario `contacto@fosforo.com.ar`; se omite si el remitente o destino generan bucle. | `400` si faltan headers o la firma es inválida; `200` con `skipped` para eventos/destinatarios/bucles; `500` si falta configuración o falla el reenvío para que Resend reintente.               |

Nota de homologación: los códigos anteriores `PORTAL_CONTACT_INVALID_INPUT` y `PORTAL_FEEDBACK_INVALID_INPUT` quedan reemplazados por `PORTAL_VALIDATION_ERROR`; la validación por campo se expone en `fieldErrors` y los detalles técnicos solo se registran en logs del servidor.

## 5. Estados funcionales

- En móvil el catálogo usa chips desplazables con estado activo accesible y conserva `categoria` y el fragmento; la navegación principal no agrega barra inferior.
- Las tarjetas del catálogo permiten que títulos, descripciones y metadatos envuelvan sin recortarse. Cuando la tarjeta es estrecha, el estado de la aplicación se muestra debajo del título.
- Estado `loading`: skeleton para catálogo, novedades y formularios en procesamiento; en formularios el botón se deshabilita y cambia a "Enviando tu mensaje...".
- Estado `empty`: mensaje claro cuando todavía no existen apps publicadas, novedades o resultados para una sección.
- Estado `error`: mensaje amigable con opción de reintentar; los errores por campo se asocian con `aria-invalid` y `aria-describedby`, se enfoca el primer campo inválido y el resumen se anuncia con `role="alert"`/`aria-live`.
- Estado `success`: confirmación breve con identificación contextual del tipo de envío realizado, anunciada con `role="status"`/`aria-live="polite"`.
- Mejora progresiva: con JavaScript, `PortalContactForm` y `PortalFeedbackForm` (en `@repo/ui`) envían por `fetch` y conservan los valores ante errores. Sin JavaScript, ambos formularios hacen POST nativo y el backend redirige con `303` a `?ok=1` o `?error=validacion|limite|persistencia|inesperado`; las páginas `/contacto` y `/feedback` se renderizan en servidor para mostrar el aviso correspondiente.

## 6. Trazabilidad FRD -> SRS

| FRD                                                         | SRS                                     |
| ----------------------------------------------------------- | --------------------------------------- |
| UC-0101-PORTAL-001 / RB-0101-PORTAL-001                     | FR-0101-PORTAL-001, FR-0101-PORTAL-002  |
| UC-0101-PORTAL-002 / RB-0101-PORTAL-002                     | FR-0101-PORTAL-003                      |
| UC-0101-PORTAL-003 / RB-0101-PORTAL-003, RB-0101-PORTAL-007 | FR-0101-PORTAL-004, FR-0101-PORTAL-011  |
| UC-0101-PORTAL-004 / RB-0101-PORTAL-004, RB-0101-PORTAL-007 | FR-0101-PORTAL-005, FR-0101-PORTAL-011  |
| UC-0101-PORTAL-005 / RB-0101-PORTAL-005                     | FR-0101-PORTAL-006, FR-0101-PORTAL-009  |
| UC-0101-PORTAL-006 / RB-0101-PORTAL-009                     | FR-0101-PORTAL-012, IR-0101-PORTAL-005  |
| UC-0101-PORTAL-001 / RB-0101-PORTAL-010                     | FR-0101-PORTAL-001, NFR-0101-PORTAL-004 |
