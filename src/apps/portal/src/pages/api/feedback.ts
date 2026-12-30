import type { APIRoute } from "astro";
import { handleFeedbackPost } from "@/lib/feedback-api";

export const POST: APIRoute = async ({ request }) =>
  handleFeedbackPost(request);

export const prerender = false;
