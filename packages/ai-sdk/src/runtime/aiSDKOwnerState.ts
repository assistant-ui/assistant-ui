import type { UIMessage } from "@ai-sdk/react";
import type {
  MessageStatus,
  RespondToToolApprovalOptions,
} from "@assistant-ui/core";
import type { JoinStrategy } from "@assistant-ui/core/react";
import { isToolUIPart } from "ai";
import { hasUnknownOutcome } from "../utils/unknownToolOutcome";

export const NO_CANCELLED_MESSAGE_IDS: ReadonlySet<string> = new Set();

export const NO_TOOL_MESSAGE_PROJECTION = Object.freeze({
  approvalIds: Object.freeze(new Set<string>()),
  statusMessageIds: Object.freeze(new Set<string>()),
  unknownOutcomeMessageIds: Object.freeze(new Set<string>()),
});

const NO_TOOL_APPROVAL_RESPONSES: ReadonlyMap<
  string,
  RespondToToolApprovalOptions
> = new Map();

/**
 * A host answer is deliberately kept out of the `useChat` messages, so nothing
 * in the chat records it. Held in runtime state it would die with the runtime,
 * and a runtime mounted again over the same chat would show the request open
 * and take a second answer. Keyed on the chat instead, the answer lives as
 * long as the chat it belongs to, and is collected with it.
 */
type OwnedApproval = {
  response: RespondToToolApprovalOptions;
};

type ChatRuntimeState = {
  approvals: Map<string, OwnedApproval>;
  failedReplies: WeakMap<UIMessage, MessageStatus>;
  cancelledMessageIds: ReadonlySet<string>;
  cancelledToolCallIds: Set<string>;
};

const chatRuntimeStates = new WeakMap<object, ChatRuntimeState>();

export const getChatRuntimeState = (owner: object | undefined) => {
  if (owner === undefined) return undefined;
  let state = chatRuntimeStates.get(owner);
  if (state === undefined) {
    state = {
      approvals: new Map(),
      failedReplies: new WeakMap(),
      cancelledMessageIds: NO_CANCELLED_MESSAGE_IDS,
      cancelledToolCallIds: new Set(),
    };
    chatRuntimeStates.set(owner, state);
  }
  return state;
};

export const toApprovalResponses = (
  owned: ReadonlyMap<string, OwnedApproval> | undefined,
): ReadonlyMap<string, RespondToToolApprovalOptions> =>
  owned && owned.size > 0
    ? new Map([...owned].map(([id, entry]) => [id, entry.response]))
    : NO_TOOL_APPROVAL_RESPONSES;

/**
 * The answers live on the owner, but each mounted runtime renders them from
 * its own state, so a write has to be announced: the runtime that performed it
 * may already be unmounted (a rollback resolving after a remount), and another
 * runtime may be mounted over the same owner.
 */
const chatRuntimeListeners = new WeakMap<object, Set<() => void>>();

export const subscribeToChatRuntimeState = (
  owner: object,
  listener: () => void,
) => {
  const listeners = chatRuntimeListeners.get(owner) ?? new Set();
  chatRuntimeListeners.set(owner, listeners);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const notifyChatRuntimeState = (owner: object) => {
  for (const listener of [...(chatRuntimeListeners.get(owner) ?? [])]) {
    listener();
  }
};

export const getToolMessageProjection = <UI_MESSAGE extends UIMessage>(
  messages: readonly UI_MESSAGE[],
  hostApprovalIds: ReadonlySet<string>,
  joinStrategy: JoinStrategy | undefined,
  isRunning: boolean,
) => {
  const approvalIds = new Set<string>();
  const statusMessageIds = new Set<string>();
  const unknownOutcomeMessageIds = new Set<string>();
  let interrupted = false;
  const lastIndex = messages.length - 1;
  let lastAssistant: UI_MESSAGE | undefined;
  let hasSupersededApproval = false;
  let previousWasVoice = false;

  const flush = () => {
    const hasOpenToolPart =
      lastAssistant === messages[lastIndex] &&
      lastAssistant?.parts?.some((part) => {
        if (
          typeof part?.type !== "string" ||
          !isToolUIPart(part) ||
          part.state === "output-available" ||
          part.state === "output-error" ||
          part.state === "output-denied"
        )
          return false;

        const approval = (
          part as {
            approval?: {
              resolution?: unknown;
              descriptor?: unknown;
            };
          }
        ).approval;
        const resolution =
          approval?.resolution ??
          (approval?.descriptor as { resolution?: unknown } | undefined)
            ?.resolution;
        return resolution !== "cancelled" && resolution !== "expired";
      });
    if (
      lastAssistant &&
      hasSupersededApproval &&
      !hasOpenToolPart &&
      !(isRunning && lastAssistant === messages[lastIndex])
    ) {
      statusMessageIds.add(lastAssistant.id);
    }
    if (interrupted && lastAssistant)
      unknownOutcomeMessageIds.add(lastAssistant.id);
    interrupted = false;
    lastAssistant = undefined;
    hasSupersededApproval = false;
    previousWasVoice = false;
  };

  for (let index = 0; index < messages.length; index++) {
    const message = messages[index]!;
    if (message.role !== "assistant") {
      flush();
    } else {
      const isVoice =
        (message.metadata as { modality?: unknown } | undefined)?.modality ===
        "voice";
      if (isVoice || previousWasVoice || joinStrategy === "none") flush();
      lastAssistant = message;
      previousWasVoice = isVoice;
    }

    for (const part of message.parts ?? []) {
      if (typeof part?.type !== "string" || !isToolUIPart(part)) continue;
      if (hasUnknownOutcome(part)) interrupted = true;
      if (part.state !== "approval-requested") continue;

      const approval = part.approval;
      if (!approval) continue;

      const approvalId = approval.id;
      if (hostApprovalIds.has(approvalId)) continue;

      const resolution =
        (approval as { resolution?: unknown }).resolution ??
        (approval.descriptor as { resolution?: unknown } | null | undefined)
          ?.resolution;
      if (resolution === "cancelled" || resolution === "expired") continue;

      if (index !== lastIndex) {
        approvalIds.add(approvalId);
        if (message.role === "assistant") hasSupersededApproval = true;
      }
    }
  }
  flush();

  if (
    approvalIds.size === 0 &&
    statusMessageIds.size === 0 &&
    unknownOutcomeMessageIds.size === 0
  )
    return NO_TOOL_MESSAGE_PROJECTION;

  return { approvalIds, statusMessageIds, unknownOutcomeMessageIds };
};
