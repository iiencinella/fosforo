import { Resend, type EmailReceivedEvent } from "resend";
import { getPortalEnv } from "@repo/env";
import { log } from "@/lib/log";
import { jsonResponse } from "@/lib/portal-api";

export const PORTAL_INBOUND_MAILBOX = "contacto@fosforo.com.ar";

const WEBHOOK_LOG_TAG = "[portal-resend-webhook]";

type ReceivedEmailWebhookData = Pick<
  EmailReceivedEvent["data"],
  "email_id" | "from" | "to" | "received_for"
>;

export function extractEmailAddress(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const bracketed = trimmed.match(/<([^<>]+)>/);
  const candidate = (bracketed?.[1] ?? trimmed).trim().toLowerCase();

  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(candidate) ? candidate : null;
}

export function isInboundRecipient(data: ReceivedEmailWebhookData): boolean {
  return [...data.to, ...data.received_for].some(
    (value) => extractEmailAddress(value) === PORTAL_INBOUND_MAILBOX,
  );
}

export function isForwardingLoop(
  data: Pick<ReceivedEmailWebhookData, "from">,
  forwardToEmail: string,
): boolean {
  const fromAddress = extractEmailAddress(data.from);
  const forwardTo = extractEmailAddress(forwardToEmail);

  return (
    fromAddress === PORTAL_INBOUND_MAILBOX ||
    forwardTo === PORTAL_INBOUND_MAILBOX
  );
}

function webhookError(code: string, status = 500): Response {
  return jsonResponse({ success: false, code }, status);
}

export async function handleResendWebhookPost(
  request: Request,
): Promise<Response> {
  const env = getPortalEnv();

  if (!env.resendWebhookSecret) {
    log.error(`${WEBHOOK_LOG_TAG} RESEND_WEBHOOK_SECRET no configurado`);
    return webhookError("PORTAL_WEBHOOK_CONFIG_ERROR");
  }

  if (!env.resendApiKey) {
    log.error(`${WEBHOOK_LOG_TAG} RESEND_API_KEY no configurado`);
    return webhookError("PORTAL_WEBHOOK_CONFIG_ERROR");
  }

  const webhookId =
    request.headers.get("svix-id") ?? request.headers.get("webhook-id");
  const timestamp =
    request.headers.get("svix-timestamp") ??
    request.headers.get("webhook-timestamp");
  const signature =
    request.headers.get("svix-signature") ??
    request.headers.get("webhook-signature");

  if (!webhookId || !timestamp || !signature) {
    log.warn(`${WEBHOOK_LOG_TAG} faltan headers de firma`);
    return webhookError("PORTAL_WEBHOOK_INVALID_REQUEST", 400);
  }

  let payload: string;
  try {
    payload = await request.text();
  } catch {
    return webhookError("PORTAL_WEBHOOK_INVALID_REQUEST", 400);
  }

  const resend = new Resend(env.resendApiKey);
  let event: ReturnType<Resend["webhooks"]["verify"]>;
  try {
    event = resend.webhooks.verify({
      payload,
      headers: { id: webhookId, timestamp, signature },
      webhookSecret: env.resendWebhookSecret,
    });
  } catch (error) {
    log.warn(`${WEBHOOK_LOG_TAG} firma de webhook inválida`, {
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return webhookError("PORTAL_WEBHOOK_INVALID_REQUEST", 400);
  }

  if (event.type !== "email.received") {
    return jsonResponse({ success: true, skipped: "event" });
  }

  const data = event.data;

  if (!data.email_id || !isInboundRecipient(data)) {
    return jsonResponse({ success: true, skipped: "recipient" });
  }

  if (!env.emailFrom || !env.feedbackEmailTo) {
    log.error(
      `${WEBHOOK_LOG_TAG} reenvío no configurado (falta PORTAL_EMAIL_FROM o FEEDBACK_EMAIL_TO)`,
    );
    return webhookError("PORTAL_WEBHOOK_CONFIG_ERROR");
  }

  if (isForwardingLoop(data, env.feedbackEmailTo)) {
    log.info(`${WEBHOOK_LOG_TAG} reenvío omitido por guarda anti-bucle`, {
      emailId: data.email_id,
    });
    return jsonResponse({ success: true, skipped: "loop" });
  }

  try {
    const { data: forwarded, error } = await resend.emails.receiving.forward(
      {
        emailId: data.email_id,
        from: env.emailFrom,
        to: env.feedbackEmailTo,
      },
      { idempotencyKey: `portal-inbound-${webhookId}` },
    );

    if (error || !forwarded) {
      log.error(`${WEBHOOK_LOG_TAG} error al reenviar email`, {
        emailId: data.email_id,
        error: error?.message ?? "empty_response",
      });
      return webhookError("PORTAL_WEBHOOK_FORWARD_FAILED");
    }

    log.info(`${WEBHOOK_LOG_TAG} email reenviado`, {
      emailId: data.email_id,
      forwardedId: forwarded.id,
    });

    return jsonResponse({
      success: true,
      forwarded: true,
      emailId: data.email_id,
    });
  } catch (error) {
    log.error(`${WEBHOOK_LOG_TAG} error inesperado al reenviar email`, {
      emailId: data.email_id,
      error: error instanceof Error ? error.message : "unknown_error",
    });
    return webhookError("PORTAL_WEBHOOK_UNEXPECTED_ERROR");
  }
}
