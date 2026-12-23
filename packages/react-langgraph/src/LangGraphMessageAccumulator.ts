import { generateId } from "@assistant-ui/core";
import { isJSONValueEqual } from "@assistant-ui/core/internal";
import type {
  LangGraphTupleMetadata,
  RemoveUIMessage,
  UIMessage,
} from "./types";

export type LangGraphStateAccumulatorConfig<TMessage> = {
  initialMessages?: TMessage[];
  initialUIMessages?: UIMessage[];
  appendMessage?: (prev: TMessage | undefined, curr: TMessage) => TMessage;
};

// LangChain RemoveMessage (type: "remove") deletes the message with the
// matching id; the REMOVE_ALL_MESSAGES sentinel id clears every message,
// mirroring server-side messagesStateReducer.
export const REMOVE_ALL_MESSAGES = "__remove_all__";
export const isRemoveMessage = (message: { id?: string }): boolean =>
  (message as Record<string, unknown>).type === "remove";

const generatedIds = new WeakSet<object>();
export const getServerMessageId = (message: { id?: string | undefined }) =>
  generatedIds.has(message) ? undefined : message.id;

export let addMessageTuple: <TMessage extends { id?: string }>(
  accumulator: LangGraphMessageAccumulator<TMessage>,
  message: TMessage,
  metadata?: LangGraphTupleMetadata,
) => TMessage;

export class LangGraphMessageAccumulator<TMessage extends { id?: string }> {
  private messagesMap = new Map<string, TMessage>();
  private metadataMap = new Map<string, LangGraphTupleMetadata>();
  private uiMessages: UIMessage[] = [];
  private appendMessage: (
    prev: TMessage | undefined,
    curr: TMessage,
  ) => TMessage;

  constructor({
    initialMessages = [],
    initialUIMessages = [],
    appendMessage = ((_: TMessage | undefined, curr: TMessage) => curr) as (
      prev: TMessage | undefined,
      curr: TMessage,
    ) => TMessage,
  }: LangGraphStateAccumulatorConfig<TMessage> = {}) {
    this.appendMessage = appendMessage;
    this.addMessages(initialMessages);
    this.uiMessages = [...initialUIMessages];
  }

  private ensureMessageId(message: TMessage): TMessage {
    if (message.id) return message;
    const local = { ...message, id: generateId() };
    generatedIds.add(local);
    return local;
  }

  private upsertMessage(
    message: TMessage,
    previousSource: ReadonlyMap<string, TMessage> = this.messagesMap,
  ): TMessage {
    const id = message.id!;
    const next = this.appendMessage(previousSource.get(id), message);
    if (generatedIds.has(message)) generatedIds.add(next);
    this.messagesMap.set(id, next);
    return next;
  }

  private applyRemove(messageId: string) {
    if (messageId === REMOVE_ALL_MESSAGES) {
      this.messagesMap.clear();
      this.metadataMap.clear();
      return;
    }
    this.messagesMap.delete(messageId);
    this.metadataMap.delete(messageId);
  }

  static {
    addMessageTuple = (accumulator, message, metadata) =>
      accumulator.addMessage(message, metadata);
  }

  private addMessage(message: TMessage, metadata?: LangGraphTupleMetadata) {
    const withId = this.ensureMessageId(message);
    const id = withId.id!;
    if (isRemoveMessage(withId)) {
      this.applyRemove(id);
      return withId;
    }

    const merged = this.upsertMessage(withId);
    if (metadata) {
      const previous = this.metadataMap.get(id);
      if (
        !previous ||
        Object.keys(metadata).some(
          (key) =>
            !Object.hasOwn(previous, key) ||
            (!Object.is(previous[key], metadata[key]) &&
              !isJSONValueEqual(previous[key], metadata[key])),
        )
      ) {
        this.metadataMap.set(id, { ...previous, ...metadata });
      }
    }
    return merged;
  }

  public addMessages(newMessages: TMessage[]) {
    for (const message of newMessages) this.addMessage(message);
    return this.getMessages();
  }

  public addMessageWithMetadata(
    message: TMessage,
    metadata: LangGraphTupleMetadata,
  ) {
    this.addMessage(message, metadata);
    return this.getMessages();
  }

  public getMessages(): TMessage[] {
    return [...this.messagesMap.values()];
  }

  public getMetadataMap(): Map<string, LangGraphTupleMetadata> {
    return this.metadataMap;
  }

  public replaceMessages(newMessages: TMessage[]): TMessage[] {
    const previous = this.messagesMap;
    this.messagesMap = new Map();
    this.metadataMap.clear();

    for (const message of newMessages.map(this.ensureMessageId)) {
      this.upsertMessage(message, previous);
    }
    return this.getMessages();
  }

  // upsert-only: tuple-only messages (e.g. subgraph internals absent from parent `values`) are preserved
  public reconcileMessages(serverMessages: TMessage[]): TMessage[] {
    for (const message of serverMessages.map(this.ensureMessageId)) {
      this.upsertMessage(message);
    }
    return this.getMessages();
  }

  public applyUIUpdate(
    update:
      | UIMessage
      | RemoveUIMessage
      | readonly (UIMessage | RemoveUIMessage)[],
  ): UIMessage[] {
    const events = Array.isArray(update)
      ? update
      : [update as UIMessage | RemoveUIMessage];
    let newState = this.uiMessages.slice();
    for (const event of events) {
      if (event.type === "remove-ui") {
        newState = newState.filter((ui) => ui.id !== event.id);
        continue;
      }
      // newState.findIndex (not state): forward semantics avoids upstream batch aliasing
      const index = newState.findIndex((ui) => ui.id === event.id);
      if (index !== -1) {
        const shouldMerge =
          typeof event.metadata === "object" &&
          event.metadata != null &&
          event.metadata.merge === true;
        newState[index] = shouldMerge
          ? { ...event, props: { ...newState[index]!.props, ...event.props } }
          : event;
      } else {
        newState.push(event);
      }
    }
    this.uiMessages = newState;
    return this.getUIMessages();
  }

  public replaceUIMessages(newUIMessages: UIMessage[]): UIMessage[] {
    this.uiMessages = [...newUIMessages];
    return this.getUIMessages();
  }

  public getUIMessages(): UIMessage[] {
    return [...this.uiMessages];
  }

  public clear() {
    this.messagesMap.clear();
    this.metadataMap.clear();
    this.uiMessages = [];
  }
}
