/**
 * Unified inbox service. Server-only.
 *
 * Implements conversation listing, message history, human outbound messaging,
 * and conversation lifecycle updates (takeover, hand back to AI, resolve).
 */
import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import { ConflictError, NotFoundError } from "@/lib/errors";
import { adminDb } from "@/lib/firebase/admin";
import { writeAudit } from "@/lib/security/audit";
import type { WhatsAppClient } from "@/lib/whatsapp/client";
import { whatsappClientFor } from "@/services/whatsapp/connections";
import type { MessengerClient } from "@/lib/messenger/client";
import { messengerClientFor } from "@/services/messenger/connections";
import { listAgents } from "@/services/agents/agents";

export const WHATSAPP_NOT_CONNECTED_MESSAGE = "WhatsApp is not connected for this workspace";
export const MESSENGER_NOT_CONNECTED_MESSAGE =
  "Messenger is not connected for this workspace, or the conversation's Facebook Page was changed";
export const NUMBER_CHANGED_MESSAGE =
  "This conversation came in on a WhatsApp number that is no longer connected.";
import {
  conversationRepo,
  CONVERSATIONS,
  type ConversationDoc,
} from "@/repositories/conversations";
import { addConversationMessage, listConversationMessages } from "@/repositories/inbox-messages";
import type {
  Conversation,
  ConversationListQuery,
  InboxMessage,
  SendMessageInput,
  UpdateConversationInput,
} from "@/schemas/inbox";

export interface InboxCtx {
  organizationId: string;
  uid: string;
  name?: string;
}

const SEARCH_BATCH = 200;
const SEARCH_SCAN_LIMIT = 2000;

/**
 * Matches a conversation by part of the contact's name, or by part of the phone number however it
 * is typed: spaces, dashes and a leading `+` are ignored, and a local `01…` matches `+8801…`.
 */
export function conversationMatcher(search: string): (c: Conversation) => boolean {
  const term = search.trim().toLowerCase();
  const digits = /^[\d\s+()-]+$/.test(term) ? term.replace(/\D/g, "") : "";
  return (c) =>
    c.contactName.toLowerCase().includes(term) ||
    (digits !== "" && c.contactPhoneE164.replace(/\D/g, "").includes(digits));
}

export async function listConversations(
  ctx: InboxCtx,
  query: Partial<ConversationListQuery> = {},
): Promise<{ items: Conversation[]; nextCursor: string | null }> {
  const db = adminDb();
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);

  let q = db.collection(CONVERSATIONS).where("organizationId", "==", ctx.organizationId);

  if (query.status) {
    q = q.where("status", "==", query.status);
  }

  q = q.orderBy("lastActivityAt", "desc");

  if (query.search) {
    // Firestore cannot match inside a name or number, so a search reads the workspace's
    // conversations newest first (in batches, up to SEARCH_SCAN_LIMIT) and returns the newest
    // `limit` matches. No cursor: a search result is one page.
    const matches = conversationMatcher(query.search);
    const items: Conversation[] = [];
    let scanned = 0;
    let last: FirebaseFirestore.QueryDocumentSnapshot | null = null;
    while (items.length < limit && scanned < SEARCH_SCAN_LIMIT) {
      const page: FirebaseFirestore.QuerySnapshot = await (last ? q.startAfter(last) : q)
        .limit(SEARCH_BATCH)
        .get();
      for (const d of page.docs) {
        const c = conversationRepo.fromSnapshot(d, ctx.organizationId);
        if (c && matches(c) && items.length < limit) items.push(c);
      }
      scanned += page.docs.length;
      last = page.docs[page.docs.length - 1] ?? null;
      if (page.docs.length < SEARCH_BATCH) break;
    }
    return { items, nextCursor: null };
  }

  q = q.limit(limit + 1);

  if (query.cursor) {
    const cursorDoc = await db.collection(CONVERSATIONS).doc(query.cursor).get();
    if (cursorDoc.exists) {
      q = q.startAfter(cursorDoc);
    }
  }

  const snap = await q.get();
  const hasMore = snap.docs.length > limit;
  const docs = hasMore ? snap.docs.slice(0, limit) : snap.docs;
  const nextCursor = hasMore ? (docs[docs.length - 1]?.id ?? null) : null;

  const items: Conversation[] = docs
    .map((d) => conversationRepo.fromSnapshot(d, ctx.organizationId))
    .filter((c): c is ConversationDoc => c !== null);

  return { items, nextCursor };
}

export async function getConversation(ctx: InboxCtx, id: string): Promise<Conversation> {
  const db = adminDb();
  const doc = await db.collection(CONVERSATIONS).doc(id).get();
  const conv = conversationRepo.fromSnapshot(doc, ctx.organizationId);
  if (!conv) throw new NotFoundError("Conversation not found");
  return conv;
}

export async function listMessages(
  ctx: InboxCtx,
  conversationId: string,
  opts: { limit?: number; cursor?: string } = {},
): Promise<{ items: InboxMessage[]; nextCursor: string | null }> {
  // Ensure caller has access to this conversation
  await getConversation(ctx, conversationId);
  return listConversationMessages(ctx.organizationId, conversationId, opts);
}

export async function sendHumanMessage(
  ctx: InboxCtx,
  conversationId: string,
  input: SendMessageInput,
  deps?: {
    whatsappClient?: WhatsAppClient;
    messengerClient?: MessengerClient;
    fetchFn?: typeof fetch;
  },
): Promise<InboxMessage> {
  const conv = await getConversation(ctx, conversationId);

  let externalId: string | null = null;

  if (conv.channel === "whatsapp") {
    // Send from the number the customer wrote to (or the workspace's number for older
    // conversations). Never pretend: without a number the send is refused.
    const client =
      deps?.whatsappClient ??
      (await whatsappClientFor(ctx.organizationId, {
        phoneNumberId: conv.whatsappPhoneNumberId ?? null,
        ...(deps?.fetchFn ? { fetchFn: deps.fetchFn } : {}),
      }));
    if (!client) {
      throw new ConflictError(
        conv.whatsappPhoneNumberId && (await whatsappClientFor(ctx.organizationId))
          ? NUMBER_CHANGED_MESSAGE
          : WHATSAPP_NOT_CONNECTED_MESSAGE,
      );
    }
    const sendRes = await client.sendTextMessage(conv.contactPhoneE164, input.text);
    externalId = sendRes.messageId;
  } else if (conv.channel === "messenger") {
    // Reply from the Page the customer wrote to. Meta refuses replies 24 hours after the customer's
    // last message; that error reaches the staff member as is (nothing is stored as sent).
    const client =
      deps?.messengerClient ??
      (conv.contactExternalId
        ? await messengerClientFor(ctx.organizationId, {
            pageId: conv.messengerPageId ?? null,
            ...(deps?.fetchFn ? { fetchFn: deps.fetchFn } : {}),
          })
        : null);
    if (!client || !conv.contactExternalId) {
      throw new ConflictError(MESSENGER_NOT_CONNECTED_MESSAGE);
    }
    const sendRes = await client.sendTextMessage(conv.contactExternalId, input.text);
    externalId = sendRes.messageId;
  }

  const senderName = ctx.name?.trim() || "Staff Member";
  const now = new Date().toISOString();

  const msg = await addConversationMessage(ctx.organizationId, conversationId, {
    direction: "outbound",
    sender: "user",
    senderName,
    type: "text",
    text: input.text,
    status: "sent",
    externalId,
  });

  const db = adminDb();
  const convRef = db.collection(CONVERSATIONS).doc(conversationId);

  const patch: Record<string, unknown> = {
    lastMessage: {
      text: input.text,
      sender: "user",
      senderName,
      at: now,
    },
    lastActivityAt: now,
    unreadCount: 0,
    updatedAt: FieldValue.serverTimestamp(),
  };

  // If AI was handling or waiting, human sending a message takes control
  if (conv.status === "ai_handling" || conv.status === "needs_reply") {
    patch.status = "human_handling";
  }
  if (!conv.assignedUserId) {
    patch.assignedUserId = ctx.uid;
  }

  patch.draftReply = null;
  await convRef.update(patch);

  await writeAudit({
    organizationId: ctx.organizationId,
    actorUid: ctx.uid,
    action: "inbox.reply",
    resource: "conversations",
    resourceId: conversationId,
    after: { textLength: input.text.length, channel: conv.channel },
  });

  return msg;
}

const CHANNEL_NAMES: Readonly<Record<string, string>> = {
  whatsapp: "WhatsApp",
  messenger: "Messenger",
  instagram: "Instagram",
  email: "email",
};

/** Shown when a conversation is handed to the AI but no active agent answers on its channel. */
export function noActiveAgentMessage(channel: string): string {
  return `No active AI agent handles ${CHANNEL_NAMES[channel] ?? channel} conversations. Turn one on under AI Agents (Status: Active, with this channel ticked), then hand the conversation to the AI again.`;
}

/**
 * The agent that should answer `channel` when a conversation is handed to the AI: the one already
 * assigned if it is still active on that channel, else the workspace's active agent for the channel,
 * else null. Same pick (first active agent, most recently updated) as the inbound webhooks use.
 */
async function agentForHandover(
  ctx: InboxCtx,
  channel: string,
  currentAgentId: string | null | undefined,
): Promise<string | null> {
  const agents = await listAgents(
    { organizationId: ctx.organizationId, uid: ctx.uid },
    { limit: 20 },
  );
  const eligible = agents.items.filter(
    (a) => a.status === "active" && (a.channels as readonly string[]).includes(channel),
  );
  if (currentAgentId && eligible.some((a) => a.id === currentAgentId)) return currentAgentId;
  return eligible[0]?.id ?? null;
}

export async function updateConversation(
  ctx: InboxCtx,
  id: string,
  patch: UpdateConversationInput,
): Promise<Conversation> {
  const conv = await getConversation(ctx, id);
  const db = adminDb();
  const convRef = db.collection(CONVERSATIONS).doc(id);

  const updates: Record<string, unknown> = {
    updatedAt: FieldValue.serverTimestamp(),
  };

  let auditAction = "inbox.update";

  if (patch.status !== undefined) {
    updates.status = patch.status;
    if (patch.status === "resolved") auditAction = "inbox.resolve";
    else if (patch.status === "human_handling" && conv.status === "ai_handling") {
      auditAction = "inbox.takeover";
    } else if (patch.status === "ai_handling" && conv.status === "human_handling") {
      auditAction = "inbox.handover_ai";
    }
  }

  if (patch.assignedUserId !== undefined) {
    updates.assignedUserId = patch.assignedUserId;
  }

  if (patch.draftReply !== undefined) {
    updates.draftReply = patch.draftReply;
  }

  if (patch.assignedAgentId !== undefined) {
    updates.assignedAgentId = patch.assignedAgentId;
  } else if (patch.status === "ai_handling") {
    // "Hand to AI" must leave the conversation with an agent that will actually answer it: the inbound
    // webhooks only run the AI when an agent is assigned, otherwise the next message falls back to
    // "needs reply". Conversations that started before any agent existed have none.
    const agentId = await agentForHandover(ctx, conv.channel, conv.assignedAgentId);
    if (!agentId) throw new ConflictError(noActiveAgentMessage(conv.channel));
    if (agentId !== conv.assignedAgentId) {
      updates.assignedAgentId = agentId;
      // The old session belongs to another agent (or none): the new one starts fresh.
      updates.agentSessionId = null;
    }
  }

  await convRef.update(updates);

  await writeAudit({
    organizationId: ctx.organizationId,
    actorUid: ctx.uid,
    action: auditAction,
    resource: "conversations",
    resourceId: id,
    before: {
      status: conv.status,
      assignedUserId: conv.assignedUserId,
      assignedAgentId: conv.assignedAgentId,
    },
    after: {
      status: updates.status ?? conv.status,
      assignedUserId:
        updates.assignedUserId !== undefined ? updates.assignedUserId : conv.assignedUserId,
      assignedAgentId:
        updates.assignedAgentId !== undefined ? updates.assignedAgentId : conv.assignedAgentId,
    },
  });

  return getConversation(ctx, id);
}
