/**
 * GET /api/health -> 200 { status: "ok" } when the app can reach Firestore, else 503
 * { status: "degraded" }. For uptime monitors: no session, no details, nothing cached.
 * Rate-limited per IP so it cannot be used to hammer Firestore.
 */
import { clientIp } from "@/lib/api/client-ip";
import { adminDb } from "@/lib/firebase/admin";
import { logger } from "@/lib/logger";
import { assertRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

export async function GET(req: Request): Promise<Response> {
  try {
    await assertRateLimit(`health:${clientIp(req)}`, { limit: 30, windowSec: 60 });
  } catch {
    return Response.json({ status: "rate_limited" }, { status: 429, headers });
  }
  try {
    // A single-document read: proves credentials and connectivity without touching tenant data.
    await adminDb().collection("_health").doc("ping").get();
    return Response.json({ status: "ok" }, { headers });
  } catch (err) {
    logger.error("health.firestore_unreachable", {
      error: err instanceof Error ? err.name : "unknown",
    });
    return Response.json({ status: "degraded" }, { status: 503, headers });
  }
}
