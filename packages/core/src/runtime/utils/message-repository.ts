import type { ThreadMessage } from "../../types/message";
import type { RunConfig } from "../../types/message";
import { generateId } from "../../utils/id";
import type { ThreadMessageLike } from "./thread-message-like";
import { getRepositoryContentAutoStatus } from "./auto-status";
import { fromThreadMessageLike } from "./thread-message-like";
import { shallowEqual } from "../../utils/shallowEqual";

export type ExportedMessageRepositoryItem = {
  message: ThreadMessage;
  parentId: string | null;
  runConfig?: RunConfig;
};

export type ExportedMessageRepository = {
  headId?: string | null;
  messages: Array<{
    message: ThreadMessage;
    parentId: string | null;
    runConfig?: RunConfig;
  }>;
};

type BranchableConversion = {
  fields: ThreadMessageLike;
  nested: readonly object[];
  message: ThreadMessage;
};

const branchableConversions = new WeakMap<
  ThreadMessageLike,
  BranchableConversion
>();

const nestedObjects = ({
  content,
  status,
  metadata,
  attachments,
}: ThreadMessageLike): readonly object[] => {
  const objects: object[] = [
    status ?? {},
    metadata ?? {},
    // `custom` holds arbitrary host data, so only its top-level values are compared.
    metadata?.custom ?? {},
    metadata?.timing ?? {},
    metadata?.submittedFeedback ?? {},
  ];
  // A shared node is expanded once and later edges record which node they
  // point at, so converging graphs cost one walk per distinct node.
  const visited = new Map<object, number>();
  const pushValue = (value: unknown): void => {
    if (Array.isArray(value)) {
      const seen = visited.get(value);
      if (seen !== undefined) {
        objects.push({ sharedNode: seen });
        return;
      }
      visited.set(value, visited.size);
      objects.push({ length: value.length });
      for (const item of value) pushValue(item);
    } else if (typeof value === "object" && value !== null) {
      const prototype = Object.getPrototypeOf(value);
      if (prototype !== Object.prototype && prototype !== null) {
        objects.push({ value });
        return;
      }
      const seen = visited.get(value);
      if (seen !== undefined) {
        objects.push({ sharedNode: seen });
        return;
      }
      visited.set(value, visited.size);
      objects.push(value);
      for (const item of Object.values(value)) pushValue(item);
    } else {
      objects.push({ value });
    }
  };
  const pushCollection = (name: string, values: readonly unknown[]) => {
    objects.push({ collection: name, length: values.length });
    for (const value of values) pushValue(value);
  };
  pushValue(metadata?.unstable_state);
  pushCollection("annotations", metadata?.unstable_annotations ?? []);
  pushCollection("data", metadata?.unstable_data ?? []);
  objects.push({
    collection: "steps",
    length: metadata?.steps?.length ?? 0,
  });
  for (const step of metadata?.steps ?? []) {
    objects.push(step, step.usage ?? {});
  }
  objects.push(
    { collection: "attachments", length: attachments?.length ?? 0 },
    ...(attachments ?? []).flatMap((attachment) => [
      attachment,
      ...(attachment.content ?? []),
    ]),
    {
      collection: "content",
      length: typeof content === "string" ? 0 : content.length,
    },
    ...(typeof content === "string"
      ? []
      : content.map((part) =>
          // Args fill in at any depth, so they are compared by value.
          part.type === "tool-call"
            ? { ...part, args: JSON.stringify(part.args) }
            : part,
        )),
  );
  return objects;
};

// Hosts may edit a message in place, so identity alone does not prove it unchanged.
const isUnchanged = (
  { fields, nested }: BranchableConversion,
  source: ThreadMessageLike,
) => {
  const current = nestedObjects(source);
  return (
    shallowEqual(fields, source) &&
    current.length === nested.length &&
    current.every((object, index) => shallowEqual(nested[index]!, object))
  );
};

const convertBranchable = (
  source: ThreadMessageLike,
  id: string,
  isLast: boolean,
): ThreadMessage => {
  const cached = branchableConversions.get(source);
  if (!isLast && cached && isUnchanged(cached, source)) return cached.message;

  const message = fromThreadMessageLike(
    source,
    id,
    getRepositoryContentAutoStatus(source.content),
  );
  // Edits to a message in progress can reach deeper than the comparison, so its conversion is never reused.
  if (
    message.status?.type === "running" ||
    message.status?.type === "requires-action"
  ) {
    branchableConversions.delete(source);
  } else {
    branchableConversions.set(source, {
      fields: { ...source },
      nested: nestedObjects(source).map((object) => ({ ...object })),
      message,
    });
  }
  return message;
};

export const ExportedMessageRepository = {
  fromArray: (
    messages: readonly ThreadMessageLike[],
  ): ExportedMessageRepository => {
    const conv = messages.map((m) =>
      fromThreadMessageLike(
        m,
        typeof m.id === "string" && m.id.length > 0 ? m.id : generateId(),
        getRepositoryContentAutoStatus(m.content),
      ),
    );

    return {
      messages: conv.map((m, idx) => ({
        parentId: idx > 0 ? conv[idx - 1]!.id : null,
        message: m,
      })),
    };
  },

  fromBranchableArray: (
    items: readonly {
      message: ThreadMessageLike;
      parentId: string | null;
    }[],
    options?: { headId?: string | null },
  ): ExportedMessageRepository => {
    return {
      ...(options?.headId !== undefined
        ? { headId: options.headId }
        : undefined),
      messages: items.map(({ message, parentId }, index) => {
        if (!message.id) {
          throw new Error(
            "ExportedMessageRepository.fromBranchableArray: Each message must have an 'id' field set.",
          );
        }
        return {
          parentId,
          message: convertBranchable(
            message,
            message.id,
            index === items.length - 1,
          ),
        };
      }),
    };
  },
};

type RepositoryParent = {
  children: string[];
  next: RepositoryMessage | null;
};

type RepositoryMessage = RepositoryParent & {
  prev: RepositoryMessage | null;
  current: ThreadMessage;
  level: number;
};

const findHead = (
  message: RepositoryMessage | RepositoryParent,
): RepositoryMessage | null => {
  let current = message;
  while (current.next) current = current.next;
  return "current" in current ? current : null;
};

// A history may store a message before its parent, for example one that
// commits appends concurrently, so such a message is added after its parent.
export const withParentsFirst = (
  messages: ExportedMessageRepository["messages"],
  isStored: (id: string) => boolean,
) => {
  const listed = new Set(messages.map((item) => item.message.id));
  const added = new Set<string>();
  const waiting = new Map<string, ExportedMessageRepository["messages"]>();
  const ordered: ExportedMessageRepository["messages"] = [];
  for (const item of messages) {
    const { parentId } = item;
    if (
      parentId !== null &&
      listed.has(parentId) &&
      !added.has(parentId) &&
      !isStored(parentId)
    ) {
      const children = waiting.get(parentId);
      if (children) children.push(item);
      else waiting.set(parentId, [item]);
      continue;
    }
    for (let i = ordered.push(item) - 1; i < ordered.length; i++) {
      const { id } = ordered[i]!.message;
      if (added.has(id)) continue;
      added.add(id);
      const children = waiting.get(id);
      if (!children) continue;
      waiting.delete(id);
      ordered.push(...children);
    }
  }
  for (const children of waiting.values()) ordered.push(...children);
  return ordered;
};

export const withoutOrphanedMessages = (
  repository: ExportedMessageRepository,
): { repository: ExportedMessageRepository; droppedIds: string[] } => {
  const listed = new Set(repository.messages.map((item) => item.message.id));
  const children = new Map<string, string[]>();
  const pending: string[] = [];
  for (const { message, parentId } of repository.messages) {
    if (parentId === null) continue;
    const siblings = children.get(parentId);
    if (siblings) siblings.push(message.id);
    else children.set(parentId, [message.id]);
    if (!listed.has(parentId)) pending.push(message.id);
  }

  const dropped = new Set<string>();
  for (let i = 0; i < pending.length; i++) {
    const id = pending[i]!;
    if (dropped.has(id)) continue;
    dropped.add(id);
    for (const child of children.get(id) ?? []) pending.push(child);
  }
  const headMissing =
    repository.headId != null && !listed.has(repository.headId);
  if (dropped.size === 0 && !headMissing) return { repository, droppedIds: [] };

  const droppedIds: string[] = [];
  const keptParents = new Set<string>();
  const messages = repository.messages.filter(({ message, parentId }) => {
    if (dropped.has(message.id)) {
      droppedIds.push(message.id);
      return false;
    }
    if (parentId !== null) keptParents.add(parentId);
    return true;
  });
  let { headId } = repository;
  if (headId != null && (headMissing || dropped.has(headId))) {
    headId = null;
    for (const { message } of messages) {
      if (!keptParents.has(message.id)) headId = message.id;
    }
  }

  return {
    repository: {
      ...repository,
      messages,
      ...(headId !== undefined && { headId }),
    },
    droppedIds,
  };
};

class CachedValue<T> {
  private _value: T | null = null;

  private func: () => T;

  constructor(func: () => T) {
    this.func = func;
  }

  get value() {
    if (this._value === null) {
      this._value = this.func();
    }
    return this._value;
  }

  dirty() {
    this._value = null;
  }
}

export class MessageRepository {
  private messages = new Map<string, RepositoryMessage>();
  private head: RepositoryMessage | null = null;
  private root: RepositoryParent = {
    children: [],
    next: null,
  };

  private updateLevels(message: RepositoryMessage, newLevel: number) {
    const pending = [{ message, level: newLevel }];

    while (pending.length > 0) {
      const current = pending.pop()!;
      current.message.level = current.level;

      for (const childId of current.message.children) {
        const childMessage = this.messages.get(childId);
        if (childMessage) {
          pending.push({ message: childMessage, level: current.level + 1 });
        }
      }
    }
  }

  private selectPathTo(message: RepositoryMessage) {
    for (
      let current: RepositoryMessage | null = message;
      current;
      current = current.prev
    ) {
      (current.prev ?? this.root).next = current;
    }
  }

  private performOp(
    newParent: RepositoryMessage | null,
    child: RepositoryMessage,
    operation: "cut" | "link" | "relink",
  ) {
    const parentOrRoot = child.prev ?? this.root;
    const newParentOrRoot = newParent ?? this.root;

    if (operation === "relink" && parentOrRoot === newParentOrRoot) return;

    // `link` receives a fresh ID from `addOrUpdateMessage`; only `relink` can introduce a cycle.
    if (operation === "relink") {
      for (
        let current: RepositoryMessage | null = newParent;
        current;
        current = current.prev
      ) {
        if (current.current.id === child.current.id) {
          throw new Error(
            "MessageRepository(performOp/relink): A message with the same id already exists in the parent tree. This error occurs if the same message id is found multiple times. This is likely an internal bug in assistant-ui.",
          );
        }
      }
    }

    if (operation !== "link") {
      parentOrRoot.children = parentOrRoot.children.filter(
        (m) => m !== child.current.id,
      );

      if (parentOrRoot.next === child) {
        const fallbackId = parentOrRoot.children.at(-1);
        const fallback = fallbackId ? this.messages.get(fallbackId) : null;
        if (fallback === undefined) {
          throw new Error(
            "MessageRepository(performOp/cut): Fallback sibling message not found. This is likely an internal bug in assistant-ui.",
          );
        }
        parentOrRoot.next = fallback;
      }
    }

    if (operation !== "cut") {
      newParentOrRoot.children = [
        ...newParentOrRoot.children,
        child.current.id,
      ];

      child.prev = newParent;

      if (findHead(child) === this.head) {
        this.selectPathTo(child);
      } else if (newParentOrRoot.next === null) {
        newParentOrRoot.next = child;
        if (this.head === newParentOrRoot) {
          this.head = findHead(child);
        }
      }

      const newLevel = newParent ? newParent.level + 1 : 0;
      this.updateLevels(child, newLevel);
    }
  }

  private _messages = new CachedValue<readonly ThreadMessage[]>(() => {
    const messages = new Array<ThreadMessage>((this.head?.level ?? -1) + 1);
    for (let current = this.head; current; current = current.prev) {
      messages[current.level] = current.current;
    }
    return messages;
  });

  get headId() {
    return this.head?.current.id ?? null;
  }

  get canonicalHeadId() {
    // Optimistic messages are ephemeral, so persisted callers need the nearest
    // non-optimistic ancestor rather than the raw head.
    let head = this.head;
    while (head?.current.metadata?.isOptimistic) {
      head = head.prev;
    }
    return head?.current.id ?? null;
  }

  getMessages(headId?: string) {
    if (headId === undefined || headId === this.head?.current.id) {
      return this._messages.value;
    }

    const headMessage = this.messages.get(headId);
    if (!headMessage) {
      throw new Error(
        "MessageRepository(getMessages): Head message not found. This is likely an internal bug in assistant-ui.",
      );
    }

    const messages = new Array<ThreadMessage>(headMessage.level + 1);
    for (
      let current: RepositoryMessage | null = headMessage;
      current;
      current = current.prev
    ) {
      messages[current.level] = current.current;
    }
    return messages;
  }

  addOrUpdateMessage(parentId: string | null, message: ThreadMessage) {
    const existingItem = this.messages.get(message.id);
    const prev = parentId ? this.messages.get(parentId) : null;
    if (prev === undefined)
      throw new Error(
        "MessageRepository(addOrUpdateMessage): Parent message not found. This is likely an internal bug in assistant-ui.",
      );

    if (existingItem) {
      this.performOp(prev, existingItem, "relink");
      existingItem.current = message;
      this._messages.dirty();
      return;
    }

    const newItem: RepositoryMessage = {
      prev,
      current: message,
      next: null,
      children: [],
      level: prev ? prev.level + 1 : 0,
    };

    this.messages.set(message.id, newItem);
    this.performOp(prev, newItem, "link");

    if (this.head === prev) {
      this.head = newItem;
      this.selectPathTo(newItem);
    }

    this._messages.dirty();
  }

  getMessage(messageId: string) {
    const message = this.messages.get(messageId);
    if (!message)
      throw new Error(
        "MessageRepository(updateMessage): Message not found. This is likely an internal bug in assistant-ui.",
      );

    return {
      parentId: message.prev?.current.id ?? null,
      message: message.current,
      index: message.level,
    };
  }

  deleteMessage(messageId: string, replacementId?: string | null | undefined) {
    const message = this.messages.get(messageId);

    if (!message)
      throw new Error(
        "MessageRepository(deleteMessage): Message not found. This is likely an internal bug in assistant-ui.",
      );

    const replacement =
      replacementId === undefined
        ? message.prev
        : replacementId === null
          ? null
          : this.messages.get(replacementId);
    if (replacement === undefined)
      throw new Error(
        "MessageRepository(deleteMessage): Replacement not found. This is likely an internal bug in assistant-ui.",
      );

    for (let current = replacement; current; current = current.prev) {
      if (current === message)
        throw new Error(
          "MessageRepository(deleteMessage): Replacement is the deleted message or one of its descendants. This is likely an internal bug in assistant-ui.",
        );
    }

    for (const child of message.children) {
      const childMessage = this.messages.get(child);
      if (!childMessage)
        throw new Error(
          "MessageRepository(deleteMessage): Child message not found. This is likely an internal bug in assistant-ui.",
        );
      this.performOp(replacement, childMessage, "relink");
    }

    this.performOp(null, message, "cut");
    this.messages.delete(messageId);

    if (this.head === message) {
      this.head = findHead(replacement ?? this.root);
      // A replacement on another branch is not on the selected path yet
      if (this.head) this.selectPathTo(this.head);
    }

    this._messages.dirty();
  }

  hasChildren(messageId: string) {
    return (this.messages.get(messageId)?.children.length ?? 0) > 0;
  }

  getBranches(messageId: string) {
    const message = this.messages.get(messageId);
    if (!message)
      throw new Error(
        "MessageRepository(getBranches): Message not found. This is likely an internal bug in assistant-ui.",
      );

    const { children } = message.prev ?? this.root;
    return children;
  }

  /**
   * Evicts optimistic messages (`metadata.isOptimistic`) on the branch the head
   * just moved away from. Only that branch is walked, so an optimistic message
   * added off the head branch (such as the server-id copy that replaces a
   * client-id placeholder before the head moves to it) is kept until a
   * `switchToBranch` or `resetHead` moves the head off the branch it is on.
   * Keeps a client→server id swap from leaving a phantom sibling.
   */
  private evictOffBranchOptimisticMessages(
    previousHead: RepositoryMessage | null,
    currentHead: RepositoryMessage | null,
  ) {
    if (!previousHead) return;

    const onHeadBranch = new Set<string>();
    for (let current = currentHead; current; current = current.prev) {
      onHeadBranch.add(current.current.id);
    }

    const stale: string[] = [];
    for (
      let current: RepositoryMessage | null = previousHead;
      current;
      current = current.prev
    ) {
      // Stop at the first node shared with the current head branch: every
      // ancestor above it is shared too, so nothing further can be off-branch.
      if (onHeadBranch.has(current.current.id)) break;
      if (current.current.metadata?.isOptimistic) {
        stale.push(current.current.id);
      }
    }

    for (const id of stale) {
      // A prior deletion may have already removed this node.
      if (this.messages.has(id)) this.deleteMessage(id);
    }
  }

  switchToBranch(messageId: string) {
    const message = this.messages.get(messageId);
    if (!message)
      throw new Error(
        "MessageRepository(switchToBranch): Branch not found. This is likely an internal bug in assistant-ui.",
      );

    const previousHead = this.head;
    this.selectPathTo(message);

    this.head = findHead(message);

    this.evictOffBranchOptimisticMessages(previousHead, this.head);

    this._messages.dirty();
  }

  private setHead(messageId: string | null, pruneChildren: boolean) {
    if (messageId === null) {
      this.clear();
      return;
    }

    const message = this.messages.get(messageId);
    if (!message)
      throw new Error(
        `MessageRepository(${pruneChildren ? "resetHead" : "import"}): Branch not found. This is likely an internal bug in assistant-ui.`,
      );

    const previousHead = this.head;

    if (pruneChildren && message.children.length > 0) {
      const pending = [...message.children];
      while (pending.length > 0) {
        const childId = pending.pop()!;
        const childMessage = this.messages.get(childId);
        if (childMessage) {
          for (const descendantId of childMessage.children) {
            pending.push(descendantId);
          }
          this.messages.delete(childId);
        }
      }

      message.children = [];
      message.next = null;
    }

    this.head = message;
    this.selectPathTo(message);

    this.evictOffBranchOptimisticMessages(previousHead, this.head);

    this._messages.dirty();
  }

  resetHead(messageId: string | null) {
    this.setHead(messageId, true);
  }

  clear(): void {
    this.messages.clear();
    this.head = null;
    this.root = {
      children: [],
      next: null,
    };
    this._messages.dirty();
  }

  export(): ExportedMessageRepository {
    const exportItems: ExportedMessageRepository["messages"] = [];

    // Optimistic messages are ephemeral and never persisted. A persisted child
    // of an optimistic node is re-parented onto its nearest persisted ancestor
    // so the exported tree never references a skipped id.
    // External-state conversion requires parents before children, so the tree
    // is walked in pre-order rather than iterated in insertion order.
    const pending = [...this.root.children].reverse();
    while (pending.length > 0) {
      const message = this.messages.get(pending.pop()!);
      if (!message) continue;
      for (let i = message.children.length - 1; i >= 0; i--) {
        pending.push(message.children[i]!);
      }
      if (message.current.metadata?.isOptimistic) continue;
      let prev = message.prev;
      while (prev && prev.current.metadata?.isOptimistic) {
        prev = prev.prev;
      }
      exportItems.push({
        message: message.current,
        parentId: prev?.current.id ?? null,
      });
    }

    return {
      headId: this.exportedHeadId(),
      messages: exportItems,
    };
  }

  /**
   * The head as it would be if the optimistic messages were deleted. An
   * optimistic head resolves to a leaf of the exported tree, so an import
   * returns to the branch that was visible instead of the one its persisted
   * ancestor selects.
   */
  private exportedHeadId(): string | null {
    let head = this.head;
    while (head?.current.metadata?.isOptimistic) head = head.prev;
    if (head === this.head) return head?.current.id ?? null;

    for (;;) {
      const next = this.exportedChild(head ?? this.root);
      if (!next) return head?.current.id ?? null;
      head = next;
    }
  }

  private exportedChild(parent: RepositoryParent): RepositoryMessage | null {
    const selected = parent.next;
    if (selected) {
      if (!selected.current.metadata?.isOptimistic) return selected;
      const descendant = this.exportedChild(selected);
      if (descendant) return descendant;
    }
    const selectedIndex = selected
      ? parent.children.indexOf(selected.current.id)
      : parent.children.length;
    const siblings = [
      ...parent.children.slice(0, selectedIndex).reverse(),
      ...parent.children.slice(selectedIndex + 1).reverse(),
    ];
    for (const id of siblings) {
      const child = this.messages.get(id);
      if (!child) continue;
      if (!child.current.metadata?.isOptimistic) return child;
      const descendant = this.exportedChild(child);
      if (descendant) return descendant;
    }
    return null;
  }

  /**
   * Records the tree so a failed operation can put it back. Nodes are
   * mutated in place, so their fields are copied, not just the map.
   */
  private snapshot(): () => void {
    const messages = new Map(this.messages);
    const head = this.head;
    const root = this.root;
    const rootChildren = root.children.slice();
    const rootNext = root.next;
    const nodes = Array.from(messages.values(), (node) => ({
      node,
      prev: node.prev,
      next: node.next,
      current: node.current,
      level: node.level,
      children: node.children.slice(),
    }));
    return () => {
      for (const { node, ...fields } of nodes) Object.assign(node, fields);
      root.children = rootChildren;
      root.next = rootNext;
      this.root = root;
      this.messages = messages;
      this.head = head;
      this._messages.dirty();
    };
  }

  /**
   * Adds the exported messages and selects the exported head. If any message
   * or the head cannot be placed, the repository is left as it was.
   */
  import({ headId, messages }: ExportedMessageRepository) {
    if (messages.length === 0) {
      this.setHead(headId ?? null, false);
      return;
    }
    const restore = this.snapshot();
    try {
      const ordered = withParentsFirst(messages, (id) => this.messages.has(id));
      for (const { message, parentId } of ordered) {
        this.addOrUpdateMessage(parentId, message);
      }

      const importedHeadId = headId ?? ordered.at(-1)?.message.id ?? null;
      this.setHead(importedHeadId, false);
    } catch (error) {
      restore();
      throw error;
    }
  }
}

/**
 * Throws if `data` cannot be placed on an empty repository, without touching
 * any existing one.
 */
export const assertImportable = (data: ExportedMessageRepository) => {
  new MessageRepository().import(data);
};

export const selectRepositoryHead = (
  repository: MessageRepository,
  headId: string | null,
): void => {
  repository.import({ headId, messages: [] });
};

/**
 * Replaces everything in `repository` with `data`. The data is placed on a
 * scratch repository first, so data that cannot be placed throws before the
 * existing messages are cleared.
 */
export const replaceMessageRepository = (
  repository: MessageRepository,
  data: ExportedMessageRepository,
) => {
  assertImportable(data);
  repository.clear();
  repository.import(data);
};
