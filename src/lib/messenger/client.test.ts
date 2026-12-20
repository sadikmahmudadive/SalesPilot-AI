import { describe, expect, it, vi } from "vitest";

import { createMessengerClient, MessengerApiError, MESSENGER_TEXT_MAX } from "./client";

const opts = (fetchFn: unknown) => ({
  accessToken: "EAApagetoken1234567890",
  apiVersion: "v21.0",
  fetchFn: fetchFn as typeof fetch,
});

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

describe("MessengerClient", () => {
  it("sends a RESPONSE text to the PSID through /me/messages", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ recipient_id: "123", message_id: "m_abc" }));
    const res = await createMessengerClient(opts(fetchMock)).sendTextMessage("123", "Hi there");
    expect(res.messageId).toBe("m_abc");
    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit & { headers: Record<string, string> },
    ];
    expect(url).toBe("https://graph.facebook.com/v21.0/me/messages");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe("Bearer EAApagetoken1234567890");
    expect(JSON.parse(init.body as string)).toEqual({
      recipient: { id: "123" },
      messaging_type: "RESPONSE",
      message: { text: "Hi there" },
    });
  });

  it("caps the text at Meta's limit", async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok({ message_id: "m" }));
    await createMessengerClient(opts(fetchMock)).sendTextMessage("1", "x".repeat(5000));
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.message.text).toHaveLength(MESSENGER_TEXT_MAX);
  });

  it("throws a static error without Meta's text when the send is refused", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "secret detail from meta" } }),
    });
    const err = await createMessengerClient(opts(fetchMock))
      .sendTextMessage("1", "hi")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(MessengerApiError);
    expect((err as Error).message).not.toContain("secret detail");
    expect((err as MessengerApiError).status).toBe(400);
  });

  it("reads the sender name, and returns null when Meta refuses", async () => {
    const good = vi.fn().mockResolvedValue(ok({ first_name: "Rahim", last_name: "Uddin" }));
    expect(await createMessengerClient(opts(good)).getSenderName("42")).toBe("Rahim Uddin");
    const bad = vi.fn().mockResolvedValue({ ok: false, status: 403, json: async () => ({}) });
    expect(await createMessengerClient(opts(bad)).getSenderName("42")).toBeNull();
    const thrown = vi.fn().mockRejectedValue(new Error("network"));
    expect(await createMessengerClient(opts(thrown)).getSenderName("42")).toBeNull();
  });

  it("markSeen is best effort", async () => {
    const thrown = vi.fn().mockRejectedValue(new Error("network"));
    expect(await createMessengerClient(opts(thrown)).markSeen("1")).toBe(false);
  });
});
