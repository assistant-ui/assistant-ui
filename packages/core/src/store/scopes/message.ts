import type { ThreadMessage } from "../../types/message";
import type { RunConfig } from "../../types/message";
import type { SpeechState } from "../../runtime/interfaces/thread-runtime-core";
import type { MessageRuntime } from "../../runtime/api/message-runtime";
import type { ComposerSubmission } from "../../runtime/interfaces/composer-runtime-core";
import type { ComposerMethods, ComposerState } from "./composer";
import type { PartMethods, PartState } from "./part";
import type { AttachmentMethods } from "./attachment";
import type { MessageRunState } from "../../runtime/utils/run-state";

export type MessageState = ThreadMessage & {
  readonly parentId: string | null;
  readonly isLast: boolean;
  readonly branchNumber: number;
  readonly branchCount: number;
  /**
   * To enable text-to-speech, provide a `SpeechSynthesisAdapter` to the runtime.
   *
   * @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release.
   *
   * @example
   * ```ts
   * import { WebSpeechSynthesisAdapter } from "@assistant-ui/react";
   * import { useChatRuntime } from "@assistant-ui/ai-sdk";
   *
   * const runtime = useChatRuntime({
   *   adapters: {
   *     speech: new WebSpeechSynthesisAdapter(),
   *   },
   * });
   */
  readonly speech: SpeechState | undefined;
  readonly composer: ComposerState;
  readonly parts: readonly PartState[];
  readonly isCopied: boolean;
  readonly isHovering: boolean;
  /** The position of this message in the thread (0 for first message) */
  readonly index: number;
  /**
   * Set while this row is a message the composer sent that the thread does
   * not show as one of its own yet. Its attachments live here rather than on
   * `attachments`, which only ever holds the ones a thread message was
   * delivered with.
   */
  readonly submission?: ComposerSubmission | undefined;
  /**
   * Set when Assistant Cloud reports that another tab or session drove this
   * reply's run. An active run reads `in-progress`. An expired run reads
   * `stale` only for an empty reply.
   *
   * @deprecated For the latest reply, use `s.thread.runState`. A local run takes precedence over a stale reply. With no local run, an empty stale last reply reads `interrupted` on the thread. This field remains available for individual messages in `@assistant-ui/react` 0.16.
   */
  readonly runState?: MessageRunState | undefined;
};

export type MessageMethods = {
  /**
   * Get the current state of the message.
   */
  getState(): MessageState;
  composer(): ComposerMethods;
  delete(): void | Promise<void>;
  reload(config?: { runConfig?: RunConfig }): void;
  /** @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release. */
  speak(): void;
  /** @deprecated Experimental since 2024-09-01. Not scheduled for removal; the API may change in any release. */
  stopSpeaking(): void;
  submitFeedback(feedback: {
    type: "positive" | "negative";
    comment?: string;
  }): void;
  switchToBranch(options: {
    position?: "previous" | "next";
    branchId?: string;
  }): void;
  getCopyText(): string;
  part(selector: { index: number } | { toolCallId: string }): PartMethods;
  attachment(selector: { index: number } | { id: string }): AttachmentMethods;
  setIsCopied(value: boolean): void;
  setIsHovering(value: boolean): void;
  __internal_getRuntime?(): MessageRuntime;
};

export type MessageMeta = {
  source: "thread";
  query: { type: "id"; id: string } | { type: "index"; index: number };
};

export type MessageEvents = {
  /** The user asked for this assistant message to be generated again. */
  "message.reload": { threadId: string; messageId: string };
  /** The user moved to another branch at this message. */
  "message.branchSwitched": { threadId: string; messageId: string };
  /** The user copied this message. */
  "message.copied": { threadId: string; messageId: string };
  /** Speech synthesis started for this message. */
  "message.speak": { threadId: string; messageId: string };
  /** This message entered an error status. */
  "message.error": { threadId: string; messageId: string; reason: "error" };
};

export type MessageClientSchema = {
  methods: MessageMethods;
  meta: MessageMeta;
  events: MessageEvents;
};
