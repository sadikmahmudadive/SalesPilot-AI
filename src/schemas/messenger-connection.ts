/**
 * A workspace's connected Facebook Page (Messenger). Pure (shared by the API and the UI).
 *
 * The Page access token is write-only: accepted in the input, stored sealed in the server-only doc,
 * and never part of the summary returned to the browser. The Page id and name come from Meta
 * (the token's `/me`), never from the client.
 */
import { z } from "zod";

import type { SealedSecret } from "@/schemas/integration";
import type { ConnectionTestResult } from "@/schemas/whatsapp-connection";

export const messengerConnectionInputSchema = z.object({
  /** Required on the first save; omitted or blank keeps the saved token. */
  accessToken: z
    .string()
    .trim()
    .transform((v) => (v === "" ? undefined : v))
    .pipe(
      z
        .string()
        .min(20, { error: "That access token looks too short" })
        .max(1000, { error: "That access token is too long" })
        .optional(),
    )
    .optional(),
  enabled: z.boolean().default(true),
});
export type MessengerConnectionInput = z.output<typeof messengerConnectionInputSchema>;

/** `messengerConnections/{orgId}` as read by the server (timestamps as ISO strings). */
export interface MessengerConnectionDoc {
  organizationId: string;
  pageId: string;
  pageName: string | null;
  credentials: SealedSecret;
  enabled: boolean;
  lastTestedAt: string | null;
  lastTestResult: ConnectionTestResult | null;
  createdAt: string;
  updatedAt: string;
}

export const MESSENGER_WEBHOOK_PATH = "/api/webhooks/messenger" as const;

export interface MessengerConnectionSummary {
  connected: boolean;
  pageId: string | null;
  pageName: string | null;
  enabled: boolean;
  hasAccessToken: boolean;
  lastTestedAt: string | null;
  lastTestResult: ConnectionTestResult | null;
  webhookUrl: typeof MESSENGER_WEBHOOK_PATH;
  /** The platform's Meta app webhook (app secret + verify token) is configured in env. */
  platformWebhookReady: boolean;
}

export function toMessengerSummary(
  doc: MessengerConnectionDoc | null,
  platformWebhookReady: boolean,
): MessengerConnectionSummary {
  return {
    connected: doc !== null,
    pageId: doc?.pageId ?? null,
    pageName: doc?.pageName ?? null,
    enabled: doc?.enabled ?? false,
    hasAccessToken: Boolean(doc?.credentials),
    lastTestedAt: doc?.lastTestedAt ?? null,
    lastTestResult: doc?.lastTestResult ?? null,
    webhookUrl: MESSENGER_WEBHOOK_PATH,
    platformWebhookReady,
  };
}
