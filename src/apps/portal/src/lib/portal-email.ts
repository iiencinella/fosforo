import { Resend } from "resend";
import { getPortalEnv } from "@repo/env";
import { log } from "@/lib/log";

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

export async function sendPortalEmail({
  logTag,
  logLabel,
  from,
  subject,
  html,
  submissionId,
}: {
  logTag: "portal-contact" | "portal-feedback";
  logLabel: string;
  from: string;
  subject: string;
  html: string;
  submissionId: string;
}): Promise<void> {
  try {
    const env = getPortalEnv();
    if (!env.resendApiKey || !env.feedbackEmailTo) {
      log.warn(
        `[${logTag}] Resend no configurado (falta RESEND_API_KEY o FEEDBACK_EMAIL_TO). ${logLabel} solo logueado.`,
        { submissionId },
      );
      return;
    }

    const resend = new Resend(env.resendApiKey);

    const { error } = await resend.emails.send({
      from,
      to: [env.feedbackEmailTo],
      subject,
      html,
    });

    if (error) {
      log.error(`[${logTag}] Error al enviar email:`, {
        submissionId,
        error: error.message,
      });
    }
  } catch (error) {
    log.error(`[${logTag}] Error inesperado al enviar email`, {
      submissionId,
      error: error instanceof Error ? error.message : "unknown_error",
    });
  }
}
