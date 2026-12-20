/**
 * Meta Messenger Platform webhook (the `page` object of the platform's Meta app).
 *
 * GET  - Meta challenge verification (`WHATSAPP_VERIFY_TOKEN`: one Meta app for both channels).
 * POST - Inbound Page messages and delivery receipts, signed with `WHATSAPP_APP_SECRET`.
 */
import { getServerEnv } from "@/config/env";
import { verifyWhatsAppSignature } from "@/lib/whatsapp/signature";
import type { MessengerWebhookPayload } from "@/lib/messenger/types";
import { logger } from "@/lib/logger";
import { processMessengerWebhook } from "@/services/inbox/messenger-webhook-handler";

export const dynamic = "force-dynamic";
/** The AI reply runs inside the webhook call; Meta redeliveries are de-duplicated. */
export const maxDuration = 60;

export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const configuredToken = getServerEnv().WHATSAPP_VERIFY_TOKEN;

  if (mode === "subscribe" && token && configuredToken && token === configuredToken) {
    return new Response(challenge ?? "", {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }
  return new Response("Forbidden", { status: 403 });
}

export async function POST(req: Request): Promise<Response> {
  const appSecret = getServerEnv().WHATSAPP_APP_SECRET;
  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!appSecret || !verifyWhatsAppSignature(rawBody, signature, appSecret)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: MessengerWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as MessengerWebhookPayload;
  } catch {
    return new Response("Bad Request", { status: 400 });
  }

  try {
    await processMessengerWebhook(payload);
  } catch (err) {
    // 200 anyway: redeliveries are de-duplicated, but a failing event must not retry forever.
    logger.error("messenger.webhook.failed", {
      error: err instanceof Error ? err.name : "unknown",
    });
  }
  return Response.json({ status: "ok" });
}
