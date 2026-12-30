import { z } from "zod";
import { log } from "@/lib/log";
import { createContactSubmission } from "@/lib/submissions";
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

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Ingresá tu nombre.")
    .max(100, "El nombre puede tener hasta 100 caracteres."),
  email: z
    .string()
    .trim()
    .min(1, "Ingresá un email para que podamos responderte.")
    .max(120, "El email puede tener hasta 120 caracteres.")
    .regex(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      "Revisá el email. Debe tener el formato nombre@correo.com.",
    ),
  message: z
    .string()
    .trim()
    .min(1, "Escribí tu consulta.")
    .max(1000, "El mensaje puede tener hasta 1000 caracteres."),
  privacy: z.preprocess(
    (value) => (value === "true" || value === "on" ? true : value),
    z.literal(true, {
      error:
        "Para enviar el formulario, tenés que aceptar el aviso de privacidad.",
    }),
  ),
});

function buildContactEmailHtml(payload: {
  name: string;
  email: string;
  message: string;
}): string {
  return `
    <h2>Nuevo mensaje de contacto</h2>
    <table border="0" cellpadding="8" cellspacing="0" style="font-family:sans-serif">
      <tr><td style="font-weight:700;padding-right:12px">Nombre</td><td>${escapeHtml(payload.name)}</td></tr>
      <tr><td style="font-weight:700;padding-right:12px">Email</td><td>${escapeHtml(payload.email)}</td></tr>
      <tr><td style="font-weight:700;padding-right:12px;vertical-align:top">Mensaje</td><td>${escapeHtml(payload.message)}</td></tr>
    </table>
    <hr>
    <p style="font-size:12px;color:#666">Enviado desde el formulario de contacto del Portal Fósforo</p>
  `;
}

export async function handleContactPost(request: Request): Promise<Response> {
  try {
    const ip = getIp(request);
    if (isRateLimited(ip)) {
      return isJsonRequest(request)
        ? rateLimitJsonError()
        : errorResponse(request, "/contacto", PORTAL_ERROR_CODES.rateLimited);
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

      const parsed = contactSchema.safeParse(payload);
      if (!parsed.success) {
        return jsonError(PORTAL_ERROR_CODES.validation, {
          fieldErrors: getFieldErrors(parsed.error),
        });
      }

      const { name, email, message } = parsed.data;

      let submissionId: string;
      try {
        ({ id: submissionId } = await createContactSubmission({
          name,
          email,
          message,
        }));
      } catch (error) {
        log.error("[portal-contact] persistence failed", {
          error: error instanceof Error ? error.message : "unknown_error",
        });
        return jsonError(PORTAL_ERROR_CODES.persistence);
      }

      log.info("[portal-contact] submission persisted", { submissionId });

      await sendPortalEmail({
        logTag: "portal-contact",
        logLabel: "Mensaje",
        from: "Contacto Portal <onboarding@resend.dev>",
        subject: `[Contacto] ${name}`,
        html: buildContactEmailHtml({ name, email, message }),
        submissionId,
      });

      return jsonResponse({
        success: true,
        message:
          "¡Listo! Recibimos tu mensaje. Te vamos a responder al email que nos dejaste.",
      });
    }

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return errorResponse(
        request,
        "/contacto",
        PORTAL_ERROR_CODES.invalidRequest,
      );
    }

    const firstName = String(form.get("firstName") ?? "").trim();
    const lastName = String(form.get("lastName") ?? "").trim();
    const payload = {
      name:
        `${firstName} ${lastName}`.trim() ||
        String(form.get("name") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      message:
        String(form.get("message") ?? "").trim() ||
        String(form.get("comment") ?? "").trim(),
      privacy: String(form.get("privacy") ?? "").trim(),
    };

    const parsed = contactSchema.safeParse(payload);
    if (!parsed.success) {
      return errorResponse(
        request,
        "/contacto",
        PORTAL_ERROR_CODES.validation,
        getFieldErrors(parsed.error),
      );
    }

    const { name, email, message } = parsed.data;

    let submissionId: string;
    try {
      ({ id: submissionId } = await createContactSubmission({
        name,
        email,
        message,
      }));
    } catch (error) {
      log.error("[portal-contact] persistence failed", {
        error: error instanceof Error ? error.message : "unknown_error",
      });
      return errorResponse(
        request,
        "/contacto",
        PORTAL_ERROR_CODES.persistence,
      );
    }

    log.info("[portal-contact] submission persisted", { submissionId });

    await sendPortalEmail({
      logTag: "portal-contact",
      logLabel: "Mensaje",
      from: "Contacto Portal <onboarding@resend.dev>",
      subject: `[Contacto] ${name}`,
      html: buildContactEmailHtml({ name, email, message }),
      submissionId,
    });

    return formSuccessRedirect("/contacto");
  } catch (error) {
    log.error("[portal-contact] unexpected error", {
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return errorResponse(request, "/contacto", PORTAL_ERROR_CODES.unexpected);
  }
}

export function handleContactGet(): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: "/contacto" },
  });
}
