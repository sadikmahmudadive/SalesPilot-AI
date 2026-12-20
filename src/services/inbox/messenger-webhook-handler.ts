/**
 * Messenger webhook event processor. Server-only.
 *
 * Page messages land in the unified inbox as `channel: "messenger"` conversations, identified by
 * the sender's Page-scoped id (PSID, `contactExternalId`). A Messenger sender has no phone: the
 * conversation starts without one (`contactPhoneE164: ""`) and without a customer. The AI gets
 * a `bindContact` hook so `save_customer_info` can attach a NEW customer's phone to the
 * conversation (spec 2026-12-07); until then the phone-scoped tools are denied.
 *
 * Echoes (the Page's own sends) are ignored. A message without text (photo, sticker, file) is
 * stored as a placeholder and handed to a person. Redeliveries are de-duplicated like WhatsApp's.
 */
import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import { getChatProvider } from "@/lib/ai/openai-provider";
import { adminDb } from "@/lib/firebase/admin";
import { logger } from "@/lib/logger";
import type { MessengerClient } from "@/lib/messenger/client";
import type { MessengerMessagingEvent, MessengerWebhookPayload } from "@/lib/messenger/types";
import {
  CONVERSATIONS,
  conversationRepo,
  type ConversationDoc,
} from "@/repositories/conversations";
import {
  addConversationMessage,
  updateMessageStatusByExternalId,
} from "@/repositories/inbox-messages";
import { sessionRepo } from "@/repositories/agent-sessions";
import { agentRepo } from "@/repositories/agents";
import { listAgents } from "@/services/agents/agents";
import { runAgentTurn, type EngineDeps } from "@/services/agents/engine";
import { createSession, findReusableSession } from "@/services/agents/sessions";
import { messengerClientFor, resolveMessengerOrg } from "@/services/messenger/connections";

import { claimInbound } from "./webhook-handler";

export interface MessengerWebhookDeps {
  /** Test seam: one client for every workspace. */
  messengerClient?: MessengerClient;
  fetchFn?: typeof fetch;
  engineDeps?: EngineDeps;
  resolveOrgId?: (pageId: string | undefined) => Promise<string | null>;
}

const ACTOR = "system:messenger";
const FALLBACK_NAME = "Messenger Customer";
export const ATTACHMENT_PLACEHOLDER =
  "[The customer sent an attachment. Open Messenger to view it.]";

/** PSIDs and Page ids are numeric strings. */
const isMetaId = (v: unknown): v is string => typeof v === "string" && /^\d{5,30}$/.test(v);

export async function findMessengerConversation(
  orgId: string,
  psid: string,
): Promise<ConversationDoc | null> {
  const snap = await adminDb()
    .collection(CONVERSATIONS)
    .where("organizationId", "==", orgId)
    .where("channel", "==", "messenger")
    .where("contactExternalId", "==", psid)
    .limit(1)
    .get();
  const doc = snap.docs[0];
  return doc ? conversationRepo.fromSnapshot(doc, orgId) : null;
}

async function activeMessengerAgentId(orgId: string): Promise<string | null> {
  try {
    const agents = await listAgents({ organizationId: orgId, uid: ACTOR }, { limit: 20 });
    return (
      agents.items.find((a) => a.status === "active" && a.channels.includes("messenger"))?.id ??
      null
    );
  } catch {
    return null;
  }
}

/**
 * Attaches a phone and its (just created) customer to a Messenger conversation that has none.
 * Refuses when the conversation already has a different phone: the binding happens once.
 */
export async function bindMessengerContact(
  orgId: string,
  conversationId: string,
  phoneE164: string,
  customerId: string,
): Promise<void> {
  const ref = adminDb().collection(CONVERSATIONS).doc(conversationId);
  await adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.get("organizationId") !== orgId) {
      throw new Error("Conversation not found");
    }
    if (snap.get("channel") !== "messenger") throw new Error("Not a Messenger conversation");
    const current: unknown = snap.get("contactPhoneE164");
    if (typeof current === "string" && current !== "" && current !== phoneE164) {
      throw new Error("Conversation already has a phone");
    }
    const name: unknown = snap.get("contactName");
    tx.update(ref, {
      contactPhoneE164: phoneE164,
      customerId,
      searchLower: `${typeof name === "string" ? name : ""} ${phoneE164}`.toLowerCase(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

async function setNeedsReply(convId: string, extra: Record<string, unknown> = {}): Promise<void> {
  await adminDb()
    .collection(CONVERSATIONS)
    .doc(convId)
    .update({ status: "needs_reply", updatedAt: FieldValue.serverTimestamp(), ...extra });
}

async function handleMessage(
  orgId: string,
  pageId: string,
  event: MessengerMessagingEvent,
  client: MessengerClient | null,
  deps: MessengerWebhookDeps,
): Promise<boolean> {
  const message = event.message;
  const psid = event.sender?.id;
  if (!message || message.is_echo || !isMetaId(psid) || typeof message.mid !== "string") {
    return false;
  }
  const text = typeof message.text === "string" ? message.text.trim().slice(0, 4096) : "";
  const hasAttachment = Array.isArray(message.attachments) && message.attachments.length > 0;
  if (!text && !hasAttachment) return false;
  if (!(await claimInbound(orgId, `messenger:${message.mid}`))) return false;

  const storedText = text || ATTACHMENT_PLACEHOLDER;
  const now = new Date().toISOString();

  let conv = await findMessengerConversation(orgId, psid);
  if (!conv) {
    const contactName = (await client?.getSenderName(psid)) ?? FALLBACK_NAME;
    const agentId = await activeMessengerAgentId(orgId);
    conv = await conversationRepo.create(orgId, {
      channel: "messenger",
      contactPhoneE164: "",
      contactExternalId: psid,
      messengerPageId: pageId,
      contactName,
      customerId: null,
      assignedAgentId: agentId,
      agentSessionId: null,
      assignedUserId: null,
      status: agentId ? "ai_handling" : "needs_reply",
      unreadCount: 0,
      lastMessage: { text: storedText, sender: "customer", senderName: contactName, at: now },
      lastActivityAt: now,
      searchLower: contactName.toLowerCase(),
    });
  } else if (conv.messengerPageId !== pageId) {
    await adminDb().collection(CONVERSATIONS).doc(conv.id).update({ messengerPageId: pageId });
    conv = { ...conv, messengerPageId: pageId };
  }

  await addConversationMessage(orgId, conv.id, {
    id: `messenger_${message.mid.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 200)}`,
    direction: "inbound",
    sender: "customer",
    senderName: conv.contactName,
    type: "text",
    text: storedText,
    status: "received",
    externalId: message.mid,
  });

  void client?.markSeen(psid);

  const humanUpdate = {
    unreadCount: FieldValue.increment(1),
    lastMessage: { text: storedText, sender: "customer", senderName: conv.contactName, at: now },
    lastActivityAt: now,
  };

  // The AI answers text only, and only with a Page to reply from.
  if (!(client && text && conv.status === "ai_handling" && conv.assignedAgentId)) {
    await setNeedsReply(conv.id, humanUpdate);
    return true;
  }

  const convId = conv.id;
  try {
    const agentId = conv.assignedAgentId;
    const agentCtx = { organizationId: orgId, uid: ACTOR };
    let session = await findReusableSession(agentCtx, conv.agentSessionId, agentId);
    if (!session) {
      session = await createSession(agentCtx, agentId, "messenger");
      await adminDb()
        .collection(CONVERSATIONS)
        .doc(convId)
        .update({ agentSessionId: session.id, updatedAt: FieldValue.serverTimestamp() });
    }

    let replyText = "";
    const phone = conv.contactPhoneE164 || undefined;
    await runAgentTurn(deps.engineDeps ?? { provider: getChatProvider() }, {
      ctx: agentCtx,
      sessionId: session.id,
      userText: text,
      ...(phone ? { contactPhoneE164: phone } : {}),
      conversationId: convId,
      ...(phone
        ? {}
        : {
            bindContact: (phoneE164: string, customerId: string) =>
              bindMessengerContact(orgId, convId, phoneE164, customerId),
          }),
      emit: (e) => {
        if (e.type === "text_delta") replyText += e.text;
      },
    });

    const after = await sessionRepo.get(orgId, session.id);
    if (after?.status === "escalated") {
      await setNeedsReply(convId, { agentSessionId: null });
    }

    const reply = replyText.trim();
    if (reply) {
      const assignedAgent = await agentRepo.get(orgId, agentId);
      if (assignedAgent?.replyMode === "draft") {
        await setNeedsReply(convId, {
          ...humanUpdate,
          draftReply: reply,
        });
      } else {
        const sent = await client.sendTextMessage(psid, reply);
        await addConversationMessage(orgId, convId, {
          direction: "outbound",
          sender: "agent",
          senderName: "AI Assistant",
          type: "text",
          text: reply,
          status: "sent",
          externalId: sent.messageId || null,
        });
        const at = new Date().toISOString();
        await adminDb()
          .collection(CONVERSATIONS)
          .doc(convId)
          .update({
            draftReply: null,
            lastMessage: { text: reply, sender: "agent", senderName: "AI Assistant", at },
            lastActivityAt: at,
            updatedAt: FieldValue.serverTimestamp(),
          });
      }
    }
  } catch (err) {
    logger.warn("messenger.webhook.ai_failed", {
      organizationId: orgId,
      error: err instanceof Error ? err.name : "unknown",
    });
    await setNeedsReply(convId, humanUpdate);
  }
  return true;
}

export async function processMessengerWebhook(
  payload: MessengerWebhookPayload,
  deps: MessengerWebhookDeps = {},
): Promise<{ processedMessages: number; processedStatuses: number }> {
  let processedMessages = 0;
  let processedStatuses = 0;
  if (payload.object !== "page" || !Array.isArray(payload.entry)) {
    return { processedMessages, processedStatuses };
  }
  const resolveOrg = deps.resolveOrgId ?? resolveMessengerOrg;

  for (const entry of payload.entry) {
    if (!Array.isArray(entry.messaging) || !isMetaId(entry.id)) continue;
    const pageId = entry.id;

    for (const event of entry.messaging) {
      if (Array.isArray(event.delivery?.mids)) {
        for (const mid of event.delivery.mids) {
          if (
            typeof mid === "string" &&
            (await updateMessageStatusByExternalId(mid, "delivered"))
          ) {
            processedStatuses++;
          }
        }
      }
    }

    const messages = entry.messaging.filter((e) => e.message && !e.message.is_echo);
    if (messages.length === 0) continue;
    const orgId = await resolveOrg(pageId);
    if (!orgId) continue;

    let client: MessengerClient | null = deps.messengerClient ?? null;
    if (!client) {
      try {
        client = await messengerClientFor(orgId, {
          pageId,
          ...(deps.fetchFn ? { fetchFn: deps.fetchFn } : {}),
        });
      } catch (err) {
        // An unreadable token must not drop the messages: they are stored for a person.
        logger.warn("messenger.webhook.client_unavailable", {
          organizationId: orgId,
          error: err instanceof Error ? err.name : "unknown",
        });
        client = null;
      }
    }

    for (const event of messages) {
      if (await handleMessage(orgId, pageId, event, client, deps)) processedMessages++;
    }
  }

  return { processedMessages, processedStatuses };
}
