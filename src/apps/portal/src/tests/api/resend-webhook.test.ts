import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verify: vi.fn(),
  forward: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
  logError: vi.fn(),
  env: {
    whatsappNumber: "543434708954",
    resendApiKey: "test-key",
    resendWebhookSecret: "whsec_test",
    feedbackEmailTo: "responsable@example.com",
    emailFrom: "Portal Fósforo <contacto@fosforo.com.ar>",
    rateLimitHashSecret: "test-secret",
  },
}));

const defaultEnv = { ...mocks.env };

vi.mock("resend", () => ({
  Resend: class {
    webhooks = { verify: mocks.verify };
    emails = { receiving: { forward: mocks.forward } };
  },
}));

vi.mock("@repo/env", () => ({
  getPortalEnv: () => mocks.env,
}));

vi.mock("@/lib/log", () => ({
  log: {
    info: mocks.logInfo,
    warn: mocks.logWarn,
    error: mocks.logError,
  },
}));

import { handleResendWebhookPost } from "@/lib/resend-webhook";

function receivedEvent(overrides: Record<string, unknown> = {}) {
  return {
    type: "email.received",
    created_at: "2026-12-31T10:00:00.000Z",
    data: {
      email_id: "email_1",
      created_at: "2026-12-31T10:00:00.000Z",
      from: "Persona <persona@example.com>",
      to: ["contacto@fosforo.com.ar"],
      bcc: [],
      cc: [],
      received_for: ["contacto@fosforo.com.ar"],
      message_id: "message_1",
      subject: "Consulta",
      attachments: [],
      ...overrides,
    },
  };
}

function webhookRequest(
  payload: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("https://www.fosforo.com.ar/api/webhooks/resend", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "svix-id": "msg_1",
      "svix-timestamp": "1700000000",
      "svix-signature": "v1,test-signature",
      ...headers,
    },
    body: JSON.stringify(payload),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(mocks.env, defaultEnv);
  mocks.verify.mockReturnValue(receivedEvent());
  mocks.forward.mockResolvedValue({
    data: { id: "forwarded_1" },
    error: null,
  });
});

describe("POST /api/webhooks/resend", () => {
  it("verifica la firma y reenvía un correo recibido en la casilla del portal", async () => {
    const event = receivedEvent();
    const request = webhookRequest(event);

    const response = await handleResendWebhookPost(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      forwarded: true,
      emailId: "email_1",
    });
    expect(mocks.verify).toHaveBeenCalledWith({
      payload: JSON.stringify(event),
      headers: {
        id: "msg_1",
        timestamp: "1700000000",
        signature: "v1,test-signature",
      },
      webhookSecret: "whsec_test",
    });
    expect(mocks.forward).toHaveBeenCalledWith(
      {
        emailId: "email_1",
        from: "Portal Fósforo <contacto@fosforo.com.ar>",
        to: "responsable@example.com",
      },
      { idempotencyKey: "portal-inbound-msg_1" },
    );
    expect(mocks.logInfo).toHaveBeenCalledWith(
      "[portal-resend-webhook] email reenviado",
      { emailId: "email_1", forwardedId: "forwarded_1" },
    );
  });

  it("acepta el destinatario en received_for con display name y mayúsculas", async () => {
    mocks.verify.mockReturnValue(
      receivedEvent({
        to: ["otra@example.com"],
        received_for: ["Contacto <CONTACTO@FOSFORO.COM.AR>"],
      }),
    );

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(200);
    expect(mocks.forward).toHaveBeenCalledTimes(1);
  });

  it("rechaza solicitudes sin headers de firma", async () => {
    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent(), { "svix-signature": "" }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_WEBHOOK_INVALID_REQUEST",
    });
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("rechaza firmas inválidas sin reenviar", async () => {
    mocks.verify.mockImplementation(() => {
      throw new Error("No matching signature found");
    });

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_WEBHOOK_INVALID_REQUEST",
    });
    expect(mocks.logWarn).toHaveBeenCalledWith(
      "[portal-resend-webhook] firma de webhook inválida",
      { error: "No matching signature found" },
    );
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("ignora eventos distintos de email.received", async () => {
    mocks.verify.mockReturnValue({
      type: "email.sent",
      created_at: "2026-12-31T10:00:00.000Z",
      data: { email_id: "email_1" },
    });

    const response = await handleResendWebhookPost(
      webhookRequest({ type: "email.sent" }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      skipped: "event",
    });
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("ignora correos dirigidos a otra casilla del dominio", async () => {
    mocks.verify.mockReturnValue(
      receivedEvent({
        to: ["otra@fosforo.com.ar"],
        received_for: ["otra@fosforo.com.ar"],
      }),
    );

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      skipped: "recipient",
    });
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("omite reenvíos enviados desde la propia casilla para evitar bucles", async () => {
    mocks.verify.mockReturnValue(
      receivedEvent({
        from: "Portal Fósforo <contacto@fosforo.com.ar>",
      }),
    );

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      skipped: "loop",
    });
    expect(mocks.logInfo).toHaveBeenCalledWith(
      "[portal-resend-webhook] reenvío omitido por guarda anti-bucle",
      { emailId: "email_1" },
    );
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("omite el reenvío si el destino coincide con la casilla entrante", async () => {
    mocks.env.feedbackEmailTo = "contacto@fosforo.com.ar";

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      skipped: "loop",
    });
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("devuelve 500 si Resend falla al reenviar para permitir reintento", async () => {
    mocks.forward.mockResolvedValue({
      data: null,
      error: { name: "application_error", message: "resend down" },
    });

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_WEBHOOK_FORWARD_FAILED",
    });
    expect(mocks.logError).toHaveBeenCalledWith(
      "[portal-resend-webhook] error al reenviar email",
      { emailId: "email_1", error: "resend down" },
    );
  });

  it("devuelve 500 si Resend lanza una excepción al reenviar", async () => {
    mocks.forward.mockRejectedValue(new Error("network down"));

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_WEBHOOK_UNEXPECTED_ERROR",
    });
    expect(mocks.logError).toHaveBeenCalledWith(
      "[portal-resend-webhook] error inesperado al reenviar email",
      { emailId: "email_1", error: "network down" },
    );
  });

  it("devuelve 500 si falta RESEND_WEBHOOK_SECRET", async () => {
    mocks.env.resendWebhookSecret = "";

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_WEBHOOK_CONFIG_ERROR",
    });
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.forward).not.toHaveBeenCalled();
  });

  it("devuelve 500 si falta la configuración de reenvío", async () => {
    mocks.env.emailFrom = "";

    const response = await handleResendWebhookPost(
      webhookRequest(receivedEvent()),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      success: false,
      code: "PORTAL_WEBHOOK_CONFIG_ERROR",
    });
    expect(mocks.forward).not.toHaveBeenCalled();
  });
});
