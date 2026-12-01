---
tags:
  - proyecto/fosforo
  - horarios
  - tests
  - aplicación
type: app-tests
area: aplicaciónes
status: vigente
created: 2026-05-26
updated: 2026-12-01
related:
  - "[[00-README|0106 Horarios]]"
  - "[[04-Flujos y Secuencias|Flujos Horarios]]"
---

# Tests Unitarios - 0106_horarios

## 1. Ficha

- ID base: `TC-0106-HORARIOS-*`
- Owner QA: Iván Ezequiel Iencinella
- Fecha: 2026-05-26

## 2. Estrategia

- Ejecutar `pnpm --filter horarios test:unit`; quedan pendientes las pruebas de búsqueda móvil, retorno con filtros y validación en dispositivos.
- Resultado del 2026-12-01: 25 pruebas aprobadas en dos archivos con Node 26; no se ejecutaron pruebas con datos reales ni de navegador. La ejecución advierte que Node 26 no coincide con los engines declarados.
- Framework: Vitest (unidad) + pruebas de integracion de API con entorno controlado.
- Alcance unitario: validacion de query params, logica de filtros, orden por cercania, mapeo de DTOs y componentes puros.
- Alcance de integracion: endpoints de busqueda y detalle contra repositorio de datos (mock o Supabase local).
- Exclusiones justificadas: pruebas E2E cross-browser y performance testing profundo quedan para siguiente iteracion.

## 3. Matriz de pruebas

| ID                   | Requisito trazado     | Tipo                                                          | Estado                                           |
| -------------------- | --------------------- | ------------------------------------------------------------- | ------------------------------------------------ |
| TC-0106-HORARIOS-001 | FR-0106-HORARIOS-001  | Unitario - normaliza query de busqueda por templo/ciudad      | Implementado                                     |
| TC-0106-HORARIOS-002 | FR-0106-HORARIOS-002  | Integracion - `GET /api/celebraciones` retorna lista paginada | Implementado                                     |
| TC-0106-HORARIOS-003 | FR-0106-HORARIOS-003  | Unitario - filtro por tipo aplica correctamente               | Implementado                                     |
| TC-0106-HORARIOS-004 | FR-0106-HORARIOS-004  | Unitario - filtro por franja y fecha valida casos limite      | Implementado                                     |
| TC-0106-HORARIOS-005 | FR-0106-HORARIOS-005  | Integracion - `GET /api/templos/{id}` retorna ficha completa  | Implementado                                     |
| TC-0106-HORARIOS-006 | FR-0106-HORARIOS-007  | Unitario - mapeo de estado de actualizacion por templo        | Implementado                                     |
| TC-0106-HORARIOS-007 | FR-0106-HORARIOS-008  | Unitario - orden por cercania con geolocalizacion habilitada  | Implementado                                     |
| TC-0106-HORARIOS-008 | FR-0106-HORARIOS-009  | Unitario - estados UI loading/empty/error/success             | Implementado (contratos API empty/success/error) |
| TC-0106-HORARIOS-009 | RB-0106-HORARIOS-006  | Unitario - composicion de filtros en modo AND                 | Implementado                                     |
| TC-0106-HORARIOS-010 | NFR-0106-HORARIOS-003 | Unitario - rechazo de parametros invalidos en API             | Implementado                                     |

Implementacion: `src/lib/search.test.ts` y `src/pages/api/routes.test.ts` (25 tests). La matriz detecto y corrigio un defecto real: la validacion de latitud aceptaba valores fuera de [-90, 90] porque usaba el rango de longitud (`searchQuerySchema`).

## 4. Cobertura objetivo

- Cobertura global: >= 80%
- Modulos criticos: >= 90% (filtros, validaciones API y orden por cercania)

## 5. Criterios de aprobación

- [ ] Tests unitarios criticos en verde
- [ ] Cobertura minima alcanzada
- [ ] Trazabilidad FR -> TC actualizada
- [ ] No hay regresiones en suites compartidas del monorepo
