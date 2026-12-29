export const CATEGORY_ORDER = [
  "contenido",
  "formación",
  "comúnidad",
  "servicio",
  "herramienta",
] as const;

export type CatalogCategory = (typeof CATEGORY_ORDER)[number];

export const CATEGORY_LABELS: Record<CatalogCategory, string> = {
  contenido: "Contenido",
  formación: "Formación",
  comúnidad: "Comunidad",
  servicio: "Servicio",
  herramienta: "Herramienta",
};

export const CATEGORY_DESCRIPTIONS: Record<CatalogCategory, string> = {
  contenido:
    "Recursos para leer, rezar y descubrir contenidos que acompanan la vida diaria de la fe.",
  formación:
    "Propuestas para aprender, profundizar y crecer con mas claridad en el camino espiritual.",
  comúnidad:
    "Experiencias pensadas para conectar personas, grupos y espacios de participación compartida.",
  servicio:
    "Herramientas orientadas a resolver necesidades concretas con cercania, cuidado y acompanamiento.",
  herramienta:
    "Puertas de acceso y apoyos practicos para recorrer mejor todo el ecosistema Fósforo.",
};

export function isCatalogCategory(value: string): value is CatalogCategory {
  return (CATEGORY_ORDER as readonly string[]).includes(value);
}

export function getCategoryRank(category: string): number {
  const rank = CATEGORY_ORDER.indexOf(category as CatalogCategory);
  return rank === -1 ? CATEGORY_ORDER.length : rank;
}

export function getCategoryLabel(category: string): string {
  return isCatalogCategory(category) ? CATEGORY_LABELS[category] : category;
}

export function getCategoryDescription(category: string): string {
  return isCatalogCategory(category)
    ? CATEGORY_DESCRIPTIONS[category]
    : "Aplicaciones relaciónadas dentro del ecosistema Fósforo.";
}
