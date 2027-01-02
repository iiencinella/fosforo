/**
 * Helpers de SEO técnico del portal: URLs canónicas absolutas, datos
 * estructurados (JSON-LD), `robots.txt` y sitemap.
 *
 * Son funciones puras que reciben `site` (`Astro.site`) para poder probarse
 * sin Astro. El origen configurado en `astro.config.mjs` es la única fuente
 * de verdad: nunca se usa el host del request (previews, localhost).
 */

export const SITE_NAME = "Fósforo";
export const SITE_DESCRIPTION = "Portal del ecosistema Fósforo";
export const SITE_LOCALE = "es_AR";
export const SITE_LANGUAGE = "es";

/** Respaldo si `site` no estuviera configurado en `astro.config.mjs`. */
const FALLBACK_SITE_ORIGIN = "https://www.fosforo.com.ar";

export const DEFAULT_OG_IMAGE = "/og-default.png";
export const DEFAULT_OG_IMAGE_ALT = SITE_NAME;
export const DEFAULT_OG_IMAGE_WIDTH = 1536;
export const DEFAULT_OG_IMAGE_HEIGHT = 1024;

export type JsonLd = Record<string, unknown>;

export type SeoHeadProps = {
  title: string;
  description?: string;
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  canonicalUrl?: string;
  type?: "website" | "article";
  noindex?: boolean;
  publishedTime?: Date;
  modifiedTime?: Date;
  author?: string;
  /** Nodo o nodos JSON-LD propios de la página (se suman a Organization y WebSite). */
  jsonLd?: JsonLd | JsonLd[];
};

export function getSiteOrigin(site: URL | undefined): string {
  return site?.origin ?? FALLBACK_SITE_ORIGIN;
}

/** URL absoluta de un path del sitio, siempre contra el origen configurado. */
export function absoluteUrl(site: URL | undefined, path: string): string {
  return new URL(path, `${getSiteOrigin(site)}/`).href;
}

/**
 * URL canónica: origen configurado + ruta, sin query ni hash y sin barra
 * final (salvo la raíz). Así `/contacto?ok=1` y `/apps/` canonicalizan a la
 * misma URL que los enlaces internos y el sitemap.
 */
export function getCanonicalUrl(
  site: URL | undefined,
  pathname: string,
): string {
  const url = new URL(pathname, `${getSiteOrigin(site)}/`);
  const canonicalPath =
    url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;

  return `${url.origin}${canonicalPath}`;
}

/**
 * Serializa JSON-LD escapando `<` para que un título que contenga
 * `</script>` no cierre la etiqueta antes de tiempo.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function siteId(site: URL | undefined, name: string): string {
  return `${getSiteOrigin(site)}/#${name}`;
}

export function buildOrganizationJsonLd(site: URL | undefined): JsonLd {
  return {
    "@type": "Organization",
    "@id": siteId(site, "organization"),
    name: SITE_NAME,
    url: `${getSiteOrigin(site)}/`,
  };
}

export function buildWebSiteJsonLd(site: URL | undefined): JsonLd {
  return {
    "@type": "WebSite",
    "@id": siteId(site, "website"),
    url: `${getSiteOrigin(site)}/`,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: SITE_LANGUAGE,
    publisher: { "@id": siteId(site, "organization") },
  };
}

export type BreadcrumbItem = { name: string; path?: string };

/** El último ítem (página actual) se pasa sin `path`. */
export function buildBreadcrumbJsonLd(
  site: URL | undefined,
  items: BreadcrumbItem[],
): JsonLd {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.path ? { item: absoluteUrl(site, item.path) } : {}),
    })),
  };
}

export type ArticleSeoData = {
  headline: string;
  description: string;
  path: string;
  publishedTime: Date;
  modifiedTime?: Date;
  author?: string;
  image?: string;
};

export function buildArticleJsonLd(
  site: URL | undefined,
  data: ArticleSeoData,
): JsonLd {
  return {
    "@type": "Article",
    headline: data.headline,
    description: data.description,
    mainEntityOfPage: absoluteUrl(site, data.path),
    datePublished: data.publishedTime.toISOString(),
    ...(data.modifiedTime
      ? { dateModified: data.modifiedTime.toISOString() }
      : {}),
    ...(data.author
      ? { author: { "@type": "Person", name: data.author } }
      : {}),
    publisher: { "@id": siteId(site, "organization") },
    inLanguage: SITE_LANGUAGE,
    ...(data.image ? { image: [absoluteUrl(site, data.image)] } : {}),
  };
}

export function buildWebPageJsonLd(
  site: URL | undefined,
  data: { name: string; description: string; path: string },
): JsonLd {
  return {
    "@type": "WebPage",
    name: data.name,
    description: data.description,
    url: absoluteUrl(site, data.path),
    inLanguage: SITE_LANGUAGE,
    isPartOf: { "@id": siteId(site, "website") },
  };
}

export function buildCollectionPageJsonLd(
  site: URL | undefined,
  data: {
    name: string;
    description: string;
    path: string;
    items: Array<{ name: string; path?: string }>;
  },
): JsonLd {
  return {
    "@type": "CollectionPage",
    name: data.name,
    description: data.description,
    url: absoluteUrl(site, data.path),
    inLanguage: SITE_LANGUAGE,
    isPartOf: { "@id": siteId(site, "website") },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: data.items.length,
      itemListElement: data.items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        ...(item.path ? { url: absoluteUrl(site, item.path) } : {}),
      })),
    },
  };
}

/** Grafo único con Organization y WebSite más los nodos propios de la página. */
export function buildJsonLdGraph(
  site: URL | undefined,
  nodes: JsonLd[] = [],
): JsonLd {
  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(site),
      buildWebSiteJsonLd(site),
      ...nodes,
    ],
  };
}

export type SitemapEntry = { path: string; lastmod?: Date };

export function escapeXml(value: string): string {
  const entities: Record<string, string> = {
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    '"': "&quot;",
  };

  return value.replace(/[<>&'"]/g, (char) => entities[char] ?? char);
}

export function buildSitemapXml(
  site: URL | undefined,
  entries: SitemapEntry[],
): string {
  const urls = entries.map((entry) => {
    const lastmod = entry.lastmod
      ? `\n    <lastmod>${entry.lastmod.toISOString()}</lastmod>`
      : "";

    return `  <url>\n    <loc>${escapeXml(absoluteUrl(site, entry.path))}</loc>${lastmod}\n  </url>`;
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
}

/** Rutas que los buscadores no deben rastrear. */
export const ROBOTS_DISALLOWED_PATHS = ["/api/"];

export function buildRobotsTxt(site: URL | undefined): string {
  return [
    "User-agent: *",
    "Allow: /",
    ...ROBOTS_DISALLOWED_PATHS.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${getSiteOrigin(site)}/sitemap.xml`,
    "",
  ].join("\n");
}
