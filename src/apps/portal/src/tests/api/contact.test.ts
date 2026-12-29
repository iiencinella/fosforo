import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createContactSubmission: vi.fn(),
  sendEmail: vi.fn(),
  logInfo: vi.fn(),
  logWarn: vi.fn(),
  logError: vi.fn(),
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
    feedbackEmailTo: "destino@example.com",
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
  getIp: () => "203.0.113.10",
  isRateLimited: () => false,
}));

vi.mock("@/lib/submissions", () => ({
  createContactSubmission: mocks.createContactSubmission,
}));

import { handleContactPost } from "@/lib/contact-api";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createContactSubmission.mockResolvedValue({ id: "contact-1" });
  mocks.sendEmail.mockRejectedValue(new Error("resend down"));
});

describe("POST /api/contact", () => {
  it("responde éxito si el email lanza una excepción después de persistir", async () => {
    const response = await handleContactPost(
      new Request("https://portal.test/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Ana",
          email: "ana@example.com",
          message: "Hola",
          privacy: true,
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      message: "Mensaje enviado correctamente.",
    });
    expect(mocks.logError).toHaveBeenCalledWith(
      "[portal-contact] Error inesperado al enviar email",
      { submissionId: "contact-1", error: "resend down" },
    );
  });

  it("redirige con 303 en el formulario HTML aunque el email falle", async () => {
    const form = new FormData();
    form.set("firstName", "Ana");
    form.set("lastName", "Pérez");
    form.set("email", "ana@example.com");
    form.set("comment", "Hola");
    form.set("privacy", "true");

    const response = await handleContactPost(
      new Request("https://portal.test/api/contact", {
        method: "POST",
        body: form,
      }),
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/contacto?ok=1");
  });
});
