import { describe, expect, it } from "vitest";
import { GET as robotsGET } from "@/pages/robots.txt";
import {
  absoluteUrl,
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  buildJsonLdGraph,
  buildSitemapXml,
  getCanonicalUrl,
  serializeJsonLd,
} from "@/lib/seo";

const site = new URL("https://www.fosforo.com.ar/");

describe("URLs canónicas y absolutas", () => {
  it("usa el origen configurado y no el host del request", () => {
    expect(getCanonicalUrl(site, "/contacto")).toBe(
      "https://www.fosforo.com.ar/contacto",
    );
    expect(absoluteUrl(site, "/og-default.png")).toBe(
      "https://www.fosforo.com.ar/og-default.png",
    );
  });

  it("descarta query y hash de rutas renderizadas en servidor", () => {
    expect(getCanonicalUrl(site, "/contacto?ok=1#error")).toBe(
      "https://www.fosforo.com.ar/contacto",
    );
    expect(getCanonicalUrl(site, "/feedback?error=validacion")).toBe(
      "https://www.fosforo.com.ar/feedback",
    );
  });

  it("normaliza la barra final salvo en la raíz", () => {
    expect(getCanonicalUrl(site, "/apps/")).toBe(
      "https://www.fosforo.com.ar/apps",
    );
    expect(getCanonicalUrl(site, "/")).toBe("https://www.fosforo.com.ar/");
  });

  it("mantiene un respaldo si site no está configurado", () => {
    expect(getCanonicalUrl(undefined, "/equipo")).toBe(
      "https://www.fosforo.com.ar/equipo",
    );
  });
});

describe("datos estructurados", () => {
  it("escapa < para no cerrar la etiqueta script", () => {
    const output = serializeJsonLd({ headline: "Novedad </script><b>x</b>" });

    expect(output).not.toContain("<");
    expect(JSON.parse(output)).toEqual({
      headline: "Novedad </script><b>x</b>",
    });
  });

  it("arma el grafo con Organization y WebSite bajo el dominio www", () => {
    const graph = buildJsonLdGraph(site);

    expect(graph["@context"]).toBe("https://schema.org");
    expect(graph["@graph"]).toEqual([
      expect.objectContaining({
        "@type": "Organization",
        url: "https://www.fosforo.com.ar/",
      }),
      expect.objectContaining({
        "@type": "WebSite",
        url: "https://www.fosforo.com.ar/",
        inLanguage: "es",
      }),
    ]);
  });

  it("lista los breadcrumbs con posición y sin item en la página actual", () => {
    const breadcrumb = buildBreadcrumbJsonLd(site, [
      { name: "Inicio", path: "/" },
      { name: "Aplicaciones", path: "/apps" },
      { name: "Chatbot" },
    ]);

    expect(breadcrumb.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Inicio",
        item: "https://www.fosforo.com.ar/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Aplicaciones",
        item: "https://www.fosforo.com.ar/apps",
      },
      { "@type": "ListItem", position: 3, name: "Chatbot" },
    ]);
  });

  it("publica fechas, autor e imagen absoluta en los artículos", () => {
    const article = buildArticleJsonLd(site, {
      headline: "Lanzamiento",
      description: "Resumen",
      path: "/novedades/lanzamiento",
      publishedTime: new Date("2026-12-01T12:00:00.000Z"),
      modifiedTime: new Date("2026-12-02T12:00:00.000Z"),
      author: "Equipo Fósforo",
      image: "/og-default.png",
    });

    expect(article).toMatchObject({
      "@type": "Article",
      datePublished: "2026-12-01T12:00:00.000Z",
      dateModified: "2026-12-02T12:00:00.000Z",
      author: { "@type": "Person", name: "Equipo Fósforo" },
      image: ["https://www.fosforo.com.ar/og-default.png"],
      mainEntityOfPage: "https://www.fosforo.com.ar/novedades/lanzamiento",
    });
  });

  it("enumera los ítems de una colección con su URL", () => {
    const collection = buildCollectionPageJsonLd(site, {
      name: "Aplicaciones",
      description: "Catálogo",
      path: "/apps",
      items: [{ name: "Chatbot", path: "/apps/chatbot" }],
    });

    expect(collection.mainEntity).toEqual({
      "@type": "ItemList",
      numberOfItems: 1,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Chatbot",
          url: "https://www.fosforo.com.ar/apps/chatbot",
        },
      ],
    });
  });
});

describe("robots.txt y sitemap", () => {
  it("permite el rastreo, bloquea /api/ y declara el sitemap", async () => {
    const response = await robotsGET({ site } as never);
    const body = await response.text();

    expect(response.headers.get("Content-Type")).toBe(
      "text/plain; charset=utf-8",
    );
    expect(body).toBe(
      [
        "User-agent: *",
        "Allow: /",
        "Disallow: /api/",
        "",
        "Sitemap: https://www.fosforo.com.ar/sitemap.xml",
        "",
      ].join("\n"),
    );
  });

  it("genera un urlset con URLs absolutas, lastmod opcional y XML escapado", () => {
    const xml = buildSitemapXml(site, [
      { path: "/" },
      {
        path: "/novedades/avance",
        lastmod: new Date("2026-12-10T00:00:00.000Z"),
      },
    ]);

    expect(xml).toContain("<loc>https://www.fosforo.com.ar/</loc>");
    expect(xml).toContain(
      "<loc>https://www.fosforo.com.ar/novedades/avance</loc>\n    <lastmod>2026-12-10T00:00:00.000Z</lastmod>",
    );
    expect(xml).not.toContain(
      "https://www.fosforo.com.ar/</loc>\n    <lastmod>",
    );
    expect(buildSitemapXml(site, [{ path: "/a&b" }])).toContain(
      "<loc>https://www.fosforo.com.ar/a&amp;b</loc>",
    );
    expect(xml.endsWith("</urlset>\n")).toBe(true);
  });
});
