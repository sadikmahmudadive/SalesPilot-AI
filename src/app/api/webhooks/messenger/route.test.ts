import { createHmac } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { processMessengerWebhook } from "@/services/inbox/messenger-webhook-handler";

import { GET, POST } from "./route";

const VERIFY = "verify_token_abc";
const SECRET = "app_secret_xyz";

vi.mock("@/config/env", () => ({
  getServerEnv: () => ({ WHATSAPP_VERIFY_TOKEN: VERIFY, WHATSAPP_APP_SECRET: SECRET }),
}));
vi.mock("@/services/inbox/messenger-webhook-handler", () => ({
  processMessengerWebhook: vi
    .fn()
    .mockResolvedValue({ processedMessages: 1, processedStatuses: 0 }),
}));

const sign = (body: string) => `sha256=${createHmac("sha256", SECRET).update(body).digest("hex")}`;
const post = (body: string, signature: string | null) =>
  POST(
    new Request("http://localhost/api/webhooks/messenger", {
      method: "POST",
      body,
      headers: signature ? { "x-hub-signature-256": signature } : {},
    }),
  );

describe("Messenger webhook route", () => {
  beforeEach(() => vi.clearAllMocks());

  it("answers Meta's challenge only with the verify token", async () => {
    const ok = await GET(
      new Request(
        `http://localhost/api/webhooks/messenger?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=42`,
      ),
    );
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe("42");
    const bad = await GET(
      new Request(
        "http://localhost/api/webhooks/messenger?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=42",
      ),
    );
    expect(bad.status).toBe(403);
  });

  it("rejects unsigned or wrongly signed bodies without processing them", async () => {
    const body = JSON.stringify({ object: "page", entry: [] });
    expect((await post(body, null)).status).toBe(401);
    expect((await post(body, sign("other"))).status).toBe(401);
    expect(processMessengerWebhook).not.toHaveBeenCalled();
  });

  it("processes a signed payload and answers 200 even when processing fails", async () => {
    const body = JSON.stringify({ object: "page", entry: [] });
    expect((await post(body, sign(body))).status).toBe(200);
    expect(processMessengerWebhook).toHaveBeenCalledWith({ object: "page", entry: [] });

    vi.mocked(processMessengerWebhook).mockRejectedValueOnce(new Error("boom"));
    expect((await post(body, sign(body))).status).toBe(200);
  });

  it("answers 400 to a signed body that is not JSON", async () => {
    expect((await post("not json", sign("not json"))).status).toBe(400);
  });
});
