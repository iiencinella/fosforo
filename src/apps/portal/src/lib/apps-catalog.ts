import {
  CATEGORY_ORDER,
  getCategoryDescription,
  getCategoryLabel,
  getCategoryRank,
  isCatalogCategory,
  type CatalogCategory,
} from "./catalog-categories";

export * from "./catalog-categories";

export function sortAppsCatalogEntries<
  T extends { data: { category: string; name: string } },
>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => {
    const rankDiff =
      getCategoryRank(a.data.category) - getCategoryRank(b.data.category);
    if (rankDiff !== 0) {
      return rankDiff;
    }

    return a.data.name.localeCompare(b.data.name, "es");
  });
}

export type CatalogGroup<T> = {
  key: CatalogCategory;
  label: string;
  description: string;
  apps: T[];
};

export function groupCatalogEntries<T extends { categoryKey: string }>(
  entries: readonly T[],
): CatalogGroup<T>[] {
  const groups = new Map<CatalogCategory, T[]>(
    CATEGORY_ORDER.map((category) => [category, []] as const),
  );

  for (const entry of entries) {
    if (!isCatalogCategory(entry.categoryKey)) {
      throw new Error(
        `Categoría de catálogo desconocida: "${entry.categoryKey}". Debe declararse en CATEGORY_ORDER.`,
      );
    }

    groups.get(entry.categoryKey)?.push(entry);
  }

  return CATEGORY_ORDER.flatMap((category) => {
    const apps = groups.get(category) ?? [];
    if (apps.length === 0) {
      return [];
    }

    return [
      {
        key: category,
        label: getCategoryLabel(category),
        description: getCategoryDescription(category),
        apps,
      },
    ];
  });
}
