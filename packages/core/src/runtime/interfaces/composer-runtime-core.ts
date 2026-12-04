import type { MessageRole } from "../../types/message";
import type { QuoteInfo } from "../../types/quote";
import type { Attachment, CreateAttachment } from "../../types/attachment";
import type { Unsubscribe } from "../../types/unsubscribe";
import type { AssistantError } from "../../types/error";
import type { RunConfig } from "../../types/message";
import type { DictationAdapter } from "../../adapters/speech";
import type { QueueItemState } from "../queue/queue-item";
import type { QueuePlacement } from "../queue/external-thread-queue-adapter";

export type AttachmentAddErrorReason =
  | "no-adapter"
  | "not-accepted"
  | "adapter-error";

export type AttachmentAddErrorEvent = {
  readonly reason: AttachmentAddErrorReason;
  readonly message: string;
  readonly attachmentId?: string;
  readonly error?: Error;
};

/**
 * What wrote the composer text: `user` for typing, dictation, and other input
 * the user authored, `recall` for input history, `send` for the clear when the
 * draft goes into the thread as a message, `return` for a send's text coming back to the draft
 * after it failed or its run was cancelled, `reset` for `reset()`, and
 * `external` for every other write, including `setText` without an origin.
 */
export type ComposerTextOrigin =
  | "user"
  | "recall"
  | "send"
  | "return"
  | "reset"
  | "external";

export type ComposerSetTextOptions = {
  readonly origin?: ComposerTextOrigin;
};

export type ComposerRuntimeEventPayload = {
  /**
   * Fired after a send with the size of what went out. The composer state is
   * already cleared when it fires, so the counts are only available here.
   */
  send: {
    readonly chars: number;
    readonly attachments: number;
  };
  /**
   * @deprecated State-derivable. Observe `state.attachments` via `subscribe` +
   * `getState` instead. Kept for backward compatibility.
   */
  attachmentAdd: { readonly contentType?: string | undefined };
  attachmentAddError: AttachmentAddErrorEvent & {
    readonly contentType?: string | undefined;
  };
  /**
   * Fired once per write that changed the text, in write order, after the
   * write's state notification has reached every subscriber. `text` is the text that write left, even when
   * a listener has written again since.
   */
  textChange: {
    readonly text: string;
    readonly origin: ComposerTextOrigin;
  };
};

export type ComposerRuntimeEventType = keyof ComposerRuntimeEventPayload;

export type ComposerRuntimeEventCallback<E extends ComposerRuntimeEventType> = (
  payload: ComposerRuntimeEventPayload[E],
) => void;

export type DictationState = {
  readonly status: DictationAdapter.Status;
  readonly transcript?: string;
  readonly inputDisabled?: boolean;
};

export type DictationEnd = {
  readonly reason: Extract<
    DictationAdapter.Status,
    { type: "ended" }
  >["reason"];
  readonly error?: AssistantError;
};

/**
 * A message the user sent that the thread does not show as one of its own
 * yet, because its attachments are still being prepared or the runtime has
 * not shown it since taking it. A send that cannot be delivered takes its
 * content back into the draft, so a submission is always in flight.
 */
export type ComposerSubmission = {
  readonly id: string;
  readonly role: MessageRole;
  readonly text: string;
  readonly quote: QuoteInfo | undefined;
  readonly attachments: readonly Attachment[];
};

export type SendOptions = {
  startRun?: boolean;
  /** Process this message next; only meaningful with the `queue` capability. */
  steer?: boolean;
};

export type ComposerRuntimeCore = Readonly<{
  isEditing: boolean;

  canCancel: boolean;
  canSend: boolean;
  isEmpty: boolean;

  attachments: readonly Attachment[];
  attachmentAccept: string;

  addAttachment: (fileOrAttachment: File | CreateAttachment) => Promise<void>;
  removeAttachment: (attachmentId: string, index?: number) => Promise<void>;

  text: string;
  setText: (value: string, options?: ComposerSetTextOptions) => void;

  role: MessageRole;
  setRole: (role: MessageRole) => void;

  runConfig: RunConfig;
  setRunConfig: (runConfig: RunConfig) => void;

  quote: QuoteInfo | undefined;
  setQuote: (quote: QuoteInfo | undefined) => void;

  reset: () => Promise<void>;
  clearAttachments: () => Promise<void>;

  send: (options?: SendOptions) => void;
  cancel: () => void;

  /** The message this composer sent while its attachments are prepared. */
  submission?: ComposerSubmission | undefined;
  /** Messages this composer handed to the runtime that the thread does not show yet. */
  inTransit?: readonly ComposerSubmission[] | undefined;

  queue: readonly QueueItemState[];
  moveQueueItem: (queueItemId: string, placement: QueuePlacement) => void;
  removeQueueItem: (queueItemId: string) => void;

  dictation: DictationState | undefined;
  /** How the last dictation session ended; cleared when the next one starts. */
  lastDictationEnd?: DictationEnd | undefined;
  startDictation: () => void;
  stopDictation: () => void;

  subscribe: (callback: () => void) => Unsubscribe;

  /**
   * For state-derivable transitions, prefer `subscribe` + `getState`. This channel is the
   * escape hatch for transient occurrences not represented in state.
   *
   * @deprecated Experimental since 2024-10-12. Not scheduled for removal; the API may change in any release.
   */
  unstable_on: <E extends ComposerRuntimeEventType>(
    event: E,
    callback: ComposerRuntimeEventCallback<E>,
  ) => Unsubscribe;
}>;

export type ThreadComposerRuntimeCore = ComposerRuntimeCore;

export type EditComposerRuntimeCore = ComposerRuntimeCore &
  Readonly<{
    parentId: string | null;
    sourceId: string | null;
  }>;
