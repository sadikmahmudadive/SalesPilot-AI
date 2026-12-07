import { randomUUID } from "node:crypto";

import { afterAll, describe, expect, it, vi } from "vitest";

import { ConflictError, ValidationError } from "@/lib/errors";
import { adminDb } from "@/lib/firebase/admin";
import { unsealSecret } from "@/lib/security/secret-box";

import {
  PAGE_REJECTED_MESSAGE,
  PAGE_SUBSCRIBE_FAILED_MESSAGE,
  disconnectMessenger,
  getMessengerConnection,
  messengerClientFor,
  resolveMessengerOrg,
  saveMessengerConnection,
  testMessengerConnection,
} from "./connections";

vi.stubEnv("ENCRYPTION_KEY", Buffer.alloc(32, 9).toString("base64"));

const db = () => adminDb();
const orgs: string[] = [];
const pages: string[] = [];
const newCtx = () => {
  const organizationId = `org-${randomUUID()}`;
  orgs.push(organizationId);
  return { organizationId, uid: "uid-owner" };
};
let counter = 700000;
const newPage = () => {
  const id = String(++counter) + String(Date.now()).slice(-6);
  pages.push(id);
  return id;
};

interface MetaOpts {
  /** token -> page the token belongs to */
  tokens: Record<string, { id: string; name: string }>;
  subscribeOk?: boolean;
}

/** Fake Graph API: `/me` answers with the token's Page; `subscribed_apps` succeeds by default. */
function fakeMeta({ tokens, subscribeOk = true }: MetaOpts) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const auth = new Headers(init?.headers).get("authorization") ?? "";
    const page = tokens[auth.replace(/^Bearer /, "")];
    const json = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });
    if (!page) return json(401, { error: { message: "bad token" } });
    if (url.includes("/me?")) return json(200, page);
    if (url.includes("/subscribed_apps")) {
      return subscribeOk ? json(200, { success: true }) : json(403, { error: {} });
    }
    return json(404, {});
  }) as unknown as typeof fetch;
}

const TOKEN_A = "EAAPageTokenA-0123456789abcdef";
const TOKEN_B = "EAAPageTokenB-0123456789abcdef";

afterAll(async () => {
  for (const orgId of orgs) await db().collection("messengerConnections").doc(orgId).delete();
  for (const p of pages) await db().collection("messengerPages").doc(p).delete();
});

describe("messenger connections", () => {
  it("connects the Page the token belongs to, seals the token and claims the Page", async () => {
    const ctx = newCtx();
    const pageId = newPage();
    const meta = fakeMeta({ tokens: { [TOKEN_A]: { id: pageId, name: "Rahim Fashion" } } });

    const summary = await saveMessengerConnection(
      ctx,
      { accessToken: TOKEN_A, enabled: true },
      { fetchFn: meta },
    );

    expect(summary).toMatchObject({
      connected: true,
      pageId,
      pageName: "Rahim Fashion",
      enabled: true,
      hasAccessToken: true,
      lastTestResult: "ok",
      webhookUrl: "/api/webhooks/messenger",
    });
    expect(JSON.stringify(summary)).not.toContain(TOKEN_A);
    const stored = (
      await db().collection("messengerConnections").doc(ctx.organizationId).get()
    ).data()!;
    expect(JSON.stringify(stored)).not.toContain(TOKEN_A);
    expect(JSON.parse(unsealSecret(stored.credentials)).accessToken).toBe(TOKEN_A);
    expect((await db().collection("messengerPages").doc(pageId).get()).data()).toEqual({
      organizationId: ctx.organizationId,
    });
    expect(await resolveMessengerOrg(pageId)).toBe(ctx.organizationId);
    expect(await messengerClientFor(ctx.organizationId)).not.toBeNull();
    expect(await messengerClientFor(ctx.organizationId, { pageId: "999999999" })).toBeNull();
  });

  it("rejects a token Meta does not accept, and a first save without a token", async () => {
    const ctx = newCtx();
    const meta = fakeMeta({ tokens: {} });
    await expect(
      saveMessengerConnection(ctx, { accessToken: TOKEN_A, enabled: true }, { fetchFn: meta }),
    ).rejects.toMatchObject({ message: PAGE_REJECTED_MESSAGE });
    await expect(saveMessengerConnection(ctx, { enabled: true })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect((await getMessengerConnection(ctx)).connected).toBe(false);
  });

  it("refuses when Meta does not let the app subscribe to the Page", async () => {
    const ctx = newCtx();
    const pageId = newPage();
    const meta = fakeMeta({ tokens: { [TOKEN_A]: { id: pageId, name: "P" } }, subscribeOk: false });
    await expect(
      saveMessengerConnection(ctx, { accessToken: TOKEN_A, enabled: true }, { fetchFn: meta }),
    ).rejects.toMatchObject({ message: PAGE_SUBSCRIBE_FAILED_MESSAGE });
    expect((await db().collection("messengerPages").doc(pageId).get()).exists).toBe(false);
  });

  it("never lets a second workspace take a connected Page", async () => {
    const a = newCtx();
    const b = newCtx();
    const pageId = newPage();
    const meta = fakeMeta({
      tokens: { [TOKEN_A]: { id: pageId, name: "P" }, [TOKEN_B]: { id: pageId, name: "P" } },
    });
    await saveMessengerConnection(a, { accessToken: TOKEN_A, enabled: true }, { fetchFn: meta });
    await expect(
      saveMessengerConnection(b, { accessToken: TOKEN_B, enabled: true }, { fetchFn: meta }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(await resolveMessengerOrg(pageId)).toBe(a.organizationId);
  });

  it("disabling stops routing and sending; replacing the Page moves the lock; disconnect frees it", async () => {
    const ctx = newCtx();
    const first = newPage();
    const second = newPage();
    const meta = fakeMeta({
      tokens: { [TOKEN_A]: { id: first, name: "One" }, [TOKEN_B]: { id: second, name: "Two" } },
    });
    await saveMessengerConnection(ctx, { accessToken: TOKEN_A, enabled: true }, { fetchFn: meta });

    const off = await saveMessengerConnection(ctx, { enabled: false });
    expect(off.enabled).toBe(false);
    expect(await resolveMessengerOrg(first)).toBeNull();
    expect(await messengerClientFor(ctx.organizationId)).toBeNull();

    const moved = await saveMessengerConnection(
      ctx,
      { accessToken: TOKEN_B, enabled: true },
      { fetchFn: meta },
    );
    expect(moved.pageId).toBe(second);
    expect((await db().collection("messengerPages").doc(first).get()).exists).toBe(false);
    expect(await resolveMessengerOrg(second)).toBe(ctx.organizationId);

    await disconnectMessenger(ctx);
    expect((await db().collection("messengerPages").doc(second).get()).exists).toBe(false);
    expect((await getMessengerConnection(ctx)).connected).toBe(false);
    expect(await resolveMessengerOrg(second)).toBeNull();
  });

  it("test records failure when the token stops working or answers for another Page", async () => {
    const ctx = newCtx();
    const pageId = newPage();
    await saveMessengerConnection(
      ctx,
      { accessToken: TOKEN_A, enabled: true },
      { fetchFn: fakeMeta({ tokens: { [TOKEN_A]: { id: pageId, name: "P" } } }) },
    );
    const ok = await testMessengerConnection(ctx, {
      fetchFn: fakeMeta({ tokens: { [TOKEN_A]: { id: pageId, name: "Renamed" } } }),
    });
    expect(ok).toMatchObject({ lastTestResult: "ok", pageName: "Renamed" });
    const other = await testMessengerConnection(ctx, {
      fetchFn: fakeMeta({ tokens: { [TOKEN_A]: { id: "123456789", name: "X" } } }),
    });
    expect(other.lastTestResult).toBe("failed");
    const dead = await testMessengerConnection(ctx, { fetchFn: fakeMeta({ tokens: {} }) });
    expect(dead.lastTestResult).toBe("failed");
  });

  it("ignores unknown or malformed Page ids", async () => {
    expect(await resolveMessengerOrg(undefined)).toBeNull();
    expect(await resolveMessengerOrg("../x")).toBeNull();
    expect(await resolveMessengerOrg(newPage())).toBeNull();
  });
});
