/**
 * A workspace's connected Facebook Page for Messenger. Server-only.
 *
 * MODEL (spec 2026-12-07). The platform runs ONE Meta app (the same one as WhatsApp): its app
 * secret and verify token stay in env and the shared Messenger webhook verifies with them. Each
 * workspace connects one Page by pasting a Page access token; the Page id and name come from Meta.
 *
 * OWNERSHIP. A Page belongs to at most one workspace: `messengerPages/{pageId}` holds its owner and
 * is written in the same transaction as the connection. Changing the Page moves the lock;
 * disconnecting deletes both.
 *
 * SECRETS. The token is sealed with the secret box (`ENCRYPTION_KEY`), never returned (the summary
 * has `hasAccessToken` only), never logged, and kept out of the audit row.
 */
import "server-only";

import {
  ConflictError,
  IntegrationNotConfiguredError,
  NotFoundError,
  ValidationError,
} from "@/lib/errors";
import { adminDb } from "@/lib/firebase/admin";
import { isValidIdSegment } from "@/lib/ids";
import { logger } from "@/lib/logger";
import { createMessengerClient, type MessengerClient } from "@/lib/messenger/client";
import { assertOrgCtx, type OrgCtx } from "@/lib/org-context";
import { writeAuditInTransaction } from "@/lib/security/audit";
import { isEncryptionConfigured, sealSecret, unsealSecret } from "@/lib/security/secret-box";
import { messengerConnectionRef, pageLockRef } from "@/repositories/messenger-connections";
import {
  toMessengerSummary,
  type MessengerConnectionDoc,
  type MessengerConnectionInput,
  type MessengerConnectionSummary,
} from "@/schemas/messenger-connection";
import { graphApiVersion, isPlatformWebhookReady } from "@/services/whatsapp/connections";

export const PAGE_TAKEN_MESSAGE = "This Facebook Page is connected to another workspace.";
export const PAGE_REJECTED_MESSAGE =
  "Meta did not accept this token. Paste a Page access token (not a user token) for the Page you want to connect.";
export const PAGE_SUBSCRIBE_FAILED_MESSAGE =
  "Meta did not let this platform receive the Page's messages. Create the Page token with the pages_messaging and pages_manage_metadata permissions and try again.";

const META_TIMEOUT_MS = 10_000;

export async function readMessengerConnection(
  orgId: string,
): Promise<MessengerConnectionDoc | null> {
  const snap = await messengerConnectionRef(orgId).get();
  if (!snap.exists) return null;
  const data = snap.data() as MessengerConnectionDoc;
  return data.organizationId === orgId ? data : null;
}

/** The connection's Page token. Server-only; never return or log it. */
export function pageTokenOf(doc: MessengerConnectionDoc): string {
  const parsed = JSON.parse(unsealSecret(doc.credentials)) as { accessToken?: unknown };
  if (typeof parsed.accessToken !== "string")
    throw new Error("Messenger credentials are unreadable");
  return parsed.accessToken;
}

export async function getMessengerConnection(ctx: OrgCtx): Promise<MessengerConnectionSummary> {
  assertOrgCtx(ctx, "Messenger connection");
  return toMessengerSummary(
    await readMessengerConnection(ctx.organizationId),
    isPlatformWebhookReady(),
  );
}

type PageCheck =
  { ok: true; pageId: string; pageName: string | null } | { ok: false; status: number | null };

/**
 * Which Page the token belongs to: a Page access token answers `/me` with the Page itself. Any HTTP
 * error, timeout or malformed id is `ok: false`; Meta's error body is never passed on.
 */
async function checkPageToken(accessToken: string, fetchFn: typeof fetch): Promise<PageCheck> {
  try {
    const res = await fetchFn(`https://graph.facebook.com/${graphApiVersion()}/me?fields=id,name`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(META_TIMEOUT_MS),
    });
    if (!res.ok) return { ok: false, status: res.status };
    const data = (await res.json()) as Record<string, unknown>;
    const id = data.id;
    if (typeof id !== "string" || !/^\d{5,30}$/.test(id)) return { ok: false, status: res.status };
    const name = typeof data.name === "string" ? data.name.trim().slice(0, 120) || null : null;
    return { ok: true, pageId: id, pageName: name };
  } catch {
    return { ok: false, status: null };
  }
}

/** Subscribes the token's app to the Page's `messages` webhook. Idempotent at Meta. */
async function subscribePage(
  pageId: string,
  accessToken: string,
  fetchFn: typeof fetch,
): Promise<{ ok: boolean; status: number | null }> {
  try {
    const res = await fetchFn(
      `https://graph.facebook.com/${graphApiVersion()}/${encodeURIComponent(pageId)}/subscribed_apps?subscribed_fields=messages,message_deliveries`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(META_TIMEOUT_MS),
      },
    );
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: null };
  }
}

/**
 * Creates or updates the workspace's Page. A new token is VERIFIED with Meta first: the Page id
 * comes from Meta (`/me` with that token), so a workspace can only claim a Page it holds a token
 * for. The platform app is then subscribed to the Page so its messages reach the shared webhook.
 * Without a new token only `enabled` changes.
 */
export async function saveMessengerConnection(
  ctx: OrgCtx,
  input: MessengerConnectionInput,
  deps: { fetchFn?: typeof fetch } = {},
): Promise<MessengerConnectionSummary> {
  assertOrgCtx(ctx, "Messenger connection");
  if (!isEncryptionConfigured()) throw new IntegrationNotConfiguredError("encryption");
  const orgId = ctx.organizationId;
  const fetchFn = deps.fetchFn ?? fetch;

  const before = await readMessengerConnection(orgId);
  if (!before && input.accessToken === undefined) {
    throw new ValidationError([{ path: "accessToken", message: "Enter the Page access token" }]);
  }

  let verified: Extract<PageCheck, { ok: true }> | null = null;
  if (input.accessToken !== undefined) {
    const check = await checkPageToken(input.accessToken, fetchFn);
    if (!check.ok) {
      logger.warn("messenger.connection.save_rejected", {
        organizationId: orgId,
        status: check.status,
      });
      throw new ValidationError(
        [{ path: "accessToken", message: PAGE_REJECTED_MESSAGE }],
        PAGE_REJECTED_MESSAGE,
      );
    }
    const owner: unknown = (await pageLockRef(check.pageId).get()).get("organizationId");
    if (owner !== undefined && owner !== orgId) throw new ConflictError(PAGE_TAKEN_MESSAGE);
    const subscribed = await subscribePage(check.pageId, input.accessToken, fetchFn);
    if (!subscribed.ok) {
      logger.warn("messenger.connection.subscribe_failed", {
        organizationId: orgId,
        pageId: check.pageId,
        status: subscribed.status,
      });
      throw new ValidationError(
        [{ path: "accessToken", message: PAGE_SUBSCRIBE_FAILED_MESSAGE }],
        PAGE_SUBSCRIBE_FAILED_MESSAGE,
      );
    }
    verified = check;
  }

  const ref = messengerConnectionRef(orgId);
  const saved = await adminDb().runTransaction(async (tx) => {
    const newLock = verified ? pageLockRef(verified.pageId) : null;
    const [snap, lockSnap] = await Promise.all([tx.get(ref), newLock ? tx.get(newLock) : null]);
    const existing = snap.exists ? (snap.data() as MessengerConnectionDoc) : null;
    if (existing && existing.organizationId !== orgId) throw new NotFoundError();
    // What Meta verified must still be what is stored (no concurrent save in between).
    if ((existing?.updatedAt ?? null) !== (before?.updatedAt ?? null)) {
      throw new ConflictError("The Messenger connection changed while saving. Try again.");
    }
    if (!existing && !verified) throw new NotFoundError();
    const owner: unknown = lockSnap?.exists ? lockSnap.get("organizationId") : undefined;
    if (owner !== undefined && owner !== orgId) throw new ConflictError(PAGE_TAKEN_MESSAGE);

    const now = new Date().toISOString();
    const pageId = verified ? verified.pageId : existing!.pageId;
    const doc: MessengerConnectionDoc = {
      organizationId: orgId,
      pageId,
      pageName: verified ? verified.pageName : (existing?.pageName ?? null),
      credentials: verified
        ? sealSecret(JSON.stringify({ accessToken: input.accessToken }))
        : existing!.credentials,
      enabled: input.enabled,
      lastTestedAt: verified ? now : (existing?.lastTestedAt ?? null),
      lastTestResult: verified ? "ok" : (existing?.lastTestResult ?? null),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    if (existing && existing.pageId !== pageId) tx.delete(pageLockRef(existing.pageId));
    if (newLock) tx.set(newLock, { organizationId: orgId });
    tx.set(ref, doc);
    writeAuditInTransaction(tx, {
      organizationId: orgId,
      actorUid: ctx.uid,
      action: "messenger.connection.save",
      resource: "messengerConnection",
      resourceId: orgId,
      after: { pageId: doc.pageId, enabled: doc.enabled, tokenChanged: verified !== null },
    });
    return doc;
  });

  return toMessengerSummary(saved, isPlatformWebhookReady());
}

/**
 * Re-checks the stored token with Meta and records the outcome. A token that now answers for a
 * different Page is a failure. Never throws for a Meta or network failure.
 */
export async function testMessengerConnection(
  ctx: OrgCtx,
  deps: { fetchFn?: typeof fetch } = {},
): Promise<MessengerConnectionSummary> {
  assertOrgCtx(ctx, "Messenger connection");
  if (!isEncryptionConfigured()) throw new IntegrationNotConfiguredError("encryption");
  const doc = await readMessengerConnection(ctx.organizationId);
  if (!doc) throw new NotFoundError();

  const check = await checkPageToken(pageTokenOf(doc), deps.fetchFn ?? fetch);
  const good = check.ok && check.pageId === doc.pageId;
  if (!good) {
    logger.warn("messenger.connection.test_failed", {
      organizationId: ctx.organizationId,
      pageId: doc.pageId,
      status: check.ok ? null : check.status,
    });
  }

  const ref = messengerConnectionRef(ctx.organizationId);
  const current = await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const now = snap.data() as MessengerConnectionDoc;
    if (now.organizationId !== ctx.organizationId) return null;
    if (now.updatedAt !== doc.updatedAt || now.pageId !== doc.pageId) return now;
    const at = new Date().toISOString();
    const patch: Partial<MessengerConnectionDoc> =
      good && check.ok
        ? { lastTestResult: "ok", lastTestedAt: at, pageName: check.pageName }
        : { lastTestResult: "failed", lastTestedAt: at };
    tx.update(ref, patch);
    return { ...now, ...patch };
  });
  return toMessengerSummary(current, isPlatformWebhookReady());
}

export async function disconnectMessenger(ctx: OrgCtx): Promise<void> {
  assertOrgCtx(ctx, "Messenger connection");
  const ref = messengerConnectionRef(ctx.organizationId);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const doc = snap.data() as MessengerConnectionDoc;
    if (doc.organizationId !== ctx.organizationId) return;
    const lock = pageLockRef(doc.pageId);
    const lockSnap = await tx.get(lock);
    if (lockSnap.exists && lockSnap.get("organizationId") === ctx.organizationId) tx.delete(lock);
    tx.delete(ref);
    writeAuditInTransaction(tx, {
      organizationId: ctx.organizationId,
      actorUid: ctx.uid,
      action: "messenger.connection.delete",
      resource: "messengerConnection",
      resourceId: ctx.organizationId,
    });
  });
}

// ---- routing and sending --------------------------------------------------------------------

/** The workspace whose ENABLED connection holds `pageId`'s lock, or null (dropped). */
export async function resolveMessengerOrg(pageId: string | undefined): Promise<string | null> {
  if (!pageId || !isValidIdSegment(pageId)) return null;
  const lock = await pageLockRef(pageId).get();
  if (!lock.exists) {
    logger.warn("messenger.webhook.unknown_page", { pageId });
    return null;
  }
  const orgId: unknown = lock.get("organizationId");
  if (typeof orgId !== "string" || !isValidIdSegment(orgId)) return null;
  const doc = await readMessengerConnection(orgId);
  if (doc && doc.enabled && doc.pageId === pageId) return orgId;
  logger.warn("messenger.webhook.page_disabled", { pageId });
  return null;
}

/**
 * The client that sends for `orgId`'s Page, or null (not connected, disabled, or — with `pageId` —
 * the conversation came in on a Page the workspace no longer has).
 */
export async function messengerClientFor(
  orgId: string,
  deps: { fetchFn?: typeof fetch; pageId?: string | null } = {},
): Promise<MessengerClient | null> {
  const doc = await readMessengerConnection(orgId);
  if (!doc || !doc.enabled) return null;
  if (deps.pageId && deps.pageId !== doc.pageId) return null;
  return createMessengerClient({
    accessToken: pageTokenOf(doc),
    apiVersion: graphApiVersion(),
    ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
  });
}
