# logueo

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

- 6552eaa: Nueva app de identidad del ecosistema (Fase 1): login, registro y cuenta unica delegando en @repo/auth y Supabase Auth. Endpoints /api/auth/{login,logout,register,session,me,consents} con cookies de sesion del ecosistema, logout con alcance local o global (revocacion de todas las sesiones), consentimientos por categoria con RLS por dueno (migracion de tabla consents incluida), auditoria de login/logout en audit_log, middleware con secure headers y RUM integrado via @repo/analytics con banner de consentimiento (PUBLIC_RUM_API_URL agregada a globalEnv de turbo). Formularios SSR con redirects 303; APIs JSON para session/me/consents.

### Patch Changes

- Updated dependencies [7476b07]
- Updated dependencies [1a836d6]
- Updated dependencies [28da401]
- Updated dependencies [4049ef3]
  - @repo/analytics@0.1.0
  - @repo/ui@0.2.0
  - @repo/auth@0.1.0
