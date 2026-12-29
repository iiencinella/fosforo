import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createContactSubmission,
  createFeedbackSubmission,
} from "@/lib/submissions";

const from = vi.fn();
const { logErrorMock } = vi.hoisted(() => ({ logErrorMock: vi.fn() }));

vi.mock("@/lib/supabase-server", () => ({
  getPortalSupabaseServerClient: () => ({ from }),
}));

vi.mock("@/lib/log", () => ({
  log: { info: vi.fn(), warn: vi.fn(), error: logErrorMock },
}));

function mockInsert(id = "submission-id") {
  const single = vi.fn().mockResolvedValue({ data: { id }, error: null });
  const select = vi.fn(() => ({ single }));
  const insert = vi.fn(() => ({ select }));
  return { insert, select, single };
}

describe("portal submissions", () => {
  beforeEach(() => {
    from.mockReset();
    logErrorMock.mockReset();
  });

  it("persists contact and audit records", async () => {
    const contact = mockInsert("contact-id");
    const audit = { insert: vi.fn().mockResolvedValue({ error: null }) };
    from.mockReturnValueOnce(contact).mockReturnValueOnce(audit);

    const result = await createContactSubmission({
      name: "Ana",
      email: "ana@example.com",
      message: "Necesito ayuda con el portal",
    });

    expect(result).toEqual({ id: "contact-id" });
    expect(contact.insert).toHaveBeenCalledWith({
      name: "Ana",
      email: "ana@example.com",
      message: "Necesito ayuda con el portal",
    });
    expect(audit.insert).toHaveBeenCalledWith({
      submission_type: "contact",
      submission_id: "contact-id",
      event_type: "created",
      actor: "portal",
    });
  });

  it("logs and continues when the audit insert returns an error", async () => {
    const contact = mockInsert("contact-id");
    const audit = {
      insert: vi.fn().mockResolvedValue({
        error: new Error("audit unavailable"),
      }),
    };
    from.mockReturnValueOnce(contact).mockReturnValueOnce(audit);

    const result = await createContactSubmission({
      name: "Ana",
      email: "ana@example.com",
      message: "Necesito ayuda con el portal",
    });

    expect(result).toEqual({ id: "contact-id" });
    expect(logErrorMock).toHaveBeenCalledWith(
      "[portal-submissions] audit failed",
      {
        submissionType: "contact",
        submissionId: "contact-id",
        error: "audit unavailable",
      },
    );
  });

  it("logs and continues when the audit insert rejects", async () => {
    const contact = mockInsert("contact-id");
    const audit = {
      insert: vi.fn().mockRejectedValue(new Error("network down")),
    };
    from.mockReturnValueOnce(contact).mockReturnValueOnce(audit);

    const result = await createContactSubmission({
      name: "Ana",
      email: "ana@example.com",
      message: "Necesito ayuda con el portal",
    });

    expect(result).toEqual({ id: "contact-id" });
    expect(logErrorMock).toHaveBeenCalledWith(
      "[portal-submissions] audit failed",
      {
        submissionType: "contact",
        submissionId: "contact-id",
        error: "network down",
      },
    );
  });

  it("propagates persistence errors", async () => {
    const feedback = {
      insert: vi.fn(() => ({
        select: () => ({
          single: vi.fn().mockResolvedValue({
            data: null,
            error: new Error("database unavailable"),
          }),
        }),
      })),
    };
    from.mockReturnValueOnce(feedback);

    await expect(
      createFeedbackSubmission({
        name: "Luis",
        contactChannel: "luis@example.com",
        category: "ux",
        message: "La navegación móvil necesita mejorar",
      }),
    ).rejects.toThrow("database unavailable");
  });
});
