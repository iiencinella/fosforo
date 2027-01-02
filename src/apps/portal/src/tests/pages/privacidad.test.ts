import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const source = readFileSync(
  fileURLToPath(new URL("../../pages/privacidad.astro", import.meta.url)),
  "utf8",
);

describe("página de privacidad", () => {
  it("incluye canal de contacto, plazo de conservación y tratamiento técnico de IP", () => {
    expect(source).toContain("contacto@fosforo.com.ar");
    expect(source).toContain("12 meses");
    expect(source).toContain("dirección IP");
  });

  it("no expone el correo personal del responsable", () => {
    expect(source).not.toContain("iiencinella@outlook.es");
  });
});
