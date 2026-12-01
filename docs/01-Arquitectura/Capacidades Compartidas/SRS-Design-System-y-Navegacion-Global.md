---
tags:
  - proyecto/fosforo
  - srs
  - design-system
  - navegación
type: srs-componente
area: plataforma
status: draft
created: 2026-03-07
updated: 2026-03-07
related:
  - "[[README|Indice componentes compartidos]]"
---

# SRS - Design System y Navegación Global

## 1. Proposito

Definir la capa común de UI, componentes base, patrones de accesibilidad y shell de navegación del ecosistema para mantener consistencia visual y de experiencia.

## 2. Alcance

Incluye tokens, componentes UI base, layout shell, navegación global, estados vacios, feedback, patron de autenticación y lineamientos de accesibilidad. Excluye personalización visual por comúnidad en MVP.

## 3. Requisitos funcionales

- FR-DSN-001: Debe existir una libreria de componentes base reutilizable por las aplicaciónes web y adaptable a mobile o desktop cuando aplique.
- FR-DSN-002: El shell debe soportar acceso a catalogo, perfil, notificaciónes y secciones recientes.
- FR-DSN-003: Los patrones de formulario, feedback y error deben ser consistentes.
- FR-DSN-004: Deben definirse reglas para deep linking y retorno entre apps del ecosistema.
- FR-DSN-005: La navegación móvil debe adaptar app bar y drawer al contexto; una barra inferior es opcional y utiliza exclusivamente destinos existentes.
- FR-DSN-006: La pantalla completa del navegador, cuando exista soporte, solo se solicita mediante acción voluntaria y no sustituye la experiencia CSS.

## 4. Requisitos no funcionales

- NFR-DSN-001: Los componentes base deben cumplir accesibilidad en los flujos principales.
- NFR-DSN-002: Los cambios mayores del design system deben versionarse.
- NFR-DSN-003: La carga del shell y navegación global no debe comprometer el rendimiento base del portal ni de las apps integradas.
- NFR-DSN-004: Las superficies móviles deben contemplar viewport dinámico, áreas seguras, foco visible, teclado y movimiento reducido sin impedir zoom ni scroll natural.

## 5. Criterios de aceptación

- CA-DSN-001: Dos aplicaciónes distintas reutilizan componentes base con consistencia visual.
- CA-DSN-002: Un usuario navega entre portal y apps sin perder contexto esencial.
- CA-DSN-003: Los patrones de error y feedback son reconocibles y verificables.
