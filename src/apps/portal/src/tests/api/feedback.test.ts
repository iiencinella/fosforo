import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createFeedbackSubmission: vi.fn(),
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
  createFeedbackSubmission: mocks.createFeedbackSubmission,
}));

import { POST as feedbackPOST } from "@/pages/api/feedback";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createFeedbackSubmission.mockResolvedValue({ id: "feedback-1" });
  mocks.sendEmail.mockRejectedValue(new Error("resend down"));
});

describe("POST /api/feedback", () => {
  it("responde éxito si el email lanza una excepción después de persistir", async () => {
    const response = await feedbackPOST({
      request: new Request("https://portal.test/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: "Luis",
          contact_channel: "luis@example.com",
          category: "ux",
          message: "La navegación móvil necesita mejorar",
        }),
      }),
    } as never);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      message: "Feedback enviado correctamente.",
    });
    expect(mocks.logError).toHaveBeenCalledWith(
      "[portal-feedback] Error inesperado al enviar email",
      { submissionId: "feedback-1", error: "resend down" },
    );
  });

  it("redirige con 303 en el formulario HTML aunque el email falle", async () => {
    const form = new FormData();
    form.set("name", "Luis");
    form.set("contact_channel", "luis@example.com");
    form.set("category", "ux");
    form.set("message", "La navegación móvil necesita mejorar");

    const response = await feedbackPOST({
      request: new Request("https://portal.test/api/feedback", {
        method: "POST",
        body: form,
      }),
    } as never);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/feedback?ok=1");
  });
});
