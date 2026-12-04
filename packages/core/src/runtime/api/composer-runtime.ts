import { shallowEqual } from "@assistant-ui/store/client";
import type { Attachment, CreateAttachment } from "../../types/attachment";
import type { MessageRole } from "../../types/message";
import type { QuoteInfo } from "../../types/quote";
import type { Unsubscribe } from "../../types/unsubscribe";
import type { RunConfig } from "../../types/message";
import type { QueueItemState } from "../queue/queue-item";
import type { QueuePlacement } from "../queue/external-thread-queue-adapter";
import {
  LazyMemoizeSubject,
  EventSubscriptionSubject,
} from "../../subscribable/subscribable";
import {
  ShallowMemoizeSubject,
  SKIP_UPDATE,
} from "../../subscribable/subscribable";
import type {
  ComposerRuntimeEventCallback,
  ComposerRuntimeEventType,
  ComposerSetTextOptions,
  ComposerSubmission,
  DictationEnd,
  DictationState,
  EditComposerRuntimeCore,
  SendOptions,
  ThreadComposerRuntimeCore,
} from "../interfaces/composer-runtime-core";
import type {
  ThreadComposerRuntimeCoreBinding,
  EditComposerRuntimeCoreBinding,
  ComposerRuntimeCoreBinding,
} from "./bindings";
import type { ComposerRuntimePath } from "./paths";

import {
  type AttachmentRuntime,
  EditComposerAttachmentRuntimeImpl,
  ThreadComposerAttachmentRuntimeImpl,
} from "./attachment-runtime";

export type {
  ThreadComposerRuntimeCoreBinding,
  EditComposerRuntimeCoreBinding,
  ComposerRuntimeCoreBinding,
};

type BaseComposerState = {
  /**
   * Whether the composer can cancel the current run. `true` when the runtime
   * supports cancel and a run is in flight, not merely when cancel is a
   * capability.
   */
  readonly canCancel: boolean;
  readonly canSend: boolean;
  readonly isEditing: boolean;
  readonly isEmpty: boolean;

  readonly text: string;
  readonly role: MessageRole;
  readonly attachments: readonly Attachment[];
  readonly runConfig: RunConfig;

  readonly attachmentAccept: string;

  /**
   * The current state of dictation.
   * Undefined when dictation is not active.
   */
  readonly dictation: DictationState | undefined;

  /**
   * How the last dictation session ended, with the adapter's error when it
   * failed. Undefined before the first session ends and while a new one runs.
   */
  readonly lastDictationEnd?: DictationEnd | undefined;

  /**
   * The currently quoted text, if any.
   * Undefined when no quote is set.
   */
  readonly quote: QuoteInfo | undefined;

  /** Messages waiting to be processed. Empty unless the `queue` capability is set. */
  readonly queue: readonly QueueItemState[];

  /**
   * The message this composer sent while its attachments are prepared.
   * Undefined once the runtime has taken it.
   */
  readonly submission?: ComposerSubmission | undefined;

  /**
   * Messages this composer handed to the runtime that the thread does not
   * show yet, oldest first. The thread keeps rendering each one until the
   * runtime shows the message it became.
   */
  readonly inTransit?: readonly ComposerSubmission[] | undefined;
};

export type ThreadComposerState = BaseComposerState & {
  readonly type: "thread";
};

export type EditComposerState = BaseComposerState & {
  readonly type: "edit";
  readonly parentId: string | null;
  readonly sourceId: string | null;
};

export type ComposerRuntimeState = ThreadComposerState | EditComposerState;

/**
 * @deprecated Use `ComposerRuntimeState`. From `@assistant-ui/react` 0.16, `ComposerState` names the composer state read through `useAuiState`.
 */
export type ComposerState = ComposerRuntimeState;

const EMPTY_ARRAY = Object.freeze([]);
const EMPTY_OBJECT = Object.freeze({});
const getThreadComposerState = (
  runtime: ThreadComposerRuntimeCore | undefined,
): ThreadComposerState => {
  return Object.freeze({
    type: "thread",

    isEditing: runtime?.isEditing ?? false,
    canCancel: runtime?.canCancel ?? false,
    canSend: runtime?.canSend ?? false,
    isEmpty: runtime?.isEmpty ?? true,

    attachments: runtime?.attachments ?? EMPTY_ARRAY,
    text: runtime?.text ?? "",
    role: runtime?.role ?? "user",
    runConfig: runtime?.runConfig ?? EMPTY_OBJECT,
    attachmentAccept: runtime?.attachmentAccept ?? "",
    dictation: runtime?.dictation,
    lastDictationEnd: runtime?.lastDictationEnd,
    quote: runtime?.quote,
    queue: runtime?.queue ?? EMPTY_ARRAY,
    submission: runtime?.submission,
    inTransit: runtime?.inTransit ?? EMPTY_ARRAY,

    value: runtime?.text ?? "",
  });
};

const getEditComposerState = (
  runtime: EditComposerRuntimeCore | undefined,
): EditComposerState => {
  return Object.freeze({
    type: "edit",

    isEditing: runtime?.isEditing ?? false,
    canCancel: runtime?.canCancel ?? false,
    canSend: runtime?.canSend ?? false,
    isEmpty: runtime?.isEmpty ?? true,

    text: runtime?.text ?? "",
    role: runtime?.role ?? "user",
    attachments: runtime?.attachments ?? EMPTY_ARRAY,
    runConfig: runtime?.runConfig ?? EMPTY_OBJECT,
    attachmentAccept: runtime?.attachmentAccept ?? "",
    dictation: runtime?.dictation,
    lastDictationEnd: runtime?.lastDictationEnd,
    quote: runtime?.quote,
    queue: runtime?.queue ?? EMPTY_ARRAY,
    submission: runtime?.submission,
    inTransit: runtime?.inTransit ?? EMPTY_ARRAY,

    parentId: runtime?.parentId ?? null,
    sourceId: runtime?.sourceId ?? null,

    value: runtime?.text ?? "",
  });
};

export type ComposerRuntime = {
  readonly path: ComposerRuntimePath;
  readonly type: "edit" | "thread";

  /**
   * Get the current state of the composer. Includes any data that has been added to the composer.
   */
  getState(): ComposerRuntimeState;

  /**
   * Add an attachment to the composer. Accepts either a standard File object
   * (processed through the AttachmentAdapter) or a CreateAttachment descriptor
   * for external-source attachments (URLs, API data, CMS references). External
   * descriptors bypass the adapter's `add()` step but still respect
   * `adapter.accept` when an adapter is configured; without an adapter they
   * are added as-is.
   * @param fileOrAttachment The file or attachment descriptor to add.
   */
  addAttachment(fileOrAttachment: File | CreateAttachment): Promise<void>;

  /**
   * Set the text of the composer.
   * @param text The text to set in the composer.
   * @param options `origin` labels the write in the `textChange` event; it defaults to `external`.
   */
  setText(text: string, options?: ComposerSetTextOptions): void;

  /**
   * Set the role of the composer. For instance, if you'd like a specific message to have the 'assistant' role, you can do so here.
   * @param role The role to set in the composer.
   */
  setRole(role: MessageRole): void;

  /**
   * Set the run config of the composer. This is used to send custom configuration data to the model.
   * Within your backend, you can use the `runConfig` object.
   * @param runConfig The run config to set in the composer.
   * @example
   * ```ts
   * composerRuntime.setRunConfig({
   *   custom: { customField: "customValue" }
   * });
   * ```
   */
  setRunConfig(runConfig: RunConfig): void;

  /**
   * Reset the composer. This will clear the entire state of the composer, including all text and attachments.
   */
  reset(): Promise<void>;

  /**
   * Clear all attachments from the composer.
   */
  clearAttachments(): Promise<void>;

  /**
   * Send a message. This will send whatever text or attachments are in the composer.
   * @param options Optional send options. Use `{ startRun: true }` to force starting a new run.
   */
  send(options?: SendOptions): void;

  /**
   * Cancel the current run. In edit mode, this will exit edit mode.
   */
  cancel(): void;

  /** @deprecated Use `moveQueueItem(queueItemId, { lane: "steer", insertAfter: null })` instead. Removal after 2026-11-05. */
  steerQueueItem(queueItemId: string): void;

  /** Move a queued message between lanes or within a lane. */
  moveQueueItem(queueItemId: string, placement: QueuePlacement): void;

  /** Remove a queued message. */
  removeQueueItem(queueItemId: string): void;

  /**
   * Listens for changes to the composer state.
   * @param callback The callback to call when the composer state changes.
   */
  subscribe(callback: () => void): Unsubscribe;

  /**
   * Get an attachment by index.
   * @param idx The index of the attachment to get.
   */
  getAttachmentByIndex(idx: number): AttachmentRuntime;

  /**
   * Start dictation to convert voice to text input.
   * Requires a DictationAdapter to be configured.
   */
  startDictation(): void;

  /**
   * Stop the current dictation session.
   */
  stopDictation(): void;

  /**
   * Set a quote for the next message. Pass undefined to clear.
   * @param quote The quote info to set, or undefined to clear.
   */
  setQuote(quote: QuoteInfo | undefined): void;

  /**
   * @deprecated Experimental since 2024-10-12. Not scheduled for removal; the API may change in any release.
   */
  unstable_on<E extends ComposerRuntimeEventType>(
    event: E,
    callback: ComposerRuntimeEventCallback<E>,
  ): Unsubscribe;
};

export abstract class ComposerRuntimeImpl implements ComposerRuntime {
  public get path() {
    return this._core.path;
  }

  public abstract get type(): "edit" | "thread";

  protected _core: ComposerRuntimeCoreBinding;

  constructor(_core: ComposerRuntimeCoreBinding) {
    this._core = _core;
  }

  protected __internal_bindMethods() {
    this.setText = this.setText.bind(this);
    this.setRunConfig = this.setRunConfig.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);
    this.addAttachment = this.addAttachment.bind(this);
    this.reset = this.reset.bind(this);
    this.clearAttachments = this.clearAttachments.bind(this);
    this.send = this.send.bind(this);
    this.cancel = this.cancel.bind(this);
    this.steerQueueItem = this.steerQueueItem.bind(this);
    this.moveQueueItem = this.moveQueueItem.bind(this);
    this.removeQueueItem = this.removeQueueItem.bind(this);
    this.setRole = this.setRole.bind(this);
    this.getAttachmentByIndex = this.getAttachmentByIndex.bind(this);
    this.startDictation = this.startDictation.bind(this);
    this.stopDictation = this.stopDictation.bind(this);
    this.setQuote = this.setQuote.bind(this);
    this.unstable_on = this.unstable_on.bind(this);
  }

  public abstract getState(): ComposerRuntimeState;

  public setText(text: string, options?: ComposerSetTextOptions) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.setText(text, options);
  }

  public setRunConfig(runConfig: RunConfig) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.setRunConfig(runConfig);
  }

  public addAttachment(fileOrAttachment: File | CreateAttachment) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    return core.addAttachment(fileOrAttachment);
  }

  public reset() {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    return core.reset();
  }

  public clearAttachments() {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    return core.clearAttachments();
  }

  public send(options?: SendOptions) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.send(options);
  }

  public cancel() {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.cancel();
  }

  public steerQueueItem(queueItemId: string) {
    this.moveQueueItem(queueItemId, { lane: "steer", insertAfter: null });
  }

  public moveQueueItem(queueItemId: string, placement: QueuePlacement) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.moveQueueItem(queueItemId, placement);
  }

  public removeQueueItem(queueItemId: string) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.removeQueueItem(queueItemId);
  }

  public setRole(role: MessageRole) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.setRole(role);
  }

  public startDictation() {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.startDictation();
  }

  public stopDictation() {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.stopDictation();
  }

  public setQuote(quote: QuoteInfo | undefined) {
    const core = this._core.getState();
    if (!core) throw new Error("Composer is not available");
    core.setQuote(quote);
  }

  public subscribe(callback: () => void) {
    return this._core.subscribe(callback);
  }

  private _eventSubscriptionSubjects = new Map<
    string,
    EventSubscriptionSubject<ComposerRuntimeEventType>
  >();

  /** @deprecated Experimental since 2024-10-12. Not scheduled for removal; the API may change in any release. */
  public unstable_on<E extends ComposerRuntimeEventType>(
    event: E,
    callback: ComposerRuntimeEventCallback<E>,
  ): Unsubscribe {
    let subject = this._eventSubscriptionSubjects.get(event);
    if (!subject) {
      subject = new EventSubscriptionSubject<ComposerRuntimeEventType>({
        event,
        binding: this._core,
      });
      this._eventSubscriptionSubjects.set(event, subject);
    }
    return subject.subscribe(callback as (payload?: unknown) => void);
  }

  public abstract getAttachmentByIndex(idx: number): AttachmentRuntime;
}

export type ThreadComposerRuntime = Omit<
  ComposerRuntime,
  "getState" | "getAttachmentByIndex"
> & {
  readonly path: ComposerRuntimePath & { composerSource: "thread" };
  readonly type: "thread";
  getState(): ThreadComposerState;

  getAttachmentByIndex(
    idx: number,
  ): AttachmentRuntime & { source: "thread-composer" };
};

const attachmentSnapshots = <
  Source extends "thread-composer" | "edit-composer",
>(
  source: Source,
) => {
  const cache = new WeakMap<Attachment, Attachment & { source: Source }>();
  return (attachment: Attachment) => {
    const previous = cache.get(attachment);
    const next = { ...attachment, source };
    if (previous && shallowEqual(previous, next)) return previous;
    const snapshot = Object.freeze(next);
    cache.set(attachment, snapshot);
    return snapshot;
  };
};

const threadAttachmentSnapshot = attachmentSnapshots("thread-composer");
const editAttachmentSnapshot = attachmentSnapshots("edit-composer");

export class ThreadComposerRuntimeImpl
  extends ComposerRuntimeImpl
  implements ThreadComposerRuntime
{
  public override get path() {
    return this._core.path as ComposerRuntimePath & {
      composerSource: "thread";
    };
  }

  public get type() {
    return "thread" as const;
  }

  private _getState;

  constructor(core: ThreadComposerRuntimeCoreBinding) {
    const stateBinding = new LazyMemoizeSubject({
      path: core.path,
      getState: () => getThreadComposerState(core.getState()),
      subscribe: (callback) => core.subscribe(callback),
    });
    super({
      path: core.path,
      getState: () => core.getState(),
      subscribe: (callback) => stateBinding.subscribe(callback),
    });
    this._getState = stateBinding.getState.bind(stateBinding);

    this.__internal_bindMethods();
  }

  public override getState(): ThreadComposerState {
    return this._getState();
  }

  public getAttachmentByIndex(idx: number) {
    return new ThreadComposerAttachmentRuntimeImpl(
      new ShallowMemoizeSubject({
        path: {
          ...this.path,
          attachmentSource: "thread-composer",
          attachmentSelector: { type: "index", index: idx },
          ref: `${this.path.ref}.attachments[${idx}]`,
        },
        getState: () => {
          const attachments = this.getState().attachments;
          const attachment = attachments[idx];
          if (!attachment) return SKIP_UPDATE;

          return threadAttachmentSnapshot(attachment);
        },
        subscribe: (callback) => this._core.subscribe(callback),
      }),
      this._core,
    );
  }
}

export type EditComposerRuntime = Omit<
  ComposerRuntime,
  "getState" | "getAttachmentByIndex"
> & {
  readonly path: ComposerRuntimePath & { composerSource: "edit" };
  readonly type: "edit";

  getState(): EditComposerState;
  beginEdit(): void;

  getAttachmentByIndex(
    idx: number,
  ): AttachmentRuntime & { source: "edit-composer" };
};

export class EditComposerRuntimeImpl
  extends ComposerRuntimeImpl
  implements EditComposerRuntime
{
  public override get path() {
    return this._core.path as ComposerRuntimePath & { composerSource: "edit" };
  }

  public get type() {
    return "edit" as const;
  }

  private _getState;
  private _beginEdit: () => void;

  constructor(core: EditComposerRuntimeCoreBinding, _beginEdit: () => void) {
    const stateBinding = new LazyMemoizeSubject({
      path: core.path,
      getState: () => getEditComposerState(core.getState()),
      subscribe: (callback) => core.subscribe(callback),
    });

    super({
      path: core.path,
      getState: () => core.getState(),
      subscribe: (callback) => stateBinding.subscribe(callback),
    });
    this._beginEdit = _beginEdit;

    this._getState = stateBinding.getState.bind(stateBinding);

    this.__internal_bindMethods();
  }

  public override __internal_bindMethods() {
    super.__internal_bindMethods();
    this.beginEdit = this.beginEdit.bind(this);
  }

  public override getState(): EditComposerState {
    return this._getState();
  }

  public beginEdit() {
    this._beginEdit();
  }

  public getAttachmentByIndex(idx: number) {
    return new EditComposerAttachmentRuntimeImpl(
      new ShallowMemoizeSubject({
        path: {
          ...this.path,
          attachmentSource: "edit-composer",
          attachmentSelector: { type: "index", index: idx },
          ref: `${this.path.ref}.attachments[${idx}]`,
        },
        getState: () => {
          const attachments = this.getState().attachments;
          const attachment = attachments[idx];
          if (!attachment) return SKIP_UPDATE;

          return editAttachmentSnapshot(attachment);
        },
        subscribe: (callback) => this._core.subscribe(callback),
      }),
      this._core,
    );
  }
}
