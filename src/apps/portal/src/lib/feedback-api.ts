import { z } from "zod";
import { log } from "@/lib/log";
import { createFeedbackSubmission } from "@/lib/submissions";
import { getIp, isRateLimited } from "@/lib/rate-limit";
import {
  PORTAL_ERROR_CODES,
  errorResponse,
  formSuccessRedirect,
  getFieldErrors,
  isJsonRequest,
  jsonError,
  jsonResponse,
  rateLimitJsonError,
} from "@/lib/portal-api";
import { escapeHtml, sendPortalEmail } from "@/lib/portal-email";

const feedbackSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Ingresá tu nombre.")
    .max(100, "El nombre puede tener hasta 100 caracteres."),
  contact_channel: z
    .string()
    .trim()
    .min(1, "Ingresá un email u otro medio de contacto.")
    .max(120, "El medio de contacto puede tener hasta 120 caracteres."),
  category: z.enum(["producto", "contenido", "ux"], {
    error: "Elegí una categoría para tu sugerencia.",
  }),
  message: z
    .string()
    .trim()
    .min(20, "Contanos un poco más sobre tu idea (mínimo 20 caracteres).")
    .max(1000, "El mensaje puede tener hasta 1000 caracteres."),
  privacy: z.preprocess(
    (value) => (value === "true" || value === "on" ? true : value),
    z.literal(true, {
      error:
        "Para enviar el formulario, tenés que aceptar el aviso de privacidad.",
    }),
  ),
});

function buildFeedbackEmailHtml(payload: {
  name: string;
  contact_channel: string;
  category: string;
  message: string;
}): string {
  const labels: Record<string, string> = {
    producto: "Producto",
    contenido: "Contenido",
    ux: "Experiencia de usuario",
  };

  return `
    <h2>Nuevo feedback recibido</h2>
    <table border="0" cellpadding="8" cellspacing="0" style="font-family:sans-serif">
      <tr><td style="font-weight:700;padding-right:12px">Nombre</td><td>${escapeHtml(payload.name)}</td></tr>
      <tr><td style="font-weight:700;padding-right:12px">Contacto</td><td>${escapeHtml(payload.contact_channel)}</td></tr>
      <tr><td style="font-weight:700;padding-right:12px">Categoría</td><td>${escapeHtml(labels[payload.category] ?? payload.category)}</td></tr>
      <tr><td style="font-weight:700;padding-right:12px;vertical-align:top">Mensaje</td><td>${escapeHtml(payload.message)}</td></tr>
    </table>
    <hr>
    <p style="font-size:12px;color:#666">Enviado desde el formulario de feedback del Portal Fósforo</p>
  `;
}

export async function handleFeedbackPost(request: Request): Promise<Response> {
  try {
    const ip = getIp(request);
    if (isRateLimited(ip)) {
      return isJsonRequest(request)
        ? rateLimitJsonError()
        : errorResponse(request, "/feedback", PORTAL_ERROR_CODES.rateLimited);
    }

    if (isJsonRequest(request)) {
      let payload: unknown;
      try {
        payload = await request.json();
      } catch {
        return jsonError(PORTAL_ERROR_CODES.invalidRequest);
      }

      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return jsonError(PORTAL_ERROR_CODES.invalidRequest);
      }

      const parsed = feedbackSchema.safeParse(payload);
      if (!parsed.success) {
        return jsonError(PORTAL_ERROR_CODES.validation, {
          fieldErrors: getFieldErrors(parsed.error),
        });
      }

      const validated = parsed.data;

      let submissionId: string;
      try {
        ({ id: submissionId } = await createFeedbackSubmission({
          name: validated.name,
          contactChannel: validated.contact_channel,
          category: validated.category,
          message: validated.message,
        }));
      } catch (error) {
        log.error("[portal-feedback] persistence failed", {
          error: error instanceof Error ? error.message : "unknown_error",
        });
        return jsonError(PORTAL_ERROR_CODES.persistence);
      }

      log.info("[portal-feedback] submission persisted", { submissionId });

      await sendPortalEmail({
        logTag: "portal-feedback",
        logLabel: "Feedback",
        from: "Feedback Portal <onboarding@resend.dev>",
        subject: `[Feedback] ${validated.category} - ${validated.name}`,
        html: buildFeedbackEmailHtml(validated),
        submissionId,
      });

      return jsonResponse({
        success: true,
        message: "¡Gracias! Recibimos tu opinión y la vamos a revisar.",
      });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return errorResponse(
        request,
        "/feedback",
        PORTAL_ERROR_CODES.invalidRequest,
      );
    }

    const payload = {
      name: String(form.get("name") ?? "").trim(),
      contact_channel: String(form.get("contact_channel") ?? "").trim(),
      category: String(form.get("category") ?? "").trim(),
      message: String(form.get("message") ?? "").trim(),
      privacy: String(form.get("privacy") ?? "").trim(),
    };

    const parsed = feedbackSchema.safeParse(payload);
    if (!parsed.success) {
      return errorResponse(
        request,
        "/feedback",
        PORTAL_ERROR_CODES.validation,
        getFieldErrors(parsed.error),
      );
    }

    const validated = parsed.data;
    let submissionId: string;
    try {
      ({ id: submissionId } = await createFeedbackSubmission({
        name: validated.name,
        contactChannel: validated.contact_channel,
        category: validated.category,
        message: validated.message,
      }));
    } catch (error) {
      log.error("[portal-feedback] persistence failed", {
        error: error instanceof Error ? error.message : "unknown_error",
      });
      return errorResponse(
        request,
        "/feedback",
        PORTAL_ERROR_CODES.persistence,
      );
    }

    log.info("[portal-feedback] submission persisted", { submissionId });

    await sendPortalEmail({
      logTag: "portal-feedback",
      logLabel: "Feedback",
      from: "Feedback Portal <onboarding@resend.dev>",
      subject: `[Feedback] ${validated.category} - ${validated.name}`,
      html: buildFeedbackEmailHtml(validated),
      submissionId,
    });

    return formSuccessRedirect("/feedback");
  } catch (error) {
    log.error("[portal-feedback] unexpected error", {
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return errorResponse(request, "/feedback", PORTAL_ERROR_CODES.unexpected);
  }
}
