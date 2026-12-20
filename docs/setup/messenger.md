# Facebook Messenger Setup Guide

Messenger uses the **same Meta app** as WhatsApp (see [whatsapp.md](whatsapp.md)), with its own webhook
for the `page` object. Each workspace connects one Facebook Page on **Integrations > Platform & Webhooks**.
Customers who message the Page land in the Unified Inbox; the AI agent and staff reply from there.

Nothing here has been tried against real Meta yet.

## 1. Platform setup (once)

1. In the platform's Meta app, add the **Messenger** product.
2. `WHATSAPP_APP_SECRET` and `WHATSAPP_VERIFY_TOKEN` must already be set (see the WhatsApp guide). Messenger
   uses the same two values, and the Page connection seals tokens with `ENCRYPTION_KEY`.
3. In **Messenger > Settings > Webhooks**, set:
   - Callback URL: `https://<your-domain>/api/webhooks/messenger`
   - Verify token: the value of `WHATSAPP_VERIFY_TOKEN`
   - Subscription fields: `messages` and `message_deliveries`
4. Permissions: `pages_messaging` and `pages_manage_metadata`. Pages whose admins are not admins or testers
   of the Meta app need **App Review** for `pages_messaging` before Meta delivers their messages.

## 2. Connect a Page (per workspace)

1. Create a **Page access token** for the Page (Meta Business Suite > System users, or the Graph API
   Explorer with the Page selected). A long-lived token is best; a user token does not work.
2. In SalesPilot, open **Integrations > Platform & Webhooks > Facebook Page (Messenger)**, paste the
   token and click **Connect Page**. The app asks Meta which Page the token belongs to and subscribes the
   platform app to that Page's messages.
3. Open **AI Agents**, edit the agent, tick **Facebook Messenger** under Channels and make it active.

## 3. How it behaves

- **No phone at first.** A Messenger sender has no phone number. The AI asks for the customer's mobile
  number and name, and saves them; from then on it can check orders and draft COD orders as on WhatsApp.
- **Known numbers go to a person.** If the number the customer gives already belongs to a customer in
  the CRM, the AI does not link it (anyone can type someone else's number). It hands the chat to staff.
- **24-hour window.** Meta only accepts replies within 24 hours of the customer's last message. A late
  staff reply shows Meta's refusal in the inbox.
- **Attachments** (photos, stickers, files) are not read by the AI: the inbox shows a placeholder and the
  chat waits for a person.

## 4. Smoke test

1. Connect the Page and tick Messenger on an active agent.
2. From a personal Facebook account (an app admin or tester), message the Page.
3. The conversation appears in the Unified Inbox with a Messenger badge and "No phone yet", and the AI
   replies in Messenger.
4. Give a new mobile number and name: the conversation shows the number and a new customer appears with
   the `messenger` tag.
