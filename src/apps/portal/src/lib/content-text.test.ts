import { describe, expect, it } from "vitest";
import { summarizeBody } from "@/lib/content-text";

describe("resumen de texto plano para novedades", () => {
  it("quita la sintaxis Markdown y normaliza espacios", () => {
    expect(summarizeBody("## Título\n\n- **uno**\n- `dos`\n> tres")).toBe(
      "Título uno dos tres",
    );
  });

  it("conserva textos cortos sin agregar puntos suspensivos", () => {
    expect(summarizeBody("Texto corto.")).toBe("Texto corto.");
  });

  it("corta en 160 caracteres y agrega puntos suspensivos", () => {
    const summary = summarizeBody(`palabra ${"x".repeat(300)}`);

    expect(summary).toHaveLength(160);
    expect(summary.endsWith("...")).toBe(true);
  });
});
