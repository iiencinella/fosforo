import { readEnv, requireEnv } from "./reader.js";

export type PortalEnv = {
  whatsappNumber: string;
  resendApiKey: string;
  resendWebhookSecret: string;
  feedbackEmailTo: string;
  emailFrom: string;
  rateLimitHashSecret: string;
};

export function getPortalEnv(): PortalEnv {
  const whatsappNumber =
    readEnv("PUBLIC_PORTAL_WHATSAPP_NUMBER") || "543434708954";
  const resendApiKey = readEnv("RESEND_API_KEY");
  const resendWebhookSecret = readEnv("RESEND_WEBHOOK_SECRET");
  const feedbackEmailTo = readEnv("FEEDBACK_EMAIL_TO");
  const emailFrom = readEnv("PORTAL_EMAIL_FROM");
  const rateLimitHashSecret = readEnv("PORTAL_RATE_LIMIT_HASH_SECRET");

  return {
    whatsappNumber,
    resendApiKey,
    resendWebhookSecret,
    feedbackEmailTo,
    emailFrom,
    rateLimitHashSecret,
  };
}

export function requirePortalEnv(): PortalEnv {
  const whatsappNumber =
    readEnv("PUBLIC_PORTAL_WHATSAPP_NUMBER") || "543434708954";
  const resendApiKey = requireEnv("RESEND_API_KEY");
  const resendWebhookSecret = requireEnv("RESEND_WEBHOOK_SECRET");
  const feedbackEmailTo = requireEnv("FEEDBACK_EMAIL_TO");
  const emailFrom = requireEnv("PORTAL_EMAIL_FROM");
  const rateLimitHashSecret = requireEnv("PORTAL_RATE_LIMIT_HASH_SECRET");

  return {
    whatsappNumber,
    resendApiKey,
    resendWebhookSecret,
    feedbackEmailTo,
    emailFrom,
    rateLimitHashSecret,
  };
}
