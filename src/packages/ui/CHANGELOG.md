# @repo/ui

## 0.3.0

### Minor Changes

- 864d96e: Mejora el menú móvil compartido y agrega presentación de sheet y control voluntario de pantalla completa.
- 826083a: Agrega consentimiento visible de privacidad y errores accesibles en los formularios de contacto y feedback, incorpora `PortalFeedbackForm` con fallback nativo, unifica el contrato de errores del portal, publica `/privacidad` con canal `contacto@fosforo.com.ar` y corrige el copy de la interfaz tocada.
- 4e4a7fe: Agrega SEO técnico al portal: URLs canónicas absolutas sin query ni barra final, `robots.txt` y `sitemap.xml` generados en build, datos estructurados JSON-LD (Organization, WebSite, BreadcrumbList, Article, CollectionPage y WebPage), `og:locale` con dimensiones de imagen y `noindex` automático en previews. Actualiza el objetivo de accesibilidad a WCAG 2.2 AA con skip link al contenido principal, filtrado del catálogo anunciado por `aria-live`, breadcrumbs con `aria-current`, `/equipo` en el footer y enlaces únicos en el 404. En `@repo/ui`, `TeamMemberAvatar` trata como decorativas las imágenes sin `imageAlt` y `portal.css` agrega los estilos del skip link con la excepción documentada del video del hero.

### Patch Changes

- ace71d0: Deshabilita el botón de envío de los formularios de contacto y feedback hasta aceptar el aviso de privacidad, manteniendo el HTML inicial habilitado para conservar el fallback sin JavaScript.
- a8cf620: Corrige el desborde de texto en las tarjetas de aplicaciones y muestra el estado debajo del título cuando la tarjeta es estrecha.

## 0.2.0

### Minor Changes

- 1a836d6: Nueva app CMS base del ecosistema (Fase 1, paso 3): scaffold Astro SSR con middleware de secure headers, autenticacion delegada en la app logueo (redirect con return_to via PUBLIC_LOGUEO_URL y guard requireAppPermission(cms)), RUM integrado dia 1 con banner de consentimiento, panel con secciones Entradas/Tipos/Taxonomias y endpoint /api/health. En @repo/ui se agregan las primitivas reutilizables DataTable.astro (tabla accesible con estado vacio) y FormField.astro (campo de formulario con ayuda y error). Dependencias de Markdown al catalogo (marked, sanitize-html + types) para el render sanitizado del paso siguiente.

## 0.1.0

### Minor Changes

- 1434aae: Compartir citas bíblicas con deep links: /compartir soporta vista de cita única (?ref=&version=) cuyo enlace social lleva a /?modo=busqueda&q=<cita>&version=<code>; modo Lectura suma botón de compartir (panel y modal); búsqueda por palabra clave permite compartir cada resultado con su cita exacta; liturgia comparte la cita específica del slot. Fix: @repo/ui agrega script build para que turbo genere dist antes de las apps consumidoras.
