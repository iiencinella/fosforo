import { describe, expect, it } from "vitest";
import { getLogsReturnPath } from "./list-return";

describe("retorno al listado de logs", () => {
  it("conserva filtros y página de un retorno local", () => {
    expect(getLogsReturnPath("/logs?level=error&page=2&search=timeout"))
      .toBe("/logs?level=error&page=2&search=timeout");
  });

  it.each([null, "https://example.com/logs", "//example.com/logs", "/\\example.com/logs", "/dashboard", "/logs/otro"])(
    "rechaza el retorno no permitido %s", (value) => {
      expect(getLogsReturnPath(value)).toBe("/logs");
    },
  );
});
