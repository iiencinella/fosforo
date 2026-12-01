import { describe, expect, it } from "vitest";
import { getMobileNavigation } from "./mobile-navigation";

describe("navegación inferior de Cancionero", () => {
  it("muestra destinos públicos sin contribución a visitantes", () => {
    expect(getMobileNavigation("invitado", "/buscar").map((item) => item.href)).toEqual(["/", "/buscar", "/liturgia"]);
  });
  it("habilita contribución para roles permitidos", () => {
    expect(getMobileNavigation("coordinador", "/contribuir").find((item) => item.href === "/contribuir")?.active).toBe(true);
    expect(getMobileNavigation("musico", "/").some((item) => item.href === "/contribuir")).toBe(false);
  });
  it("marca buscar en una canción y no aparece en auth o moderación", () => {
    expect(getMobileNavigation("admin", "/canciones/123").find((item) => item.href === "/buscar")?.active).toBe(true);
    expect(getMobileNavigation("admin", "/moderacion")).toEqual([]);
    expect(getMobileNavigation("invitado", "/auth/login")).toEqual([]);
  });
});
