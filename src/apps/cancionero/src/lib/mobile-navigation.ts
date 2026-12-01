import { canAccessPage, type CancioneroAppRole } from "./auth";

export function getMobileNavigation(role: CancioneroAppRole, path: string) {
  if (!["/", "/buscar", "/liturgia", "/contribuir"].includes(path) && !path.startsWith("/canciones/")) return [];

  const links = [
    { href: "/", label: "Inicio", icon: "home" as const },
    { href: "/buscar", label: "Buscar", icon: "search" as const },
    { href: "/liturgia", label: "Liturgia", icon: "calendar" as const },
    { href: "/contribuir", label: "Contribuir", icon: "plus" as const },
  ];
  return links.filter((link) => canAccessPage(role, link.href)).map((link) => ({
    ...link,
    active: path === link.href || (link.href === "/buscar" && path.startsWith("/canciones/")),
  }));
}
