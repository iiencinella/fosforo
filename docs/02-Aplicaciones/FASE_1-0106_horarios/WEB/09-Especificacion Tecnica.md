---
tags:
  - proyecto/fosforo
  - horarios
  - arquitectura
  - especificación-tecnica
  - aplicación
type: app-tech-spec
area: aplicaciónes
status: vigente
created: 2026-05-26
updated: 2026-12-01
related:
  - "[[00-README|0106 Horarios]]"
---

# Especificación Tecnica - 0106_horarios

## Herramientas y tecnologias

- Plataforma: WEB
- Framework principal: Astro (SSR) con islands para interacciones puntuales de filtros/listados.
- Lenguaje principal: TypeScript.
- Herramientas de build: Astro build, pnpm y Turborepo.
- Testing: Vitest para logica de dominio y componentes puros + pruebas de integracion de endpoints.

## Arquitectura tecnica

- Patrón de arquitectura: app web por capas con paginas Astro, componentes UI compartidos y servicios server-side para dominio de horarios.
- Modulos principales: `home-search`, `results-list`, `temple-detail`, `filters`, `liturgical-links`, `api`, `observability`, `shared-shell`.
- Dependencias compartidas: `@repo/ui`, `@repo/tailwind-config`, contratos utilitarios de ecosystem y capacidad de logs.

## Modelos de datos

- Modelo 1: catalogo de templos y celebraciones en Supabase (`horarios_temples`, `horarios_celebrations`).
- Modelo 2: telemetria de consultas (`horarios_search_events`) con retencion acotada y sin PII directa.

## Endpoints (si aplica)

| Metodo | Ruta                 | Proposito                                                                 |
| ------ | -------------------- | ------------------------------------------------------------------------- |
| GET    | `/api/celebraciones` | Buscar celebraciones por texto, tipo, fecha, horario y cercania opcional. |
| GET    | `/api/templos/[id]`  | Obtener detalle de templo y proximas celebraciones.                       |
| GET    | `/api/health`        | Exponer estado de salud operativo y version desplegada.                   |
| POST   | `/api/events/search` | Registrar telemetria basica de busquedas (MVP interno).                   |

## Consideraciónes UI/UX

- `BaseLayout.astro` mantiene la shell existente. El formulario rápido y los filtros GET conservan el contexto sin agregar una barra inferior ni solicitar geolocalización.
- Navegación principal: home con buscador visible + acceso a santoral y evangelio del dia; header/footer alineados al ecosistema.
- Estados de interfaz (loading/empty/error/success): skeleton de resultados, vacio guiado, error recuperable y confirmacion de resultados encontrados.
- Accesibilidad base: foco visible, labels explicitos en controles de filtro, soporte teclado y contraste objetivo AA.

## Adaptación móvil y migración pendiente

En la rama `feat/experiencia-movil-inmersiva` se prepararon los siguientes cambios, sin declarar cerrada la migración de Horarios:

- `src/components/Head.astro`: `viewport-fit=cover` y `theme-color` sincronizado con el tema.
- `src/pages/index.astro` y `src/styles/global.css`: búsqueda rápida en la portada, formularios GET que conservan los filtros y coordenadas ya recibidas, y controles adaptados a móvil. No se agregó una solicitud de permiso de geolocalización.
- `package.json`: `test:unit` ejecuta las suites Vitest existentes. El 2026-12-01 pasaron 25 pruebas en dos archivos; la ejecución usó Node 26, fuera de las versiones declaradas por el repositorio.
- La cabecera, los tokens y las áreas seguras reutilizan `@repo/ui` y `@repo/tailwind-config`.

**Hallazgo a retomar durante la migración:** en una ejecución local del 2026-11-29, `GET /` y una búsqueda respondieron HTTP 500. La traza apuntó a `nextCelebration` en `src/lib/search.ts`, al llamar `localeCompare` sobre un `startTime` nulo. El mapeo de `src/lib/repository.ts` toma ese valor de `start_time`; aún debe investigarse el origen y cómo tratar los registros incompletos sin perder información ni inventar horarios. No se realizaron correcciones de datos, esquema ni lógica de dominio en esta tarea.

Antes de cerrar la migración, reproducir con un entorno y datos de prueba apropiados, acordar el tratamiento de horarios incompletos, agregar cobertura de regresión y validar búsqueda, filtros, detalle y retorno. La [matriz móvil](../../../plans/2026-12-01-matriz-validacion-movil.md) mantiene la validación de Horarios bloqueada hasta disponer de una instancia funcional.
