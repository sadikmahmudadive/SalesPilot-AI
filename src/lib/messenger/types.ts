/**
 * Messenger Platform webhook payload (the parts this app reads). Pure.
 * https://developers.facebook.com/docs/messenger-platform/webhooks
 */
export interface MessengerMessagingEvent {
  sender?: { id?: string };
  recipient?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    /** True for messages the Page itself sent (also delivered to the webhook): ignored. */
    is_echo?: boolean;
    attachments?: unknown[];
  };
  delivery?: { mids?: string[]; watermark?: number };
  read?: { watermark?: number };
}

export interface MessengerWebhookEntry {
  /** The Page id. */
  id?: string;
  time?: number;
  messaging?: MessengerMessagingEvent[];
}

export interface MessengerWebhookPayload {
  object?: string;
  entry?: MessengerWebhookEntry[];
}
