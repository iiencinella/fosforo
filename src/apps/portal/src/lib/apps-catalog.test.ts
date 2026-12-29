import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  groupCatalogEntries,
  sortAppsCatalogEntries,
} from "@/lib/apps-catalog";
import { CATEGORY_ORDER, isCatalogCategory } from "@/lib/catalog-categories";

type CatalogContentApp = {
  slug: string;
  name: string;
  category: string;
  visible: boolean;
};

function loadCatalogContent(): CatalogContentApp[] {
  const catalogDir = join(
    dirname(fileURLToPath(import.meta.url)),
    "../content/apps-catalog",
  );

  return readdirSync(catalogDir)
    .filter((file) => file.endsWith(".md"))
    .map((file) => {
      const source = readFileSync(join(catalogDir, file), "utf8");
      const frontmatter =
        source.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
      const readField = (field: string) =>
        frontmatter
          .match(new RegExp(`^${field}:\\s*(.+)$`, "m"))?.[1]
          ?.trim()
          .replace(/^"|"$/g, "") ?? "";

      return {
        slug: readField("slug"),
        name: readField("name"),
        category: readField("category"),
        visible: readField("visible") !== "false",
      };
    });
}

describe("catálogo de aplicaciones del portal", () => {
  it("agrupa en el orden canónico y omite categorías vacías", () => {
    const grouped = groupCatalogEntries([
      { categoryKey: "herramienta", slug: "chatbot" },
      { categoryKey: "contenido", slug: "biblia" },
      { categoryKey: "herramienta", slug: "buscador" },
    ]);

    expect(grouped.map((group) => group.key)).toEqual([
      "contenido",
      "herramienta",
    ]);
    expect(grouped[1]?.apps.map((app) => app.slug)).toEqual([
      "chatbot",
      "buscador",
    ]);
  });

  it("rechaza categorías desconocidas en lugar de ocultarlas", () => {
    expect(() =>
      groupCatalogEntries([{ categoryKey: "tecnologia", slug: "chatbot" }]),
    ).toThrow('Categoría de catálogo desconocida: "tecnologia"');
  });

  it("ordena por categoría canónica y luego por nombre", () => {
    const sorted = sortAppsCatalogEntries([
      { data: { category: "herramienta", name: "Zeta" } },
      { data: { category: "herramienta", name: "Alfa" } },
      { data: { category: "contenido", name: "Biblia" } },
    ]);

    expect(sorted.map((entry) => entry.data.name)).toEqual([
      "Biblia",
      "Alfa",
      "Zeta",
    ]);
  });

  it("todas las apps del contenido usan una categoría canónica", () => {
    const catalog = loadCatalogContent();

    expect(catalog.length).toBeGreaterThan(0);
    for (const app of catalog) {
      expect(
        isCatalogCategory(app.category),
        `${app.slug} declara la categoría "${app.category}"`,
      ).toBe(true);
    }
  });

  it("incluye cada app visible exactamente una vez y ubica Chatbot en herramienta", () => {
    const visibleApps = loadCatalogContent().filter((app) => app.visible);
    const grouped = groupCatalogEntries(
      visibleApps.map((app) => ({
        ...app,
        categoryKey: app.category,
      })),
    );
    const groupedSlugs = grouped.flatMap((group) =>
      group.apps.map((app) => app.slug),
    );

    expect(groupedSlugs.slice().sort()).toEqual(
      visibleApps.map((app) => app.slug).sort(),
    );
    expect(new Set(groupedSlugs).size).toBe(groupedSlugs.length);

    const toolsGroup = grouped.find((group) => group.key === "herramienta");
    expect(toolsGroup?.apps.map((app) => app.slug)).toContain("chatbot");
    expect(grouped.every((group) => CATEGORY_ORDER.includes(group.key))).toBe(
      true,
    );
  });
});
