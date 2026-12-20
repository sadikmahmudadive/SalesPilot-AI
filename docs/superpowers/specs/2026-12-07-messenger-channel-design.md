# Facebook Messenger channel: design

Date: 2026-12-07. Status: built on `feat/messenger-channel` (user chose "just dive in"; the calls below are mine).

## Intent

Customers who message the workspace's Facebook Page get the same treatment as WhatsApp customers: the conversation lands in the unified inbox, the assigned AI agent answers (catalog, customer capture, COD orders), and staff can take over and reply from the inbox.

## The constraint that shapes it

Everything else in the platform identifies a customer by phone (customer phone lock, conversation lookup, the AI tools' "only the conversing customer" rule). A Messenger sender arrives with a Page-scoped ID (PSID) and a name, never a phone.

## Approaches considered

1. **Conversation keyed by PSID; phone bound later (chosen).** The conversation is found by `(organizationId, channel "messenger", contactExternalId = PSID)`. It starts with no phone and no customer. The AI asks for the phone; `save_customer_info` creates the customer and binds the phone to the conversation; from then on every phone-scoped tool works exactly as on WhatsApp.
2. Create a phone-less customer at first message. Rejected: the customer schema, phone lock and de-duplication all require a phone; making it optional touches every CRM path.
3. Trust any phone the Messenger user types. Rejected: anyone could type a known customer's number and read their name, segment and order status.

## Rules (approach 1)

- **Binding.** Only on the `messenger` channel, only while the conversation has no phone. The AI's `save_customer_info` with a phone that is NEW to the CRM creates the customer (tags `messenger`, lead source `messenger`) and binds: the conversation gets `contactPhoneE164` and `customerId`, and the rest of the turn sees the bound phone. A phone that already belongs to a customer is `denied` (the model is told to hand over to a person); staff can confirm it in the inbox. A create that loses a race to the same number is also `denied`, never turned into an update of someone else's record.
- **Before binding**, every phone-scoped tool (lookup, save update, orders, payment link, order status) is `denied` on Messenger, as on WhatsApp with a different number. Catalog tools work.
- **Live channel.** `messenger` joins `AGENT_CHANNELS` and `LIVE_CHANNELS`; agents opt in to it like WhatsApp.
- **Connection.** One Page per workspace. The owner/admin pastes a Page access token; the server asks Meta `GET /me?fields=id,name` (a Page token answers with the Page), then subscribes the platform app to the Page's `messages` webhook (`POST /{page-id}/subscribed_apps`). Token sealed with `ENCRYPTION_KEY`, never returned or logged. `messengerConnections/{orgId}` + lock `messengerPages/{pageId}` (single owner, webhook routing), same shape as WhatsApp numbers. Firestore rules already deny both (catch-all).
- **Webhook.** `/api/webhooks/messenger`, same platform Meta app: verified with `WHATSAPP_APP_SECRET` / `WHATSAPP_VERIFY_TOKEN` (the spec of 2026-11-14 runs one Meta app). Handles `object: "page"` text messages; echoes, attachments-only and other events are ignored. Redeliveries are de-duplicated by message id like WhatsApp. Sender name is fetched from Meta (`/{psid}?fields=name`), falling back to "Messenger Customer".
- **Sending.** Text via `POST /me/messages` with `messaging_type: "RESPONSE"`. Facebook allows that only within 24 hours of the customer's last message; a send Meta refuses fails visibly (staff see the error; the AI marks the conversation `needs_reply`).
- **Inbox UI.** A Messenger conversation shows the name; the phone shows once bound (else "No phone yet"). The `wa.me` link appears only for WhatsApp.

## Non-goals (v1)

Attachments, quick replies, postbacks/buttons, Instagram, message tags for sending outside 24 hours, automations' follow-ups over Messenger, Facebook Login / one-click Page picker (needs Meta App Review), and a staff action to link a Messenger conversation to an existing customer.

## Unverified

Nothing here has been run against real Meta. Real setup needs: the platform Meta app with the Messenger product, `pages_messaging` (and App Review for pages not owned by the app's admins), the webhook URL subscribed to the `page` object with field `messages`.
