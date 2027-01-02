# cms

## 0.2.0

### Minor Changes

- 864d96e: Inicia la adaptación de las aplicaciones a áreas seguras y navegación web móvil coherente.

### Patch Changes

- Updated dependencies [864d96e]
- Updated dependencies [ace71d0]
- Updated dependencies [826083a]
- Updated dependencies [1c419c2]
- Updated dependencies [4e4a7fe]
- Updated dependencies [a8cf620]
  - @repo/ui@0.3.0
  - @repo/env@0.0.1
  - @repo/auth@0.1.1

## 0.1.0

### Minor Changes

- af91c0d: API de lectura publica del CMS (FR-CMS-005/006/007, UC-CMS-008): GET /api/content/{content_type} con auth por API key (tabla content_api_keys con hash SHA-256, migracion incluida + RPC de rate limit 100 req/min por ventana fija), solo entradas published, filtros por slug y por termino de taxonomia, paginacion y contrato de respuesta { ok, data, total, page, limit }. Entradas servidas con title derivado, data cruda, rendered de campos markdown sanitizado (marked + sanitize-html) y terminos asociados (CA-CMS-003). Cache doble capa: en memoria por instancia con TTL configurable (CMS_CACHE_TTL_SECONDS, tope 5 min) e invalidacion por content type para el webhook, y cache de borde via Cache-Control s-maxage=300 stale-while-revalidate=600 con header x-cache HIT/MISS. Errores: CMS_005 (401), CMS_006 (429 con retry-after), CMS_CONTENT_TYPE_NOT_FOUND (404).
- 1a836d6: Nueva app CMS base del ecosistema (Fase 1, paso 3): scaffold Astro SSR con middleware de secure headers, autenticacion delegada en la app logueo (redirect con return_to via PUBLIC_LOGUEO_URL y guard requireAppPermission(cms)), RUM integrado dia 1 con banner de consentimiento, panel con secciones Entradas/Tipos/Taxonomias y endpoint /api/health. En @repo/ui se agregan las primitivas reutilizables DataTable.astro (tabla accesible con estado vacio) y FormField.astro (campo de formulario con ayuda y error). Dependencias de Markdown al catalogo (marked, sanitize-html + types) para el render sanitizado del paso siguiente.
- e0b05ee: Gestion de content types del CMS (FR-CMS-001, UC-CMS-001): endpoint /api/admin/content-types con GET (roles del cms) y POST (solo admin, JSON y form-data para el panel); schema de campos personalizados con seis tipos (text, number, date, markdown, reference, media) y opciones tipadas (ref_content_type, multiple, max_length, help_text); validacion Zod dinamica del jsonb data de las entradas via buildEntryDataSchema (strict, rechaza claves no declaradas); deteccion de slug duplicado con el codigo del catalogo CMS-001 (409); auditoria content_type_created en content_audit_log; panel /admin/content-types con formulario y DataTable, visible solo para admin (RB-CMS-004); helper slugify.
- 2e2058b: Entradas y flujo editorial del CMS (FR-CMS-002/004), el corazon del panel: CRUD de entradas con revisiones inmutables (snapshot por guardado), maquina de estados draft->review->published->archived con rechazo con motivo obligatorio y restore de archivadas (solo admin), doble enforcement de transiciones (workflow en la app + RLS del paso 2), locking optimista por updated_at (ERM-CMS-001), auditoria completa en content_audit_log con registro de la version publicada reemplazada (RB-CMS-003), render Markdown sanitizado con marked + sanitize-html y vista previa via POST /api/admin/preview, y panel con listado paginado filtrable, editor JSON de campos, acciones de flujo segun rol y estado, historial de revisiones y vista previa.
- a8aede2: Medios y busqueda del CMS (FR-CMS-008/009). Medios: bucket publico cms-media en Supabase Storage con policies de escritura solo para admin/editor (migracion incluida), subida validando webp/jpeg hasta 2MB (RB-CMS-009, CMS_004) asociada a una entrada con registro en content_media y URL publica; listado y borrado desde el editor de entradas (override _method=delete para forms HTML). Busqueda: RPC search_content_entries security-invoker (la RLS filtra estados por rol en el panel; la API publica pasa statuses published), endpoints GET /api/admin/search y GET /api/content/search con API key y rate limit, minimo 3 caracteres sin comodines (CMS_007, 422).
- b60eb13: Taxonomias y terminos del CMS (FR-CMS-003, UC-CMS-010): endpoint /api/admin/taxonomies (GET roles del cms, POST solo admin) y /api/admin/taxonomies/terms (POST admin) con slugs inmutables (RB-CMS-008), unicidad por taxonomia (slug y nombre) y auditoria; asignacion N:M entrada-terminos via POST /api/admin/entries/[id]/terms (editor/admin, set completo con reemplazo y auditoria entry_terms_updated); filtro de listado de entradas por slug de termino (panel y API admin); panel /admin/taxonomies con creacion de taxonomias y terminos, y seccion de checkboxes agrupados por taxonomia en el editor de entradas. Errores: CMS_TAXONOMY_SLUG_DUPLICADO (409), CMS_TERM_DUPLICADO (409), CMS_TAXONOMY_NOT_FOUND (404).
- c3ab9d4: Webhooks de publicacion del CMS (FR-CMS-010, CA-CMS-005), ultimo bloque del MVP: suscripciones por app consumidora con URL https obligatoria y secreto HMAC-SHA256 por suscripcion (migracion incluida, gestion solo admin con panel /admin/webhooks); al aprobar una entrada se dispara fire-and-forget la secuencia completa: invalidacion del cache del content type (RB-CMS-010, paso 7), emision del webhook firmado con header x-cms-signature y reintentos con backoff (3 intentos), y evento de producto cms.entry.published al RUM (CA-CMS-006). La transicion nunca se bloquea ni falla por el despacho. Pendiente documentado: notificacion a revisores/editores (IR-CMS-004) queda ligada a la app Sistema de Notificaciones; el audit_log ya deja la trazabilidad.

### Patch Changes

- Updated dependencies [7476b07]
- Updated dependencies [1a836d6]
- Updated dependencies [28da401]
- Updated dependencies [4049ef3]
  - @repo/analytics@0.1.0
  - @repo/ui@0.2.0
  - @repo/auth@0.1.0
