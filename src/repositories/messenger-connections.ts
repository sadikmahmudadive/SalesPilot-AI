/**
 * Document references for per-workspace Facebook Pages (Messenger). Server-only.
 *
 *   messengerConnections/{orgId}   one connected Page per workspace (sealed Page token)
 *   messengerPages/{pageId}        { organizationId }: the Page's single owner, and the webhook's
 *                                  one-read routing lookup
 *
 * Both are server-only (the Firestore rules' catch-all denies all client access).
 */
import "server-only";

import type { DocumentReference } from "firebase-admin/firestore";

import { ValidationError } from "@/lib/errors";
import { adminDb } from "@/lib/firebase/admin";
import { isValidIdSegment } from "@/lib/ids";

export const MESSENGER_CONNECTIONS = "messengerConnections";
export const MESSENGER_PAGES = "messengerPages";

function assertSegment(value: string, path: string): void {
  if (!isValidIdSegment(value)) throw new ValidationError([{ path, message: "Invalid id" }]);
}

export function messengerConnectionRef(orgId: string): DocumentReference {
  assertSegment(orgId, "organizationId");
  return adminDb().collection(MESSENGER_CONNECTIONS).doc(orgId);
}

export function pageLockRef(pageId: string): DocumentReference {
  assertSegment(pageId, "pageId");
  return adminDb().collection(MESSENGER_PAGES).doc(pageId);
}
