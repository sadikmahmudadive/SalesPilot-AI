# Going live: production checklist

What the code now does for production, and what only the project owner can do. Work through
section 2 in order; each step links to its detailed guide.

## 1. Done in code (2026-12-07)

- **Webhooks fail closed.** Courier, voice and inbound automation webhooks reject every call unless a
  secret is configured and matches (constant-time compare). Before this, an account or rule without a
  secret accepted unauthenticated calls, so anyone who knew an account id could mark orders delivered.
- **Mock providers off in production.** The mock payment gateway, courier and voice providers, the
  mock checkout page and its simulate endpoint refuse to run in a production build unless
  `ENABLE_MOCK_INTEGRATIONS=true` (staging only).
- **Automations run on schedule.** The daily cron (`/api/cron/orders/expire`) now also runs the
  automation sweep after the order sweep.
- **Webhook time limits.** WhatsApp and Messenger webhooks have `maxDuration = 60` (the AI reply runs
  inside the call).
- **Bounded lists.** The audit log and automation run history are sorted and limited in the query
  instead of loading every row.
- **Indexes.** `firestore.indexes.json` now covers voice calls, voice/courier accounts, audit logs and
  automation runs (87 definitions).
- **Health check.** `GET /api/health` answers `{"status":"ok"}` when Firestore is reachable, `503`
  otherwise. Point an uptime monitor at it.
- **Dependencies.** `npm audit fix` applied: no critical advisories left. The remaining high ones are
  in the Firebase client SDK's gRPC transport (Node-only code path; the browser bundle does not use
  it) and wait for a Firebase release.

## 2. Only you can do these

1. **Deploy the Firestore indexes and rules** to `salespilot-ai-9b1cd` (DONE 2026-12-07: all 87
   indexes READY; redo this after any change to `firestore.indexes.json` or `firestore.rules`)
   ([setup/firebase.md](setup/firebase.md), section 4). On 2026-12-07 the live project was missing 19
   of the indexes in the file plus the new ones, which breaks the orders list, inbox, voice calls,
   integration lists and the dashboard's order cards. Wait until every index shows `READY`.
   ```
   npx firebase deploy --only firestore:indexes,firestore:rules --project salespilot-ai-9b1cd
   ```
2. **Vercel environment variables** ([setup/vercel.md](setup/vercel.md), section 3): the Firebase
   service account, `ENCRYPTION_KEY` (required; never change it afterwards), `CRON_SECRET`,
   `OPENAI_API_KEY`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, Cloudinary. Do not set
   `ENABLE_MOCK_INTEGRATIONS` or any emulator variable on Production.
3. **Rate-limit TTL policy** ([setup/firebase.md](setup/firebase.md), section 5), so the rate-limit
   collection does not grow forever.
4. **Every webhook needs its secret.** Set one on each courier account, voice account and inbound
   automation rule, and the same value in the provider's dashboard. Without it, webhooks are refused.
5. **Meta**: WhatsApp ([setup/whatsapp.md](setup/whatsapp.md)) and Messenger
   ([setup/messenger.md](setup/messenger.md)) webhooks on the platform app; App Review for
   `pages_messaging` and business verification before other businesses' Pages and numbers work.
6. **Payment gateways**: run one real low-value payment per gateway in its sandbox, then live
   ([setup/sslcommerz.md](setup/sslcommerz.md), [aamarpay](setup/aamarpay.md),
   [uddoktapay](setup/uddoktapay.md)).
7. **Couriers**: book and cancel one test parcel per courier.
8. **Cron frequency**: Vercel Hobby runs the cron once a day. For 10-minute stock-hold releases and
   timely automations, call `/api/cron/orders/expire` from an external scheduler with
   `Authorization: Bearer <CRON_SECRET>` ([setup/vercel.md](setup/vercel.md), section 6).
9. **Uptime monitor** on `https://<domain>/api/health`.
10. **Smoke test on the live domain** ([setup/firebase.md](setup/firebase.md), section 6): register,
    add a product and stock, create and confirm an order, send a WhatsApp and a Messenger message.

## 3. Known limits (not blockers for a small launch)

- **Analytics** reads every document of eight collections per request. Fine for a small shop; slow
  and costly past tens of thousands of orders or messages.
- **The AI reply runs inside the webhook call.** A slow model reply delays Meta's 200; redeliveries
  are de-duplicated, so no double replies, but a queue would be sturdier at volume.
- **No error tracking service** (for example Sentry). Errors go to Vercel's function logs only.
- **No browser end-to-end tests.** Screens were spot-checked by hand on 2026-12-07; create and edit
  flows were not exercised against the live project.
