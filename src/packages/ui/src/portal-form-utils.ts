export type PortalFormKind = "contact" | "feedback";
export type PortalFormStatus = "idle" | "pending" | "success" | "error";
export type PortalFieldErrors = Record<string, string>;

export type PortalFormBanner = {
  status: "success" | "error";
  message: string;
};

export const PORTAL_FORM_MESSAGES = {
  sending: "Enviando tu mensaje...",
  contactSuccess:
    "¡Listo! Recibimos tu mensaje. Te vamos a responder al email que nos dejaste.",
  feedbackSuccess: "¡Gracias! Recibimos tu opinión y la vamos a revisar.",
  validation: "Revisá los campos marcados para continuar.",
  invalidRequest:
    "No pudimos leer el formulario. Recargá la página y probá de nuevo.",
  rateLimited:
    "Recibimos varios envíos seguidos. Esperá un minuto y volvé a intentar.",
  persistence: "No pudimos guardar tu mensaje. Probá de nuevo en unos minutos.",
  unexpected: "Algo no salió como esperábamos. Probá de nuevo en unos minutos.",
  network:
    "No pudimos conectarnos con el portal. Revisá tu conexión e intentá de nuevo.",
  privacy:
    "Para enviar el formulario, tenés que aceptar el aviso de privacidad.",
} as const;

const ERROR_MESSAGE_BY_CODE: Record<string, string> = {
  PORTAL_VALIDATION_ERROR: PORTAL_FORM_MESSAGES.validation,
  PORTAL_INVALID_REQUEST: PORTAL_FORM_MESSAGES.invalidRequest,
  PORTAL_RATE_LIMITED: PORTAL_FORM_MESSAGES.rateLimited,
  PORTAL_PERSISTENCE_ERROR: PORTAL_FORM_MESSAGES.persistence,
  PORTAL_UNEXPECTED_ERROR: PORTAL_FORM_MESSAGES.unexpected,
};

const ERROR_MESSAGE_BY_PARAM: Record<string, string> = {
  validacion: PORTAL_FORM_MESSAGES.validation,
  limite: PORTAL_FORM_MESSAGES.rateLimited,
  persistencia: PORTAL_FORM_MESSAGES.persistence,
  inesperado: PORTAL_FORM_MESSAGES.unexpected,
};

export function getPortalFormBanner(
  kind: PortalFormKind,
  searchParams: URLSearchParams,
): PortalFormBanner | null {
  if (searchParams.get("ok") === "1") {
    return {
      status: "success",
      message:
        kind === "contact"
          ? PORTAL_FORM_MESSAGES.contactSuccess
          : PORTAL_FORM_MESSAGES.feedbackSuccess,
    };
  }

  const error = searchParams.get("error");
  if (!error) {
    return null;
  }

  return {
    status: "error",
    message: ERROR_MESSAGE_BY_PARAM[error] ?? PORTAL_FORM_MESSAGES.unexpected,
  };
}

function normalizeFieldErrors(value: unknown): PortalFieldErrors {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  const fieldErrors: PortalFieldErrors = {};

  for (const [field, rawMessage] of Object.entries(
    value as Record<string, unknown>,
  )) {
    if (typeof rawMessage === "string" && rawMessage) {
      fieldErrors[field] = rawMessage;
      continue;
    }

    if (Array.isArray(rawMessage)) {
      const firstMessage = rawMessage.find(
        (item): item is string => typeof item === "string" && item.length > 0,
      );
      if (firstMessage) {
        fieldErrors[field] = firstMessage;
      }
    }
  }

  return fieldErrors;
}

export type PortalSubmissionResult =
  | { ok: true; message: string }
  | {
      ok: false;
      code?: string;
      message: string;
      fieldErrors: PortalFieldErrors;
    };

export async function postPortalForm({
  endpoint,
  payload,
  fallbackSuccessMessage,
}: {
  endpoint: string;
  payload: Record<string, unknown>;
  fallbackSuccessMessage: string;
}): Promise<PortalSubmissionResult> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;

    if (!response.ok || data?.success !== true) {
      const code = typeof data?.code === "string" ? data.code : undefined;
      const serverMessage =
        typeof data?.message === "string" && data.message
          ? data.message
          : undefined;

      return {
        ok: false,
        code,
        message:
          serverMessage ??
          (code ? ERROR_MESSAGE_BY_CODE[code] : undefined) ??
          (response.status === 429
            ? PORTAL_FORM_MESSAGES.rateLimited
            : response.status >= 500
              ? PORTAL_FORM_MESSAGES.persistence
              : PORTAL_FORM_MESSAGES.unexpected),
        fieldErrors: normalizeFieldErrors(data?.fieldErrors ?? data?.errors),
      };
    }

    return {
      ok: true,
      message:
        typeof data?.message === "string" && data.message
          ? data.message
          : fallbackSuccessMessage,
    };
  } catch {
    return {
      ok: false,
      message: PORTAL_FORM_MESSAGES.network,
      fieldErrors: {},
    };
  }
}

export function focusFirstInvalidField(
  form: HTMLFormElement,
  fieldErrors: PortalFieldErrors,
  fields: ReadonlyArray<{ errorKeys: readonly string[]; id: string }>,
): void {
  const invalidField = fields.find(({ errorKeys }) =>
    errorKeys.some((key) => Boolean(fieldErrors[key])),
  );

  if (!invalidField) {
    return;
  }

  form.querySelector<HTMLElement>(`#${invalidField.id}`)?.focus();
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
