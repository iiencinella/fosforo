import { getCollection } from "astro:content";
import type { APIRoute } from "astro";
import { buildSitemapXml, type SitemapEntry } from "@/lib/seo";

/**
 * Rutas fijas indexables. Incluye `/contacto` y `/feedback`, que se renderizan
 * en servidor y por eso no aparecen entre las páginas estáticas del build.
 * `/404` y `/api/*` se excluyen.
 */
const STATIC_PATHS = [
  "/",
  "/apps",
  "/novedades",
  "/contacto",
  "/feedback",
  "/desarrolladores",
  "/sobre-nosotros",
  "/equipo",
  "/privacidad",
];

export const GET: APIRoute = async ({ site }) => {
  const [apps, novedades] = await Promise.all([
    getCollection("appsCatalog"),
    getCollection(
      "novedades",
      ({ data }) => data.fecha_creación.getTime() <= Date.now(),
    ),
  ]);

  const entries: SitemapEntry[] = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...apps
      .filter((app) => app.data.visible !== false)
      .map((app) => ({ path: `/apps/${app.data.slug}` })),
    ...novedades.map((item) => ({
      path: `/novedades/${item.data.slug}`,
      lastmod: item.data.fecha_modificación,
    })),
  ];

  return new Response(buildSitemapXml(site, entries), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
