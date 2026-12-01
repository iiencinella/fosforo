---
title: Matriz de validación de la experiencia web móvil
date: 2026-12-01
status: pendiente-de-ejecucion
branch: feat/experiencia-movil-inmersiva
---

# Matriz de validación web móvil

## Alcance y estado

Esta matriz organiza el cierre de la experiencia web móvil de las diez apps de Fósforo. **No acredita una aplicación nativa, una PWA ni pantalla completa automática.** Los resultados de Firefox en escritorio, los tests DOM y los E2E HTTP no sustituyen iOS Safari ni Chrome Android en dispositivos reales.

Estado inicial al 2026-12-01:

- `pnpm --filter horarios test:unit`: **25 pruebas aprobadas** en dos archivos. No prueba la UI ni los datos reales.
- `pnpm --filter @repo/ui test:unit`: **7 pruebas DOM aprobadas**; cubren partes del menú, modales, modos de Biblia y fullscreen simulado, no el navegador del teléfono.
- En Firefox 161 sin interfaz se midieron el 2026-12-01 cuatro rutas públicas de Portal (`/`, `/apps?categoria=lectura`, `/contacto`, `/feedback`) en ocho tamaños: 320×640, 360×800, 390×844, 430×932, 768×1024, 900×1024, 844×390 y 1440×900. En las 32 mediciones, los anchos del documento y del body no excedieron `innerWidth`; la hamburguesa era visible hasta 900 px y no a 1440 px. Fue una comprobación geométrica con tema claro, sin probar interacción, zoom, movimiento reducido ni estado HTTP de cada ruta; la portada respondió HTTP 200. No implica aprobación del Portal completo.
- En una sesión anterior se revisaron capturas parciales en Firefox de Portal, Biblia, Cancionero y el login de Administración. Los archivos temporales ya no están disponibles: **repetir las capturas y conservar evidencia** antes de dar por aprobada la regresión visual. No se realizó una matriz automatizada completa de las diez apps.
- Horarios está **en migración**: una ejecución SSR local devolvió HTTP 500 al recibir un `startTime` nulo. Investigar durante su migración, sin cambiar datos o reglas de negocio desde esta matriz; ver [su especificación técnica](../02-Aplicaciones/FASE_1-0106_horarios/WEB/09-Especificacion%20Tecnica.md).
- Las pruebas unitarias anteriores se ejecutaron con **Node 26**, fuera de los engines declarados: repetir los comandos con las versiones compatibles del workspace antes del cierre.
- Todavía no hay resultados registrados en teléfonos reales ni una URL de preview asociada a estos cambios sin commit.

## Preparación segura

1. Registrar el **commit exacto**, fecha, persona que prueba, app, URL, entorno, versión del navegador y dispositivo/OS. Una preview de rama solo contiene cambios **ya publicados en ese commit**, no los cambios locales sin commit.
2. Elegir una instancia HTTPS de prueba/preview que corresponda a ese commit. Obtener la URL y habilitar el acceso siguiendo el proceso del proyecto; si hay protección, autenticar al verificador sin desactivarla ni compartir tokens. La creación del despliegue o el push requieren autorización separada.
3. Usar cuentas y datos de prueba con los roles necesarios para Administración, CMS y Log. No registrar contraseñas, cookies, tokens, enlaces de recuperación, datos personales ni contenido sensible en capturas o incidencias. No ejecutar operaciones destructivas en producción.
4. Alternativamente, en una red privada de confianza, iniciar **solo la app necesaria** con `pnpm --filter <app> exec astro dev --host 0.0.0.0 --port <puerto>` y abrir `http://<IP-de-la-PC>:<puerto>/` desde el teléfono. Comprobar la salida del servidor y detenerlo al terminar con `pnpm --filter <app> exec astro dev stop`.
5. El servidor expuesto en LAN es accesible para otros equipos de la red. Evitar credenciales y datos reales en HTTP; algunas APIs, incluidos fullscreen o portapapeles, pueden requerir HTTPS/contexto seguro. Para auth, funciones cross-app y APIs sensibles preferir una preview HTTPS de prueba con configuración validada.

## Cómo registrar cada ejecución

Para cada fila y plataforma anotar `Pendiente`, `Aprobado`, `Falla` o `Bloqueado`, junto con:

- Fecha, responsable, commit, URL/entorno, dispositivo, versión de iOS/Android y Safari/Chrome.
- Ancho y alto CSS observados, orientación, tema, zoom y ajustes de accesibilidad aplicados.
- Casos ejecutados por ID, resultado y evidencia accesible para el equipo (captura o incidencia sin secretos). Si un caso no aplica, explicar por qué; no marcarlo aprobado por omisión.
- Para fallas: pasos, resultado esperado/observado, impacto, ruta y enlace a incidencia. Para bloqueos: causa y responsable de desbloqueo.

## Casos comunes en cada teléfono

| ID | Acción | Resultado esperado |
| --- | --- | --- |
| M-01 | Abrir la app en retrato y paisaje; recorrer inicio, final y navegación. | Safe areas respetadas; nada importante queda debajo del notch, barra inferior o controles fijos; sin desbordamiento horizontal de página. |
| M-02 | Abrir y cerrar el menú; intentar desplazar el fondo; repetir con poca altura. | Menú desplazable, cierre visible y fondo bloqueado mientras corresponde; al cerrar se recuperan scroll y foco. |
| M-03 | Usar los formularios y abrir el teclado virtual. | Campo, error y acción de envío alcanzables; no se fuerza zoom por inputs pequeños ni se pierde información. |
| M-04 | Cambiar tema claro/oscuro y volver a cargar; activar movimiento reducido. | Contenido y controles legibles en ambos temas; preferencia de movimiento respetada. |
| M-05 | Ampliar al 200 %, desplazarse y usar teclado físico cuando esté disponible. | Texto y acciones utilizables; foco visible y no oculto. Registrar por separado si no hay teclado físico. |
| M-06 | Activar VoiceOver en iOS o TalkBack en Android; recorrer menú y controles. | Nombres, estados y orden comprensibles; destino activo anunciado cuando hay bottom navigation y foco limitado al diálogo abierto. |
| M-07 | Navegar a una ruta profunda, recargar y usar atrás. | Parámetros y retornos relevantes conservados, sin salir inesperadamente ni perder contexto. |

Para las pruebas locales adicionales usar anchos CSS de **320, 360, 390, 430, 768 y 900 px**, retrato/paisaje y un ancho de escritorio. En cada ruta relevante comprobar visualmente el desbordamiento y, con consola de navegador, comparar `document.documentElement.scrollWidth` con `window.innerWidth`; revisar además los contenedores internos de scroll autorizados. Repetir con zoom 200 %, temas y movimiento reducido. Esas comprobaciones son **pendientes** y no prueban teclado nativo ni safe areas físicas.

### Medición local reproducible con Firefox

La herramienta opcional `scripts/qa-movil-viewport.mjs` solo mide anchos del documento/body, visibilidad CSS de `.nav-toggle` y tema en ocho tamaños. No comprueba estado HTTP, que la ruta no sea una página de error, interacción, zoom, reduced motion ni accesibilidad. Verificar previamente cada ruta y registrar manualmente lo que queda pendiente. Requiere Node compatible con el workspace y Firefox con WebDriver BiDi; no instala Playwright ni dependencias nuevas.

Usar un **perfil temporal**, sin credenciales personales; el puerto de depuración permite controlar ese navegador y debe permanecer accesible solo en localhost. Con Portal ya iniciado en `127.0.0.1:4351`, en una terminal:

```bash
mkdir -p /tmp/opencode/firefox-qa
MOZ_HEADLESS=1 firefox --headless --no-remote --profile /tmp/opencode/firefox-qa --remote-debugging-port 9222 about:blank
```

En otra terminal, tras comprobar que las rutas responden y muestran el contenido esperado:

```bash
node scripts/qa-movil-viewport.mjs http://127.0.0.1:4351 / '/apps?categoria=lectura' /contacto /feedback > /tmp/opencode/portal-viewport-results.json
```

El JSON no imprime queries ni fragmentos; `routeIndex` identifica el orden de las rutas proporcionadas. Código de salida 1 indica overflow de documento/body y 2 indica argumentos insuficientes. Cualquier error de conexión, login, página protegida o dato faltante deja la verificación sin aprobar. No pasar tokens en rutas ni capturar datos sensibles. Al terminar, cerrar el Firefox de prueba y detener la app. Para otras apps sustituir el origen y rutas; no usar la medición para dar por validados dispositivos reales.

## Matriz por aplicación

Las dos columnas de dispositivo se mantienen pendientes hasta registrar evidencia de cada combinación. Los casos M-01 a M-07 se aplican cuando correspondan, además de los casos particulares.

| App | Ruta y casos particulares | Firefox/desktop local | iOS Safari real | Chrome Android real |
| --- | --- | --- | --- | --- |
| Portal | `/`, `/apps?categoria=…`, `/contacto`, `/feedback`, ruta 404: filtro/hash/atrás, envío y recuperación. Sin bottom navigation. | Parcial: geometría 32 mediciones 2026-12-01; interacción y capturas pendientes | Pendiente | Pendiente |
| Biblia | `/?modo=lectura`, `busqueda`, `liturgia`, `/compartir`, `/estado`, `/widget/gospel`: modal superior y atrás, URL, compartir y fullscreen voluntario. Widget independiente. | Parcial anterior; repetir y guardar evidencia | Pendiente | Pendiente |
| Administración | `/login`, `/admin/dashboard`, iglesias, horarios, roles y personas: drawer, tablas, formularios y acciones según roles de prueba. | Solo login parcial anterior; panel pendiente | Pendiente | Pendiente |
| Calendario | `/?date=…`, fechas entre meses/años y `/widget/day`: vista diaria bajo 720 px, enlaces y widget independiente. | Pendiente | Pendiente | Pendiente |
| Horarios | `/` con filtros y `temple`: búsqueda, paginación y retorno con contexto. No solicitar geolocalización nueva. | Bloqueado por HTTP 500 observado; revalidar después de la migración | Bloqueado hasta contar con instancia funcional | Bloqueado hasta contar con instancia funcional |
| Cancionero | `/buscar?motor=A\|B\|C`, canción, contribución y moderación: tabs, transposición, acordes y barra por rol; sin barra en auth. | Inicio parcial anterior; repetir y guardar evidencia | Pendiente | Pendiente |
| Logueo | `/login`, `/register`, `/`: shell compacta, errores, consentimiento RUM y cierre de sesión según entorno de prueba. | Pendiente | Pendiente | Pendiente |
| Usuario | `/auth/login`, `/auth/register`, `/auth/reset-password`, `/perfil`, `/admin/usuarios`: recuperación y limpieza del fragmento al completar; tabla y permisos. | Pendiente | Pendiente | Pendiente |
| CMS | `/admin/entries` y detalle: filtros, preview inline, conflicto de edición sin pérdida de texto, medios y roles. | Pendiente | Pendiente | Pendiente |
| Log | `/logs`, detalle y dashboards: filtros/paginación al volver, scroll de tablas/stack y alternativa textual de gráficos; roles actuales. | Pendiente | Pendiente | Pendiente |

## Casos de alto riesgo

### Biblia: fullscreen e historial

1. En Lectura abrir un capítulo y usar atrás: debe cerrarse la capa superior. Desde Búsqueda abrir un resultado y usar atrás: deben volver los resultados con su contexto. Comprobar cierre por botón, Escape si hay teclado y backdrop.
2. Solo si se ofrece el control, tocar **Pantalla completa**, verificar entrada y salida visible, y probar rechazo/salida del navegador. Si la API no está disponible o rechaza la solicitud, registrar el soporte observado y comprobar que la web siga usable; **no exigir fullscreen en iPhone ni asumir soporte uniforme**.
3. Abrir compartir y las rutas profundas sin incluir tokens o identificadores de overlay en las evidencias.

### Tablas, edición y roles

1. En Administración, Usuario, CMS y Log, desplazar tablas horizontalmente por tacto y teclado cuando sea posible; comprobar columnas, controles, foco y feedback sin pérdida de datos.
2. En CMS, usar dos sesiones de prueba: editar una entrada en ambas, guardar una y confirmar que la otra informa conflicto sin perder su texto. No sustituir esta prueba por una captura estática.
3. En Cancionero comprobar permisos reales de la barra y el menú, y operar acordes y tabs por tacto y teclado. En Log verificar que volver de un detalle conserva la consulta y no acepta un retorno externo.
4. En Usuario probar recuperación únicamente con una cuenta de prueba; comprobar que el fragmento se limpia tras el éxito sin copiar su contenido a la evidencia.

## Criterio de cierre

No marcar la matriz ni el cambio completo como aprobados hasta ejecutar los casos aplicables en **ambos dispositivos reales**, completar las comprobaciones locales y escritorio, resolver o aceptar explícitamente cada falla/bloqueo y adjuntar la evidencia. Si no se dispone de un dispositivo o de una instancia funcional, mantener esa combinación como `Pendiente` o `Bloqueado`; no sustituirla por emulación.
