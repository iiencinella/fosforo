import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createFeedbackSubmission: vi.fn(),
  sendEmail: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
  logError: vi.fn(),
  rateLimited: false,
  rateLimitRetryAfter: 60,
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: mocks.sendEmail };
  },
}));

vi.mock("@repo/env", () => ({
  getPortalEnv: () => ({
    whatsappNumber: "543434708954",
    resendApiKey: "test-key",
    resendWebhookSecret: "whsec_test",
    feedbackEmailTo: "destino@example.com",
    emailFrom: "Portal Fósforo <contacto@fosforo.com.ar>",
    rateLimitHashSecret: "test-secret",
  }),
}));

vi.mock("@/lib/log", () => ({
  log: {
    info: mocks.logInfo,
    warn: mocks.logWarn,
    error: mocks.logError,
  },
}));

vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: async () => ({
    allowed: !mocks.rateLimited,
    retryAfterSeconds: mocks.rateLimited ? mocks.rateLimitRetryAfter : 0,
    degraded: false,
    unknownIp: false,
  }),
}));

vi.mock("@/lib/submissions", () => ({
  createFeedbackSubmission: mocks.createFeedbackSubmission,
}));

import { POST as feedbackPOST } from "@/pages/api/feedback";

function jsonRequest(body: Record<string, unknown>) {
  return new Request("https://portal.test/api/feedback", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function formRequest(values: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    form.set(key, value);
  }

  return new Request("https://portal.test/api/feedback", {
    method: "POST",
    body: form,
  });
}

const validPayload = {
  name: "Luis",
  contact_channel: "luis@example.com",
  category: "ux",
  message: "La navegación móvil necesita mejorar",
  privacy: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rateLimited = false;
  mocks.rateLimitRetryAfter = 60;
  mocks.createFeedbackSubmission.mockResolvedValue({ id: "feedback-1" });
  mocks.sendEmail.mockRejectedValue(new Error("resend down"));
});

describe("POST /api/feedback", () => {
  it("responde éxito si el email lanza una excepción después de persistir", async () => {
    const response = await feedbackPOST({
      request: jsonRequest(validPayload),
    } as never);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      message: "¡Gracias! Recibimos tu opinión y la vamos a revisar.",
    });
    expect(mocks.logError).toHaveBeenCalledWith(
      "[portal-feedback] Error inesperado al enviar email",
      { submissionId: "feedback-1", error: "resend down" },
    );
  });

  it("redirige con 303 en el formulario HTML aunque el email falle", async () => {
    const response = await feedbackPOST({
      request: formRequest({
        name: "Luis",
        contact_channel: "luis@example.com",
        category: "ux",
        message: "La navegación móvil necesita mejorar",
        privacy: "true",
      }),
    } as never);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/feedback?ok=1");
  });

  it("devuelve errores por campo con código estable para mensaje corto, categoría y privacidad", async () => {
    const response = await feedbackPOST({
      request: jsonRequest({
        ...validPayload,
        category: "",
        message: "Muy corto",
        privacy: false,
      }),
    } as never);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_VALIDATION_ERROR",
      message: "Revisá los campos marcados para continuar.",
      fieldErrors: {
        category: "Elegí una categoría para tu sugerencia.",
        message: "Contanos un poco más sobre tu idea (mínimo 20 caracteres).",
        privacy:
          "Para enviar el formulario, tenés que aceptar el aviso de privacidad.",
      },
    });
    expect(mocks.createFeedbackSubmission).not.toHaveBeenCalled();
  });

  it("responde error amigable ante JSON malformado", async () => {
    const response = await feedbackPOST({
      request: new Request("https://portal.test/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{",
      }),
    } as never);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_INVALID_REQUEST",
      message:
        "No pudimos leer el formulario. Recargá la página y probá de nuevo.",
    });
  });

  it("redirige al error de validación en el formulario HTML sin privacidad", async () => {
    const response = await feedbackPOST({
      request: formRequest({
        name: "Luis",
        contact_channel: "luis@example.com",
        category: "ux",
        message: "La navegación móvil necesita mejorar",
      }),
    } as never);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/feedback?error=validacion");
  });

  it("devuelve 429 con Retry-After dinámico y código estable al exceder el límite", async () => {
    mocks.rateLimited = true;
    mocks.rateLimitRetryAfter = 37;

    const response = await feedbackPOST({
      request: jsonRequest(validPayload),
    } as never);

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("37");
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_RATE_LIMITED",
      message:
        "Recibimos varios envíos seguidos. Esperá un minuto y volvé a intentar.",
      retryAfterSeconds: 37,
    });
    expect(mocks.createFeedbackSubmission).not.toHaveBeenCalled();
  });

  it("redirige al error de límite en el formulario HTML", async () => {
    mocks.rateLimited = true;

    const response = await feedbackPOST({
      request: formRequest({
        name: "Luis",
        contact_channel: "luis@example.com",
        category: "ux",
        message: "La navegación móvil necesita mejorar",
        privacy: "true",
      }),
    } as never);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/feedback?error=limite");
  });

  it("devuelve 503 amigable si falla la persistencia", async () => {
    mocks.createFeedbackSubmission.mockRejectedValue(new Error("db down"));

    const response = await feedbackPOST({
      request: jsonRequest(validPayload),
    } as never);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_PERSISTENCE_ERROR",
      message: "No pudimos guardar tu mensaje. Probá de nuevo en unos minutos.",
    });
    expect(mocks.sendEmail).not.toHaveBeenCalled();
  });
});
