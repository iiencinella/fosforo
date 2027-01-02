import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { getPortalEnv, isProduction } from "@repo/env";
import { log } from "@/lib/log";
import { getPortalSupabaseServerClient } from "@/lib/supabase-server";

export const PORTAL_RATE_LIMIT_GROUP = "portal:submissions";
export const PORTAL_RATE_LIMIT_MAX = 5;
export const PORTAL_RATE_LIMIT_WINDOW_SECONDS = 60;
export const PORTAL_RATE_LIMIT_UNKNOWN_MAX = 20;

const FALLBACK_MAX_KEYS = 1000;
const DEV_HASH_SECRET = "fosforo-portal-dev-rate-limit-secret";

export type RateLimitStoreInput = {
  key: string;
  limit: number;
  windowSeconds: number;
};

export type RateLimitStoreResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export type RateLimitStore = (
  input: RateLimitStoreInput,
) => RateLimitStoreResult | Promise<RateLimitStoreResult>;

export type PortalRateLimitResult = RateLimitStoreResult & {
  degraded: boolean;
  unknownIp: boolean;
};

type RateLimitLogger = {
  warn: (message: string, metadata?: Record<string, unknown>) => unknown;
  error: (message: string, metadata?: Record<string, unknown>) => unknown;
};

type MemoryRateLimitStore = {
  check: (input: RateLimitStoreInput) => RateLimitStoreResult;
  size: () => number;
};

function normalizeIpCandidate(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const withoutBrackets =
    trimmed.startsWith("[") && trimmed.endsWith("]")
      ? trimmed.slice(1, -1)
      : trimmed;
  const normalized = withoutBrackets.toLowerCase();

  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice("::ffff:".length);
    if (isIP(mapped) === 4) {
      return mapped;
    }
  }

  return isIP(normalized) ? normalized : null;
}

export function getClientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    for (const candidate of forwarded.split(",")) {
      const ip = normalizeIpCandidate(candidate);
      if (ip) {
        return ip;
      }
    }
  }

  return normalizeIpCandidate(request.headers.get("x-real-ip") ?? "");
}

export function buildRateLimitKey(
  ip: string,
  secret: string,
  group: string = PORTAL_RATE_LIMIT_GROUP,
): string {
  const digest = createHmac("sha256", secret).update(ip).digest("hex");
  return `${group}:${digest}`;
}

export function createMemoryRateLimitStore(
  now: () => number = Date.now,
): MemoryRateLimitStore {
  const entries = new Map<string, { count: number; resetAt: number }>();

  function prune(nowMs: number): void {
    for (const [key, entry] of entries) {
      if (entry.resetAt <= nowMs) {
        entries.delete(key);
      }
    }
  }

  const check = ({
    key,
    limit,
    windowSeconds,
  }: RateLimitStoreInput): RateLimitStoreResult => {
    const nowMs = now();

    if (entries.size >= FALLBACK_MAX_KEYS) {
      prune(nowMs);
      while (entries.size >= FALLBACK_MAX_KEYS) {
        const oldestKey = entries.keys().next().value;
        if (oldestKey === undefined) {
          break;
        }
        entries.delete(oldestKey);
      }
    }

    const current = entries.get(key);
    if (!current || current.resetAt <= nowMs) {
      entries.set(key, {
        count: 1,
        resetAt: nowMs + windowSeconds * 1000,
      });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (current.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((current.resetAt - nowMs) / 1000),
        ),
      };
    }

    current.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  };

  return {
    check,
    size: () => entries.size,
  };
}

const defaultFallbackStore = createMemoryRateLimitStore();

async function supabaseRateLimitStore({
  key,
  limit,
  windowSeconds,
}: RateLimitStoreInput): Promise<RateLimitStoreResult> {
  const { data, error } = await getPortalSupabaseServerClient().rpc(
    "check_portal_rate_limit",
    {
      p_rate_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    },
  );

  if (error) {
    throw error;
  }

  const rawRow = Array.isArray(data) ? data[0] : data;
  const row = rawRow as
    { allowed?: unknown; retry_after_seconds?: unknown } | null | undefined;

  if (!row || typeof row.allowed !== "boolean") {
    throw new Error("Invalid rate limit response");
  }

  const retryAfterRaw = Number(row.retry_after_seconds ?? 0);
  const retryAfterSeconds = Number.isFinite(retryAfterRaw)
    ? Math.max(0, Math.ceil(retryAfterRaw))
    : 0;

  return {
    allowed: row.allowed,
    retryAfterSeconds: row.allowed ? 0 : Math.max(1, retryAfterSeconds),
  };
}

function resolveHashSecret(configuredSecret?: string): string | null {
  if (configuredSecret) {
    return configuredSecret;
  }

  const envSecret = getPortalEnv().rateLimitHashSecret;
  if (envSecret) {
    return envSecret;
  }

  return isProduction() ? null : DEV_HASH_SECRET;
}

function getPathname(request: Request): string {
  try {
    return new URL(request.url).pathname;
  } catch {
    return "unknown";
  }
}

export async function checkRateLimit({
  request,
  group = PORTAL_RATE_LIMIT_GROUP,
  store = supabaseRateLimitStore,
  fallbackStore = defaultFallbackStore.check,
  hashSecret,
  logger = log,
}: {
  request: Request;
  group?: string;
  store?: RateLimitStore;
  fallbackStore?: RateLimitStore;
  hashSecret?: string;
  logger?: RateLimitLogger;
}): Promise<PortalRateLimitResult> {
  const ip = getClientIp(request);
  const unknownIp = !ip;
  const limit = unknownIp
    ? PORTAL_RATE_LIMIT_UNKNOWN_MAX
    : PORTAL_RATE_LIMIT_MAX;
  const path = getPathname(request);

  let key: string;

  if (!ip) {
    key = `${group}:unknown`;
    void logger.warn(
      "[portal-rate-limit] missing or invalid client IP; using global bucket",
      { group, path },
    );
  } else {
    const secret = resolveHashSecret(hashSecret);
    if (!secret) {
      void logger.error(
        "[portal-rate-limit] missing PORTAL_RATE_LIMIT_HASH_SECRET; using local fallback",
        { group, path },
      );
      const localResult = await fallbackStore({
        key: `${group}:local:${ip}`,
        limit,
        windowSeconds: PORTAL_RATE_LIMIT_WINDOW_SECONDS,
      });

      if (!localResult.allowed) {
        void logger.warn("[portal-rate-limit] request blocked", {
          group,
          path,
          retryAfterSeconds: localResult.retryAfterSeconds,
          degraded: true,
        });
      }

      return { ...localResult, degraded: true, unknownIp: false };
    }

    key = buildRateLimitKey(ip, secret, group);
  }

  try {
    const result = await store({
      key,
      limit,
      windowSeconds: PORTAL_RATE_LIMIT_WINDOW_SECONDS,
    });

    if (!result.allowed) {
      void logger.warn("[portal-rate-limit] request blocked", {
        group,
        path,
        rateKey: key,
        retryAfterSeconds: result.retryAfterSeconds,
      });
    }

    return { ...result, degraded: false, unknownIp };
  } catch (error) {
    void logger.error(
      "[portal-rate-limit] store failed; using local fallback",
      {
        group,
        path,
        error: error instanceof Error ? error.message : "unknown_error",
      },
    );

    const result = await fallbackStore({
      key,
      limit,
      windowSeconds: PORTAL_RATE_LIMIT_WINDOW_SECONDS,
    });

    if (!result.allowed) {
      void logger.warn("[portal-rate-limit] request blocked", {
        group,
        path,
        retryAfterSeconds: result.retryAfterSeconds,
        degraded: true,
      });
    }

    return { ...result, degraded: true, unknownIp };
  }
}
