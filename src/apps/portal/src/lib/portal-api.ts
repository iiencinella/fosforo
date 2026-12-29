import type { z } from "zod";

export const PORTAL_ERROR_CODES = {
  validation: "PORTAL_VALIDATION_ERROR",
  invalidRequest: "PORTAL_INVALID_REQUEST",
  rateLimited: "PORTAL_RATE_LIMITED",
  persistence: "PORTAL_PERSISTENCE_ERROR",
  unexpected: "PORTAL_UNEXPECTED_ERROR",
} as const;

export type PortalErrorCode =
  (typeof PORTAL_ERROR_CODES)[keyof typeof PORTAL_ERROR_CODES];

export type PortalFieldErrors = Record<string, string>;

export const PORTAL_ERROR_MESSAGES: Record<PortalErrorCode, string> = {
  PORTAL_VALIDATION_ERROR: "Revisá los campos marcados para continuar.",
  PORTAL_INVALID_REQUEST:
    "No pudimos leer el formulario. Recargá la página y probá de nuevo.",
  PORTAL_RATE_LIMITED:
    "Recibimos varios envíos seguidos. Esperá un minuto y volvé a intentar.",
  PORTAL_PERSISTENCE_ERROR:
    "No pudimos guardar tu mensaje. Probá de nuevo en unos minutos.",
  PORTAL_UNEXPECTED_ERROR:
    "Algo no salió como esperábamos. Probá de nuevo en unos minutos.",
};

const ERROR_STATUS: Record<PortalErrorCode, number> = {
  PORTAL_VALIDATION_ERROR: 400,
  PORTAL_INVALID_REQUEST: 400,
  PORTAL_RATE_LIMITED: 429,
  PORTAL_PERSISTENCE_ERROR: 503,
  PORTAL_UNEXPECTED_ERROR: 500,
};

const FORM_ERROR_PARAM: Record<PortalErrorCode, string> = {
  PORTAL_VALIDATION_ERROR: "validacion",
  PORTAL_INVALID_REQUEST: "inesperado",
  PORTAL_RATE_LIMITED: "limite",
  PORTAL_PERSISTENCE_ERROR: "persistencia",
  PORTAL_UNEXPECTED_ERROR: "inesperado",
};

export function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

export function jsonError(
  code: PortalErrorCode,
  options: {
    fieldErrors?: PortalFieldErrors;
    headers?: Record<string, string>;
  } = {},
): Response {
  const fieldErrors = options.fieldErrors;
  const body: Record<string, unknown> = {
    success: false,
    code,
    message: PORTAL_ERROR_MESSAGES[code],
  };

  if (fieldErrors && Object.keys(fieldErrors).length > 0) {
    body.fieldErrors = fieldErrors;
  }

  return jsonResponse(body, ERROR_STATUS[code], options.headers);
}

export function rateLimitJsonError(retryAfterSeconds = 60): Response {
  return jsonResponse(
    {
      success: false,
      code: PORTAL_ERROR_CODES.rateLimited,
      message: PORTAL_ERROR_MESSAGES.PORTAL_RATE_LIMITED,
      retryAfterSeconds,
    },
    429,
    { "Retry-After": String(retryAfterSeconds) },
  );
}

export function isJsonRequest(request: Request): boolean {
  return (request.headers.get("content-type") || "").includes(
    "application/json",
  );
}

export function formSuccessRedirect(path: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: `${path}?ok=1` },
  });
}

export function formErrorRedirect(
  path: string,
  code: PortalErrorCode,
): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: `${path}?error=${FORM_ERROR_PARAM[code]}` },
  });
}

export function errorResponse(
  request: Request,
  formPath: string,
  code: PortalErrorCode,
  fieldErrors?: PortalFieldErrors,
): Response {
  if (isJsonRequest(request)) {
    return jsonError(code, { fieldErrors });
  }

  return formErrorRedirect(formPath, code);
}

export function getFieldErrors(error: z.ZodError): PortalFieldErrors {
  const fieldErrors: PortalFieldErrors = {};

  for (const issue of error.issues) {
    const field = typeof issue.path[0] === "string" ? issue.path[0] : "";
    if (!field || fieldErrors[field]) {
      continue;
    }

    fieldErrors[field] = issue.message;
  }

  return fieldErrors;
}
