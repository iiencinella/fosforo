---
"@repo/ui": minor
"portal": minor
---

Agrega SEO técnico al portal: URLs canónicas absolutas sin query ni barra final, `robots.txt` y `sitemap.xml` generados en build, datos estructurados JSON-LD (Organization, WebSite, BreadcrumbList, Article, CollectionPage y WebPage), `og:locale` con dimensiones de imagen y `noindex` automático en previews. Actualiza el objetivo de accesibilidad a WCAG 2.2 AA con skip link al contenido principal, filtrado del catálogo anunciado por `aria-live`, breadcrumbs con `aria-current`, `/equipo` en el footer y enlaces únicos en el 404. En `@repo/ui`, `TeamMemberAvatar` trata como decorativas las imágenes sin `imageAlt` y `portal.css` agrega los estilos del skip link con la excepción documentada del video del hero.
