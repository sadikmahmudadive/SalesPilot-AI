/**
 * Messenger Send API client for one Facebook Page. Server-only.
 *
 * Text replies go out with `messaging_type: "RESPONSE"`, which Meta accepts only within 24 hours of
 * the customer's last message; outside it Meta answers with an error, surfaced as
 * `MessengerApiError` (never retried, never sent with a message tag).
 *
 * Meta's error text is NOT passed on: callers get a static message plus the HTTP status.
 */
import "server-only";

import { AppError } from "@/lib/errors";

export class MessengerApiError extends AppError {
  readonly code = "MESSENGER_API_ERROR";
  readonly status: number;

  constructor(message = "Messenger API request failed", status = 502) {
    super(message);
    this.name = "MessengerApiError";
    this.status = status;
  }
}

export const MESSENGER_SEND_FAILED =
  "Messenger did not accept the message. Facebook only allows replies within 24 hours of the customer's last message.";

export interface MessengerClientOptions {
  accessToken: string;
  apiVersion: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
}

export interface MessengerClient {
  sendTextMessage(psid: string, text: string): Promise<{ messageId: string }>;
  /** Marks the conversation as seen. Best effort: false on any failure. */
  markSeen(psid: string): Promise<boolean>;
  /** The sender's display name, or null (Meta may refuse it). */
  getSenderName(psid: string): Promise<string | null>;
}

/** Meta caps a Messenger text at 2000 characters. */
export const MESSENGER_TEXT_MAX = 2000;

export function createMessengerClient(options: MessengerClientOptions): MessengerClient {
  const { accessToken, apiVersion } = options;
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const base = `https://graph.facebook.com/${apiVersion}`;

  async function post(body: Record<string, unknown>): Promise<Response> {
    return fetchFn(`${base}/me/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  }

  return {
    async sendTextMessage(psid, text) {
      const res = await post({
        recipient: { id: psid },
        messaging_type: "RESPONSE",
        message: { text: text.slice(0, MESSENGER_TEXT_MAX) },
      });
      const data = (await res.json().catch(() => ({}))) as { message_id?: unknown };
      if (!res.ok) {
        throw new MessengerApiError(MESSENGER_SEND_FAILED, res.status >= 500 ? 502 : res.status);
      }
      return { messageId: typeof data.message_id === "string" ? data.message_id : "" };
    },

    async markSeen(psid) {
      try {
        const res = await post({ recipient: { id: psid }, sender_action: "mark_seen" });
        return res.ok;
      } catch {
        return false;
      }
    },

    async getSenderName(psid) {
      try {
        const res = await fetchFn(
          `${base}/${encodeURIComponent(psid)}?fields=name,first_name,last_name`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
        if (!res.ok) return null;
        const data = (await res.json()) as Record<string, unknown>;
        const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
        const name =
          text(data.name) ||
          [text(data.first_name), text(data.last_name)].filter(Boolean).join(" ");
        return name ? name.slice(0, 120) : null;
      } catch {
        return null;
      }
    },
  };
}
