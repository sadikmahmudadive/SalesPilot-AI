/**
 * The live Messenger path end to end through `processMessengerWebhook` with a scripted provider:
 * PSID-keyed conversations without a phone, binding a NEW customer's phone through
 * `save_customer_info`, refusing to bind a phone that already belongs to a customer, and the
 * non-AI paths (no agent, attachments, echoes, redeliveries).
 */
import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createMockProvider, type MockStep } from "@/lib/ai/mock-provider";
import { adminDb } from "@/lib/firebase/admin";
import type { MessengerClient } from "@/lib/messenger/client";
import type { MessengerWebhookPayload } from "@/lib/messenger/types";
import { agentInputSchema } from "@/schemas/agent";
import { customerInputSchema } from "@/schemas/customer";
import { createAgent, updateAgent } from "@/services/agents/agents";
import { createCustomer } from "@/services/crm/customers";

import {
  ATTACHMENT_PLACEHOLDER,
  findMessengerConversation,
  processMessengerWebhook,
} from "./messenger-webhook-handler";

const db = () => adminDb();
const ORG = `org-${randomUUID()}`;
const ctx = { organizationId: ORG, uid: "uid-seed" };
const PAGE_ID = "5550001112223";
let agentId: string;

const text = (t: string): MockStep => ({
  text: t,
  toolCalls: [],
  usage: { inputTokens: 1, outputTokens: 1 },
  stopReason: "end",
});
const toolCall = (name: string, args: unknown): MockStep => ({
  text: "",
  toolCalls: [{ id: `call-${randomUUID()}`, name, argumentsJson: JSON.stringify(args) }],
  usage: { inputTokens: 1, outputTokens: 1 },
  stopReason: "tool_calls",
});

let counter = 0;
const newPsid = () => `${7000000000 + ++counter}${String(Date.now()).slice(-5)}`;
const newPhone = () => `01715${String(100000 + Math.floor(Math.random() * 899999))}`;
const e164 = (local: string) => `+880${local.slice(1)}`;

function event(psid: string, message: Record<string, unknown>): MessengerWebhookPayload {
  return {
    object: "page",
    entry: [
      {
        id: PAGE_ID,
        time: Date.now(),
        messaging: [
          {
            sender: { id: psid },
            recipient: { id: PAGE_ID },
            timestamp: Date.now(),
            message: { mid: `m_${randomUUID()}`, ...message },
          },
        ],
      },
    ],
  };
}
const textEvent = (psid: string, body: string) => event(psid, { text: body });

function fakeClient() {
  const sent: Array<{ to: string; text: string }> = [];
  const client: MessengerClient = {
    sendTextMessage: async (to, t) => {
      sent.push({ to, text: t });
      return { messageId: `m_out_${randomUUID()}` };
    },
    markSeen: async () => true,
    getSenderName: async () => "Nusrat Jahan",
  };
  return { client, sent };
}

function depsWith(steps: MockStep[]) {
  const { client, sent } = fakeClient();
  return {
    sent,
    deps: {
      messengerClient: client,
      engineDeps: { provider: createMockProvider(steps) },
      resolveOrgId: async (pageId: string | undefined) => (pageId === PAGE_ID ? ORG : null),
    },
  };
}

const customerByPhone = async (phoneE164: string) =>
  (
    await db()
      .collection("customers")
      .where("organizationId", "==", ORG)
      .where("phoneE164", "==", phoneE164)
      .get()
  ).docs[0];

beforeAll(async () => {
  await db().collection("organizations").doc(ORG).set({ name: "Messenger Shop", ownerUid: "u1" });
  const agent = await createAgent(
    ctx,
    agentInputSchema.parse({
      name: "Messenger sales",
      role: "order_management",
      status: "active",
      channels: ["test", "messenger"],
      tools: ["save_customer_info", "lookup_customer"],
    }),
  );
  agentId = agent.id;
});

afterAll(async () => {
  for (const col of [
    "conversations",
    "customers",
    "customerPhones",
    "agentSessions",
    "whatsappInbound",
  ]) {
    const snap = await db().collection(col).where("organizationId", "==", ORG).get();
    await Promise.all(snap.docs.map((d) => db().recursiveDelete(d.ref)));
  }
  await db().collection("organizations").doc(ORG).delete();
});

describe("Messenger webhook", () => {
  it("creates a PSID conversation without a phone, assigns the Messenger agent and replies to the PSID", async () => {
    const psid = newPsid();
    const { deps, sent } = depsWith([text("Hi! What can I get you?")]);

    const res = await processMessengerWebhook(textEvent(psid, "hello"), deps);

    expect(res.processedMessages).toBe(1);
    const conv = await findMessengerConversation(ORG, psid);
    expect(conv).toMatchObject({
      channel: "messenger",
      contactPhoneE164: "",
      contactExternalId: psid,
      messengerPageId: PAGE_ID,
      contactName: "Nusrat Jahan",
      customerId: null,
      assignedAgentId: agentId,
      status: "ai_handling",
    });
    expect(sent).toEqual([{ to: psid, text: "Hi! What can I get you?" }]);
    const msgs = await db().collection("conversations").doc(conv!.id).collection("messages").get();
    expect(msgs.docs.map((d) => d.get("direction")).sort()).toEqual(["inbound", "outbound"]);
  });

  it("binds a NEW customer's phone through save_customer_info, then phone tools work", async () => {
    const psid = newPsid();
    const phone = newPhone();
    const { deps } = depsWith([
      // Before binding, a phone lookup is denied (no contact phone on Messenger yet).
      toolCall("lookup_customer", { phone }),
      toolCall("save_customer_info", { phone, fullName: "Nusrat Jahan" }),
      // Same turn, after the bind: the lookup is allowed now.
      toolCall("lookup_customer", { phone }),
      text("Thanks, saved."),
    ]);

    await processMessengerWebhook(textEvent(psid, `my number is ${phone}`), deps);

    const customer = await customerByPhone(e164(phone));
    expect(customer).toBeDefined();
    expect(customer!.get("tags")).toContain("messenger");
    expect(customer!.get("leadSource")).toBe("messenger");
    const conv = await findMessengerConversation(ORG, psid);
    expect(conv).toMatchObject({ contactPhoneE164: e164(phone), customerId: customer!.id });

    const session = await db().collection("agentSessions").doc(conv!.agentSessionId!).get();
    const results = (
      await session.ref.collection("messages").orderBy("createdAt").get()
    ).docs.flatMap(
      (d) =>
        (d.get("toolCalls") ?? []) as Array<{
          name: string;
          outcome?: string;
          resultSummary?: string;
        }>,
    );
    const lookups = results.filter((r) => r.name === "lookup_customer");
    expect(lookups).toHaveLength(2);
    expect(JSON.stringify(lookups[0])).toContain("denied");
    expect(JSON.stringify(lookups[1])).not.toContain("denied");
  });

  it("refuses to bind a phone that already belongs to a customer, and changes nothing", async () => {
    const phone = newPhone();
    const existing = await createCustomer(
      ctx,
      customerInputSchema.parse({ fullName: "Real Owner", phone, address: "Dhanmondi 27" }),
    );
    const psid = newPsid();
    const { deps } = depsWith([
      toolCall("save_customer_info", { phone, fullName: "Impostor", address: "Elsewhere" }),
      text("A team member will help you."),
    ]);

    await processMessengerWebhook(textEvent(psid, `I am ${phone}`), deps);

    const conv = await findMessengerConversation(ORG, psid);
    expect(conv).toMatchObject({ contactPhoneE164: "", customerId: null });
    const after = (await db().collection("customers").doc(existing.id).get()).data()!;
    expect(after.fullName).toBe("Real Owner");
    expect(after.address).toBe("Dhanmondi 27");
  });

  it("an attachment is stored as a placeholder and handed to a person, without the AI", async () => {
    const psid = newPsid();
    const { deps, sent } = depsWith([]);
    await processMessengerWebhook(event(psid, { attachments: [{ type: "image" }] }), deps);
    const conv = await findMessengerConversation(ORG, psid);
    expect(conv).toMatchObject({ status: "needs_reply", unreadCount: 1 });
    expect(conv!.lastMessage?.text).toBe(ATTACHMENT_PLACEHOLDER);
    expect(sent).toEqual([]);
  });

  it("ignores echoes, unknown Pages and redeliveries", async () => {
    const psid = newPsid();
    const { deps, sent } = depsWith([text("once")]);
    expect(
      (await processMessengerWebhook(event(psid, { text: "x", is_echo: true }), deps))
        .processedMessages,
    ).toBe(0);

    const unknown = textEvent(psid, "hi");
    unknown.entry![0]!.id = "9999999999";
    expect((await processMessengerWebhook(unknown, deps)).processedMessages).toBe(0);

    const payload = textEvent(psid, "hi");
    await processMessengerWebhook(payload, deps);
    await processMessengerWebhook(payload, deps);
    expect(sent).toHaveLength(1);
  });

  it("without an active Messenger agent the conversation waits for a person", async () => {
    await updateAgent(ctx, agentId, { status: "inactive" });
    try {
      const psid = newPsid();
      const { deps, sent } = depsWith([]);
      await processMessengerWebhook(textEvent(psid, "hello"), deps);
      const conv = await findMessengerConversation(ORG, psid);
      expect(conv).toMatchObject({ status: "needs_reply", assignedAgentId: null });
      expect(sent).toEqual([]);
    } finally {
      await updateAgent(ctx, agentId, { status: "active" });
    }
  });
});
