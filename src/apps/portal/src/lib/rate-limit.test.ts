import { describe, expect, it, vi } from "vitest";
import {
  PORTAL_RATE_LIMIT_GROUP,
  PORTAL_RATE_LIMIT_MAX,
  PORTAL_RATE_LIMIT_UNKNOWN_MAX,
  buildRateLimitKey,
  checkRateLimit,
  createMemoryRateLimitStore,
  getClientIp,
} from "@/lib/rate-limit";

function requestWithHeaders(headers: Record<string, string> = {}): Request {
  return new Request("https://portal.test/api/feedback", { headers });
}

describe("extracción de IP del cliente", () => {
  it("toma la primera IP válida de x-forwarded-for", () => {
    expect(
      getClientIp(
        requestWithHeaders({
          "x-forwarded-for": "203.0.113.99, 10.0.0.1",
        }),
      ),
    ).toBe("203.0.113.99");
  });

  it("usa x-real-ip si x-forwarded-for falta o no es válido", () => {
    expect(
      getClientIp(requestWithHeaders({ "x-real-ip": "198.51.100.7" })),
    ).toBe("198.51.100.7");
    expect(
      getClientIp(
        requestWithHeaders({
          "x-forwarded-for": "invalida",
          "x-real-ip": "198.51.100.8",
        }),
      ),
    ).toBe("198.51.100.8");
  });

  it("normaliza IPv4 mapeada en IPv6 y rechaza valores con puerto o basura", () => {
    expect(
      getClientIp(
        requestWithHeaders({ "x-forwarded-for": "::ffff:203.0.113.10" }),
      ),
    ).toBe("203.0.113.10");
    expect(
      getClientIp(requestWithHeaders({ "x-forwarded-for": "2001:DB8::1" })),
    ).toBe("2001:db8::1");
    expect(
      getClientIp(requestWithHeaders({ "x-forwarded-for": "203.0.113.5:443" })),
    ).toBeNull();
    expect(getClientIp(requestWithHeaders())).toBeNull();
  });
});

describe("clave de rate limit", () => {
  it("genera una clave determinística por secreto y no incluye la IP cruda", () => {
    const first = buildRateLimitKey("203.0.113.10", "secret-a");
    const second = buildRateLimitKey("203.0.113.10", "secret-a");
    const otherSecret = buildRateLimitKey("203.0.113.10", "secret-b");

    expect(first).toBe(second);
    expect(first).not.toBe(otherSecret);
    expect(first.startsWith(`${PORTAL_RATE_LIMIT_GROUP}:`)).toBe(true);
    expect(first).not.toContain("203.0.113.10");
  });
});

describe("store en memoria acotado", () => {
  it("permite hasta 5 requests por ventana, bloquea el sexto y reinicia", () => {
    let now = 0;
    const store = createMemoryRateLimitStore(() => now);
    const input = { key: "portal:test", limit: 5, windowSeconds: 60 };

    const results = Array.from({ length: 6 }, () => store.check(input));

    expect(results).toEqual([
      { allowed: true, retryAfterSeconds: 0 },
      { allowed: true, retryAfterSeconds: 0 },
      { allowed: true, retryAfterSeconds: 0 },
      { allowed: true, retryAfterSeconds: 0 },
      { allowed: true, retryAfterSeconds: 0 },
      { allowed: false, retryAfterSeconds: 60 },
    ]);

    now = 30_000;
    expect(store.check(input)).toEqual({
      allowed: false,
      retryAfterSeconds: 30,
    });

    now = 60_001;
    expect(store.check(input)).toEqual({ allowed: true, retryAfterSeconds: 0 });
  });

  it("mantiene contadores independientes por clave", () => {
    const store = createMemoryRateLimitStore(() => 0);
    const base = { limit: 1, windowSeconds: 60 };

    expect(store.check({ ...base, key: "a" }).allowed).toBe(true);
    expect(store.check({ ...base, key: "a" }).allowed).toBe(false);
    expect(store.check({ ...base, key: "b" }).allowed).toBe(true);
  });
});

describe("checkRateLimit", () => {
  const secret = "test-hash-secret";

  it("usa Supabase con cupo compartido y clave hasheada", async () => {
    const storeMock = vi.fn().mockResolvedValue({
      allowed: true,
      retryAfterSeconds: 0,
    });
    const result = await checkRateLimit({
      request: requestWithHeaders({ "x-forwarded-for": "203.0.113.10" }),
      store: storeMock,
      hashSecret: secret,
      logger: { warn: vi.fn(), error: vi.fn() },
    });

    expect(storeMock).toHaveBeenCalledWith({
      key: buildRateLimitKey("203.0.113.10", secret),
      limit: PORTAL_RATE_LIMIT_MAX,
      windowSeconds: 60,
    });
    expect(result).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      degraded: false,
      unknownIp: false,
    });
  });

  it("usa bucket global restrictivo cuando la IP falta o es inválida", async () => {
    const storeMock = vi.fn().mockResolvedValue({
      allowed: true,
      retryAfterSeconds: 0,
    });
    const logger = { warn: vi.fn(), error: vi.fn() };

    const result = await checkRateLimit({
      request: requestWithHeaders(),
      store: storeMock,
      hashSecret: secret,
      logger,
    });

    expect(storeMock).toHaveBeenCalledWith({
      key: `${PORTAL_RATE_LIMIT_GROUP}:unknown`,
      limit: PORTAL_RATE_LIMIT_UNKNOWN_MAX,
      windowSeconds: 60,
    });
    expect(result).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
      degraded: false,
      unknownIp: true,
    });
    expect(logger.warn).toHaveBeenCalledWith(
      "[portal-rate-limit] missing or invalid client IP; using global bucket",
      { group: PORTAL_RATE_LIMIT_GROUP, path: "/api/feedback" },
    );
  });

  it("registra el bloqueo con la clave hasheada", async () => {
    const storeMock = vi.fn().mockResolvedValue({
      allowed: false,
      retryAfterSeconds: 42,
    });
    const logger = { warn: vi.fn(), error: vi.fn() };

    const result = await checkRateLimit({
      request: requestWithHeaders({ "x-forwarded-for": "203.0.113.10" }),
      store: storeMock,
      hashSecret: secret,
      logger,
    });

    expect(result).toEqual({
      allowed: false,
      retryAfterSeconds: 42,
      degraded: false,
      unknownIp: false,
    });
    expect(logger.warn).toHaveBeenCalledWith(
      "[portal-rate-limit] request blocked",
      expect.objectContaining({
        rateKey: buildRateLimitKey("203.0.113.10", secret),
        retryAfterSeconds: 42,
      }),
    );
  });

  it("usa fallback local acotado si el store falla", async () => {
    let now = 0;
    const fallback = createMemoryRateLimitStore(() => now);
    const storeMock = vi.fn().mockRejectedValue(new Error("rpc down"));
    const logger = { warn: vi.fn(), error: vi.fn() };
    const request = requestWithHeaders({ "x-forwarded-for": "203.0.113.10" });

    const results = [];
    for (let index = 0; index < 6; index += 1) {
      results.push(
        await checkRateLimit({
          request,
          store: storeMock,
          fallbackStore: fallback.check,
          hashSecret: secret,
          logger,
        }),
      );
    }

    expect(results.slice(0, 5).every((result) => result.allowed)).toBe(true);
    expect(results[5]).toEqual({
      allowed: false,
      retryAfterSeconds: 60,
      degraded: true,
      unknownIp: false,
    });
    expect(logger.error).toHaveBeenCalledWith(
      "[portal-rate-limit] store failed; using local fallback",
      expect.objectContaining({ error: "rpc down" }),
    );
    expect(logger.warn).toHaveBeenCalledWith(
      "[portal-rate-limit] request blocked",
      expect.objectContaining({ degraded: true, retryAfterSeconds: 60 }),
    );
  });
});
