/**
 * Agent tool contracts. Pure (types and constants only), so tools, the registry and the engine
 * can all import it.
 *
 * Outcomes carry STATIC messages only: a failure never echoes the model's arguments or any
 * internal data (the message goes back to the model, and prompt-injected text must not be able
 * to round-trip through it).
 */
import type { ZodType } from "zod";

import type { Agent, AgentChannel, ToolName } from "@/schemas/agent";

export interface ToolContext {
  /** Server-derived. Every read a tool does is scoped to this organization. */
  organizationId: string;
  agent: Agent;
  sessionId: string;
  channel: AgentChannel;
  actorUid: string;
  /**
   * LIVE channels only: the conversing customer's phone in E.164, set by the channel layer from
   * the verified sender (never from model output). The customer tools act only on this number on
   * live channels; a missing or different number is `denied`. Ignored on the test channel.
   */
  contactPhoneE164?: string;
  /**
   * LIVE channels only: the inbox conversation this turn belongs to (set by the channel layer,
   * never from model output). The order tools find "the open draft" by conversation, so a draft
   * made in one customer message can be confirmed in the next even if the agent session rolled
   * over. Absent on the test channel (drafts there are matched by `sessionId`).
   */
  conversationId?: string;
  /**
   * Identifies the current turn (`{sessionId}:{turnIndex}`), set by the engine. Tool idempotency
   * keys are per turn: a retry inside one turn replays, a later message is a new request.
   * Absent in direct tool calls (tests): the key then falls back to `sessionId`.
   */
  turnId?: string;
  /**
   * Marks the session as escalated to a human (status + reason). Provided by the session layer
   * (the engine wires it); `escalate_to_human` calls it on live channels only, and fails closed
   * (`failed`) when it is absent. Never called on the test channel.
   */
  escalateSession?: (sessionId: string, reason: string) => Promise<void>;
  /**
   * MESSENGER ONLY, and only while the conversation has no phone (set by the engine from the
   * channel layer). Binds a phone that `save_customer_info` just created a customer for to the
   * conversation; afterwards `contactPhoneE164` is that phone and this is removed. Absent
   * everywhere else, so no other channel can change its contact.
   */
  bindContact?: (phoneE164: string, customerId: string) => Promise<void>;
}

/**
 * Channels whose tool calls really write. Explicit and closed: any channel not listed here is
 * treated as a dry run, so a new or unexpected channel value can never write by accident.
 */
export const LIVE_CHANNELS: ReadonlySet<AgentChannel> = new Set<AgentChannel>([
  "whatsapp",
  "messenger",
  "voice",
]);

export const isLiveChannel = (channel: AgentChannel): boolean => LIVE_CHANNELS.has(channel);

/** What a write tool WOULD have done (test channel): returned instead of writing. */
export interface DryRunAction {
  kind:
    | "create_customer"
    | "update_customer"
    | "escalate"
    | "create_order"
    | "update_order"
    | "confirm_order"
    | "send_payment_link";
  fields: Record<string, unknown>;
}

export type ToolFailureCode = "not_found" | "denied" | "invalid" | "failed";

export type ToolOutcome<O> =
  | { ok: true; data: O; dryRunAction?: DryRunAction }
  | { ok: false; code: ToolFailureCode; message: string };

export const TOOL_MESSAGES: Readonly<Record<ToolFailureCode, string>> = {
  not_found: "That product isn't available.",
  denied: "That tool isn't available to this agent.",
  invalid: "The request to the tool was invalid.",
  failed: "The tool failed. Offer to connect the customer with a person.",
};

/** A failed outcome with the static message of `code` (or an explicit static `message`). */
export function toolFailure(
  code: ToolFailureCode,
  message: string = TOOL_MESSAGES[code],
): { ok: false; code: ToolFailureCode; message: string } {
  return { ok: false, code, message };
}

export interface AgentTool<I, O> {
  name: ToolName;
  /** Written for the model: when to call the tool and what it returns. */
  description: string;
  /** Zod input schema; converted to a strict JSON schema for the provider. No records/tuples. */
  input: ZodType<I>;
  /** Parsed over the tool's data before it is returned (strips anything not declared). */
  output: ZodType<O>;
  /** True when the tool changes data on live channels. */
  writes: boolean;
  run(ctx: ToolContext, input: I): Promise<ToolOutcome<O>>;
}

/** Erases the argument/result types so tools of different shapes fit one registry. */
export function defineTool<I, O>(tool: AgentTool<I, O>): AgentTool<unknown, unknown> {
  return tool as unknown as AgentTool<unknown, unknown>;
}
