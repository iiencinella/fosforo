import type { APIRoute } from "astro";
import { handleResendWebhookPost } from "@/lib/resend-webhook";

export const POST: APIRoute = async ({ request }) =>
  handleResendWebhookPost(request);

export const prerender = false;
