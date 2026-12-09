/**
 * The workspace's connected Facebook Page for Messenger (owner / admin).
 *
 * GET    -> 200 MessengerConnectionSummary (never the access token)
 * PUT    messengerConnectionInputSchema -> 200 summary; 400 when Meta rejects the token; 409 when
 *        another workspace owns the Page; 503 when ENCRYPTION_KEY is not configured
 * DELETE -> 204 (disconnects: removes the connection and frees the Page)
 */
import { withApi } from "@/lib/api/handler";
import { messengerConnectionInputSchema } from "@/schemas/messenger-connection";
import {
  disconnectMessenger,
  getMessengerConnection,
  saveMessengerConnection,
} from "@/services/messenger/connections";

export const dynamic = "force-dynamic";

export const GET = withApi(
  {
    permission: "integrations:manage",
    rateLimit: { name: "integrations.messenger.read", limit: 60, windowSec: 60 },
  },
  async ({ organizationId, uid }) => getMessengerConnection({ organizationId, uid }),
);

export const PUT = withApi(
  {
    permission: "integrations:manage",
    schema: messengerConnectionInputSchema,
    rateLimit: { name: "integrations.messenger.save", limit: 20, windowSec: 60 },
  },
  async ({ organizationId, uid, body }) => saveMessengerConnection({ organizationId, uid }, body),
);

export const DELETE = withApi(
  {
    permission: "integrations:manage",
    rateLimit: { name: "integrations.messenger.delete", limit: 10, windowSec: 60 },
  },
  async ({ organizationId, uid }) => {
    await disconnectMessenger({ organizationId, uid });
    return new Response(null, { status: 204 });
  },
);
