import type { ThreadMessage } from "../../types/message";
import type { ThreadRuntimeCore } from "../../runtime/interfaces/thread-runtime-core";
import type {
  ExportedMessageRepository,
  MessageRepository,
} from "../../runtime/utils/message-repository";
import { FALLBACK_ID_PREFIX } from "../../runtime/utils/external-store-message";
import { isErrorMessageId } from "../../utils/id";

const sameMessageValue = (
  left: unknown,
  right: unknown,
  depth = 0,
): boolean => {
  if (Object.is(left, right)) return true;
  if (
    left === null ||
    typeof left !== "object" ||
    right === null ||
    typeof right !== "object" ||
    depth >= 100
  )
    return false;

  const prototype = Object.getPrototypeOf(left);
  if (prototype !== Object.getPrototypeOf(right)) return false;
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return false;
  } else if (prototype !== Object.prototype && prototype !== null) {
    return false;
  }

  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        Object.hasOwn(right, key) &&
        sameMessageValue(
          Reflect.get(left, key),
          Reflect.get(right, key),
          depth + 1,
        ),
    )
  );
};

export function evictDeletedMessage(
  repository: MessageRepository,
  messageId: string,
  expectedMessage?: ThreadMessage,
): boolean {
  // Positional fallback ids can be reused by another message after a snapshot.
  if (messageId.startsWith(FALLBACK_ID_PREFIX) && !expectedMessage)
    return false;
  // A synchronous host update may already have evicted the message.
  try {
    const current = repository.getMessage(messageId).message;
    if (messageId.startsWith(FALLBACK_ID_PREFIX) && current !== expectedMessage)
      return false;
  } catch {
    return false;
  }

  repository.deleteMessage(messageId);
  return true;
}

export function reconcileHostRepository(
  repository: MessageRepository,
  incoming: ExportedMessageRepository["messages"],
  messages: readonly ThreadMessage[],
  onDuplicate: (id: string) => void,
) {
  const incomingIds = new Set<string>();
  for (let i = 0; i < incoming.length; i++) {
    const message = messages[i]!;
    let { parentId } = incoming[i]!;
    if (incomingIds.has(message.id)) {
      onDuplicate(message.id);
      // A repeat below its earlier occurrence would be its own ancestor, so
      // the earlier one gives way and its children move up to its parent.
      if (
        parentId !== null &&
        repository.getMessages(parentId).some(({ id }) => id === message.id)
      ) {
        const earlier = repository.getMessage(message.id);
        repository.deleteMessage(message.id);
        if (parentId === message.id) parentId = earlier.parentId;
      }
    }
    incomingIds.add(message.id);
    repository.addOrUpdateMessage(parentId, message);
  }
  for (const { message } of repository.export().messages) {
    if (!incomingIds.has(message.id)) {
      repository.deleteMessage(message.id);
    }
  }
}

export function reconcileHostMessages(
  repository: MessageRepository,
  messages: readonly ThreadMessage[],
  previousMessages: readonly ThreadMessage[] | undefined,
  branches: Pick<ThreadRuntimeCore, "getBranches" | "getMessageById">,
  errorIdsByRepository: WeakMap<MessageRepository, Set<string>>,
) {
  const incomingIds = new Set(messages.map((message) => message.id));
  const hostDeletedMessages = new Map<string, ThreadMessage>();
  for (let i = 1; i < messages.length; i++) {
    const messageId = messages[i]!.id;
    const parentId = messages[i - 1]!.id;
    let previousParentId: string | null;
    try {
      previousParentId = repository.getMessage(messageId).parentId;
    } catch {
      continue;
    }
    if (previousParentId === parentId) continue;

    const previousPath = repository.getMessages(messageId);
    const ancestorIndex = previousPath.findIndex(
      (message) => message.id === parentId,
    );
    if (ancestorIndex === -1) continue;
    for (let j = ancestorIndex + 1; j < previousPath.length - 1; j++) {
      const skipped = previousPath[j]!;
      if (!incomingIds.has(skipped.id)) {
        hostDeletedMessages.set(skipped.id, skipped);
      }
    }
  }

  const previousHostTail = previousMessages?.at(-1);
  const incomingTail = messages.at(-1);
  const parentId = messages.at(-2)?.id ?? null;
  if (
    previousHostTail?.role === "user" &&
    incomingTail?.role === "user" &&
    !incomingIds.has(previousHostTail.id) &&
    (previousMessages?.at(-2)?.id ?? null) === parentId &&
    branches.getMessageById(previousHostTail.id)?.parentId === parentId
  ) {
    const candidates = branches
      .getBranches(previousHostTail.id)
      .map((id) => repository.getMessage(id).message)
      .filter(
        (message) =>
          message.id === incomingTail.id ||
          (message.role === "user" &&
            sameMessageValue(message.content, incomingTail.content) &&
            sameMessageValue(message.attachments, incomingTail.attachments) &&
            sameMessageValue(
              message.metadata.custom["quote"],
              incomingTail.metadata.custom["quote"],
            )),
      );
    const [candidate] = candidates;
    if (candidates.length === 1 && candidate?.id === previousHostTail.id) {
      hostDeletedMessages.set(candidate.id, candidate);
    }
  }

  for (let i = 0; i < messages.length; i++) {
    const message = messages[i]!;
    const parent = messages[i - 1];
    repository.addOrUpdateMessage(parent?.id ?? null, message);
  }
  for (const [id, message] of hostDeletedMessages) {
    evictDeletedMessage(repository, id, message);
  }
  let errorMessageIds = errorIdsByRepository.get(repository);
  if (!errorMessageIds) {
    // A repository can outlive the core that synthesized its error message.
    errorMessageIds = new Set(
      repository
        .export()
        .messages.map(({ message }) => message.id)
        .filter(isErrorMessageId),
    );
    errorIdsByRepository.set(repository, errorMessageIds);
  }
  for (const id of errorMessageIds) {
    if (incomingIds.has(id)) continue;
    // A host that kept the error and built turns on it owns that branch.
    if (repository.hasChildren(id)) continue;
    errorMessageIds.delete(id);
    evictDeletedMessage(repository, id);
  }
  for (const message of messages) {
    if (isErrorMessageId(message.id)) errorMessageIds.add(message.id);
  }
  return incomingIds;
}
