import { describe, expect, it } from "vitest";
import type { ThreadMessage } from "../../types/message";
import type { ThreadMessageLike } from "./thread-message-like";
import {
  ExportedMessageRepository,
  MessageRepository,
  withoutOrphanedMessages,
} from "./message-repository";

const nestedRunningAssistant: ThreadMessage = {
  id: "nested-assistant",
  createdAt: new Date(0),
  role: "assistant",
  content: [],
  status: { type: "running" },
  metadata: {
    unstable_state: {},
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
};

const delegating = {
  id: "assistant-1",
  role: "assistant" as const,
  content: [
    {
      type: "tool-call" as const,
      toolCallId: "delegate-1",
      toolName: "delegate",
      args: {},
      argsText: "",
      messages: [nestedRunningAssistant],
    },
  ],
};

describe("ExportedMessageRepository", () => {
  it("imports a message saved mid-delegation as pending, not running", () => {
    const fromArray = ExportedMessageRepository.fromArray([delegating]);
    const fromBranchable = ExportedMessageRepository.fromBranchableArray([
      { message: delegating, parentId: null },
    ]);

    for (const repository of [fromArray, fromBranchable]) {
      expect(repository.messages[0]?.message.status).toMatchObject({
        type: "requires-action",
        reason: "tool-calls",
      });
    }
  });

  it("keeps the converted message of a source that did not change", () => {
    const convert = (messages: ThreadMessageLike[]) =>
      ExportedMessageRepository.fromBranchableArray(
        messages.map((message) => ({ message, parentId: null })),
      ).messages.map(({ message }) => message);
    const settled: ThreadMessageLike = {
      id: "u1",
      role: "user",
      content: "question",
    };

    const [first] = convert([
      settled,
      { id: "a1", role: "assistant", content: "an" },
    ]);
    const [second, streamed] = convert([
      settled,
      { id: "a1", role: "assistant", content: "answer" },
    ]);

    expect(second).toBe(first);
    expect(streamed!.content).toMatchObject([{ text: "answer" }]);
  });

  it("converts a source again after it was edited in place", () => {
    const source = {
      id: "a1",
      role: "assistant" as const,
      content: [{ type: "text" as const, text: "an" }],
      metadata: { custom: { rating: 1 } },
    };
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray([
        { message: source, parentId: null },
        { message: { id: "u2", role: "user", content: "" }, parentId: "a1" },
      ]).messages[0]!.message;

    const versions = [convert()];
    source.content[0]!.text = "answer";
    versions.push(convert());
    source.content.push({ type: "text", text: "more" });
    versions.push(convert());
    source.metadata.custom.rating = 2;
    versions.push(convert());

    expect(new Set(versions).size).toBe(4);
    expect(versions.at(-1)!.content).toHaveLength(2);
    expect(convert()).toBe(versions.at(-1));
  });

  it("converts a source again after its metadata collections change in place", () => {
    const source: ThreadMessageLike = {
      id: "a1",
      role: "assistant",
      content: [{ type: "text", text: "answer" }],
      metadata: {
        steps: [
          { messageId: "a1", usage: { inputTokens: 1, outputTokens: 2 } },
        ],
        unstable_annotations: [{ label: "first" }],
        unstable_data: [{ value: 1 }],
        unstable_state: { count: 1 },
        timing: { streamStartTime: 0, totalChunks: 1, toolCallCount: 0 },
        submittedFeedback: { type: "positive" },
        custom: { nested: { rating: 1 } },
      },
    };
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray([
        { message: source, parentId: null },
        { message: { id: "u2", role: "user", content: "" }, parentId: "a1" },
      ]).messages[0]!.message;

    const versions = [convert()];
    const metadata = source.metadata!;
    (metadata.steps![0]!.usage as { outputTokens: number }).outputTokens = 3;
    versions.push(convert());
    (metadata.steps as { messageId: string }[]).push({ messageId: "a2" });
    versions.push(convert());
    (metadata.unstable_annotations as { label: string }[])[0]!.label = "next";
    versions.push(convert());
    (metadata.unstable_data as unknown[]).push({ value: 2 });
    versions.push(convert());
    (metadata.unstable_state as { count: number }).count = 2;
    versions.push(convert());
    (metadata.timing as { totalChunks: number }).totalChunks = 2;
    versions.push(convert());
    (metadata.submittedFeedback as { comment?: string }).comment = "good";
    versions.push(convert());
    metadata.custom!.nested = { rating: 2 };
    versions.push(convert());

    expect(new Set(versions).size).toBe(versions.length);
    expect(convert()).toBe(versions.at(-1));
  });

  it("converts a source again when a typed array element changes without a length change", () => {
    const values: { rating: number }[] = [{ rating: 1 }];
    const source: ThreadMessageLike = {
      id: "a1",
      role: "assistant",
      content: [{ type: "text", text: "answer" }],
      metadata: { unstable_data: values },
    };
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray([
        { message: source, parentId: null },
        { message: { id: "u2", role: "user", content: "" }, parentId: "a1" },
      ]).messages[0]!.message;

    const first = convert();
    values[0]!.rating = 2;
    const second = convert();

    expect(second).not.toBe(first);
    expect(convert()).toBe(second);
  });

  it("compares custom metadata only at its top level", () => {
    const nested: { rating: number; self?: unknown } = { rating: 1 };
    nested.self = nested;
    const bytes = new Uint8Array([1, 2, 3]);
    const date = new Date(1000);
    const source: ThreadMessageLike = {
      id: "a1",
      role: "assistant",
      content: [{ type: "text", text: "answer" }],
      metadata: { custom: { nested, bytes, date } },
    };
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray([
        { message: source, parentId: null },
        { message: { id: "u2", role: "user", content: "" }, parentId: "a1" },
      ]).messages[0]!.message;

    const first = convert();
    nested.rating = 2;
    bytes[0] = 9;
    date.setTime(2000);
    expect(convert()).toBe(first);

    source.metadata!.custom!.nested = { rating: 2 };
    const second = convert();
    expect(second).not.toBe(first);
    expect(convert()).toBe(second);
  });

  it("compares a converging metadata graph without re-walking shared nodes", () => {
    type Node = { value: number } | { left: Node; right: Node };
    const leaf: { value: number } = { value: 1 };
    let state: Node = leaf;
    for (let depth = 0; depth < 24; depth++) {
      state = { left: state, right: state };
    }
    const shared = { rating: 1 };
    const other = { rating: 2 };
    const data = [shared, other, shared];
    const source: ThreadMessageLike = {
      id: "a1",
      role: "assistant",
      content: [{ type: "text", text: "answer" }],
      metadata: { unstable_state: state, unstable_data: data },
    };
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray([
        { message: source, parentId: null },
        { message: { id: "u2", role: "user", content: "" }, parentId: "a1" },
      ]).messages[0]!.message;

    const first = convert();
    expect(convert()).toBe(first);

    leaf.value = 2;
    const second = convert();
    expect(second).not.toBe(first);
    expect(convert()).toBe(second);

    data[2] = other;
    const third = convert();
    expect(third).not.toBe(second);
    expect(convert()).toBe(third);
  });

  it("converts a source again when an entry moves from annotations to content", () => {
    const annotation = { type: "text", text: "answer" } as const;
    const content: { type: "text"; text: string }[] = [];
    const source: ThreadMessageLike = {
      id: "a1",
      role: "assistant",
      content,
      metadata: { unstable_annotations: [annotation] },
    };
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray([
        { message: source, parentId: null },
        { message: { id: "u2", role: "user", content: "" }, parentId: "a1" },
      ]).messages[0]!.message;

    const first = convert();
    (source.metadata!.unstable_annotations as unknown[]).length = 0;
    content.push(annotation);
    const second = convert();

    expect(second).not.toBe(first);
    expect(second.content).toEqual([{ type: "text", text: "answer" }]);
  });

  it.each([
    ["the last message", { result: 1 }, false],
    ["an earlier message waiting for its tool", {}, true],
    ["an earlier finished message", { result: 1 }, true],
    ["one with its own argsText", { result: 1, argsText: "{}" }, true],
  ])("converts %s again when its tool args fill in", (_, fields, isEarlier) => {
    const args = { filter: { query: "a" } };
    const items: Parameters<
      typeof ExportedMessageRepository.fromBranchableArray
    >[0][number][] = [
      {
        message: {
          id: "a1",
          role: "assistant",
          content: [
            {
              type: "tool-call",
              toolCallId: "t1",
              toolName: "search",
              args,
              ...fields,
            },
          ],
        },
        parentId: null,
      },
    ];
    if (isEarlier)
      items.push({
        message: { id: "u2", role: "user", content: "" },
        parentId: "a1",
      });
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray(items).messages[0]!.message;

    const before = convert();
    args.filter.query = "assistant";

    expect(convert()).not.toBe(before);
  });

  it("converts a user message again when an attachment changes in place", () => {
    const content = [{ type: "text" as const, text: "a" }];
    const attachment = {
      id: "f1",
      type: "file" as const,
      name: "draft.txt",
      status: { type: "complete" as const },
      content,
    };
    const source: ThreadMessageLike = {
      id: "u1",
      role: "user",
      content: "",
      attachments: [attachment],
    };
    const convert = () =>
      ExportedMessageRepository.fromBranchableArray([
        { message: source, parentId: null },
        {
          message: { id: "a1", role: "assistant", content: "" },
          parentId: "u1",
        },
      ]).messages[0]!.message;

    convert();
    attachment.name = "final.txt";
    content[0]!.text = "b";

    expect(convert().attachments).toMatchObject([
      { name: "final.txt", content: [{ text: "b" }] },
    ]);
  });
});

const message = (id: string, text = id): ThreadMessage => ({
  id,
  createdAt: new Date(0),
  role: "user",
  content: [{ type: "text", text }],
  attachments: [],
  metadata: { custom: {} },
});

const snapshot = (repository: MessageRepository) => ({
  headId: repository.headId,
  visible: repository.getMessages(),
  exported: repository.export(),
});

describe("withoutOrphanedMessages", () => {
  it("keeps a child listed before its parent", () => {
    const stored: ExportedMessageRepository = {
      headId: "child",
      messages: [
        { message: message("child"), parentId: "parent" },
        { message: message("parent"), parentId: null },
      ],
    };

    const { repository, droppedIds } = withoutOrphanedMessages(stored);

    expect(repository).toEqual(stored);
    expect(droppedIds).toEqual([]);
    const imported = new MessageRepository();
    imported.import(repository);
    expect(imported.getMessages().map((m) => m.id)).toEqual([
      "parent",
      "child",
    ]);
  });

  it("drops a missing parent's child and descendants while keeping an independent branch", () => {
    const stored: ExportedMessageRepository = {
      headId: "kept-child",
      messages: [
        { message: message("grandchild"), parentId: "child" },
        { message: message("kept-root"), parentId: null },
        { message: message("child"), parentId: "missing" },
        { message: message("descendant"), parentId: "grandchild" },
        { message: message("kept-child"), parentId: "kept-root" },
      ],
    };

    const { repository, droppedIds } = withoutOrphanedMessages(stored);

    expect(droppedIds).toEqual(["grandchild", "child", "descendant"]);
    expect(repository).toEqual({
      headId: "kept-child",
      messages: [stored.messages[1], stored.messages[4]],
    });
    expect(() => new MessageRepository().import(stored)).toThrow(
      /Parent message not found/,
    );
    const imported = new MessageRepository();
    imported.import(repository);
    expect(imported.getMessages().map((m) => m.id)).toEqual([
      "kept-root",
      "kept-child",
    ]);
  });

  it("replaces a dropped head with the most recently listed kept leaf", () => {
    const stored: ExportedMessageRepository = {
      headId: "orphan",
      messages: [
        { message: message("older-leaf"), parentId: "root" },
        { message: message("latest-leaf"), parentId: "root" },
        { message: message("root"), parentId: null },
        { message: message("orphan"), parentId: "missing" },
      ],
    };

    const { repository, droppedIds } = withoutOrphanedMessages(stored);

    expect(droppedIds).toEqual(["orphan"]);
    expect(repository.headId).toBe("latest-leaf");
    expect(repository.messages).toEqual(stored.messages.slice(0, 3));
    const imported = new MessageRepository();
    imported.import(repository);
    expect(imported.headId).toBe("latest-leaf");
    expect(imported.getMessages().map((m) => m.id)).toEqual([
      "root",
      "latest-leaf",
    ]);
    expect(imported.getMessage("older-leaf").parentId).toBe("root");
    expect(imported.export().messages).toHaveLength(3);
  });

  it("replaces a head that names no stored message with the most recently listed leaf", () => {
    const stored: ExportedMessageRepository = {
      headId: "never-stored",
      messages: [
        { message: message("root"), parentId: null },
        { message: message("leaf"), parentId: "root" },
      ],
    };

    const { repository, droppedIds } = withoutOrphanedMessages(stored);

    expect(droppedIds).toEqual([]);
    expect(repository).toEqual({ ...stored, headId: "leaf" });
    expect(() => new MessageRepository().import(stored)).toThrow();
    const imported = new MessageRepository();
    imported.import(repository);
    expect(imported.headId).toBe("leaf");
  });
});

describe("MessageRepository rejected operations", () => {
  it("keeps the old content when an update is rejected as a cycle", () => {
    const repository = new MessageRepository();
    const original = message("a");
    repository.addOrUpdateMessage(null, original);
    const before = snapshot(repository);

    expect(() =>
      repository.addOrUpdateMessage("a", message("a", "edited")),
    ).toThrow(/same id already exists in the parent tree/);

    expect(snapshot(repository)).toEqual(before);
    expect(repository.getMessage("a").message).toBe(original);
  });

  it("moves no child when the replacement is a descendant of the deleted message", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, message("a"));
    repository.addOrUpdateMessage("a", message("b"));
    repository.addOrUpdateMessage("a", message("c"));
    repository.addOrUpdateMessage("c", message("d"));
    const before = snapshot(repository);

    expect(() => repository.deleteMessage("a", "c")).toThrow(
      /Replacement is the deleted message or one of its descendants/,
    );
    expect(snapshot(repository)).toEqual(before);

    expect(() => repository.deleteMessage("a", "d")).toThrow(
      /Replacement is the deleted message or one of its descendants/,
    );
    expect(snapshot(repository)).toEqual(before);
    expect(repository.getMessage("b").parentId).toBe("a");
    expect(repository.getBranches("b")).toEqual(["b", "c"]);
  });

  it("rejects a message as its own replacement instead of leaving the head on it", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, message("a"));
    const before = snapshot(repository);

    expect(() => repository.deleteMessage("a", "a")).toThrow(
      /Replacement is the deleted message or one of its descendants/,
    );

    expect(snapshot(repository)).toEqual(before);
    expect(repository.getMessage("a").message.id).toBe("a");
  });
});

describe("MessageRepository deleteMessage", () => {
  it("selects the path to a replacement on another branch when the head moves to it", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, message("a"));
    repository.addOrUpdateMessage(null, message("b"));
    repository.addOrUpdateMessage(null, message("e"));
    repository.addOrUpdateMessage("a", message("c"));
    repository.switchToBranch("c");

    repository.deleteMessage("c", "b");
    expect(repository.headId).toBe("b");

    // Deleting the head falls back to its parent's last remaining child, here
    // the root message e, as it does for a head reached by switchToBranch
    repository.deleteMessage("b");
    expect(repository.headId).toBe("e");
    expect(repository.getMessages().map((m) => m.id)).toEqual(["e"]);
  });
});

describe("MessageRepository import order", () => {
  it.each([
    ["a1", ["u1", "a1"]],
    ["u1", ["u1"]],
  ])("keeps descendants when importing with head %s", (headId, visible) => {
    const repository = new MessageRepository();
    repository.import(
      ExportedMessageRepository.fromBranchableArray(
        [
          { parentId: null, message: message("u1") },
          { parentId: "u1", message: assistantMessage("a1") },
          { parentId: "a1", message: message("u2") },
          { parentId: "u2", message: assistantMessage("a2") },
          { parentId: "u1", message: assistantMessage("a1b") },
        ],
        { headId },
      ),
    );

    expect(repository.getMessages().map((item) => item.id)).toEqual(visible);
    expect(repository.headId).toBe(headId);
    expect(repository.export().headId).toBe(headId);
    expect(repository.export().messages.map((item) => item.message.id)).toEqual(
      ["u1", "a1", "u2", "a2", "a1b"],
    );
  });

  it("appends a sibling from an imported head with children", () => {
    const repository = new MessageRepository();
    repository.import(
      ExportedMessageRepository.fromBranchableArray(
        [
          { parentId: null, message: message("u2") },
          { parentId: "u2", message: assistantMessage("a2") },
        ],
        { headId: "u2" },
      ),
    );

    repository.addOrUpdateMessage("u2", assistantMessage("a2b"));

    expect(repository.headId).toBe("a2b");
    expect(repository.getMessages().map((item) => item.id)).toEqual([
      "u2",
      "a2b",
    ]);
    expect(repository.getBranches("a2b")).toEqual(["a2", "a2b"]);
    expect(repository.export().messages.map((item) => item.message.id)).toEqual(
      ["u2", "a2", "a2b"],
    );
    repository.switchToBranch("u2");
    expect(repository.headId).toBe("a2b");
  });

  it("imports a message listed before its parent", () => {
    const repository = new MessageRepository();
    repository.import({
      messages: [
        { message: message("child"), parentId: "parent" },
        { message: message("parent"), parentId: null },
      ],
    });

    expect(repository.headId).toBe("child");
    expect(repository.getMessages().map((m) => m.id)).toEqual([
      "parent",
      "child",
    ]);
  });

  it("keeps the listed order for a message whose parent the repository holds", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, message("p"));
    const newer = message("c", "newer");

    repository.import({
      headId: "c",
      messages: [
        { message: message("c"), parentId: "p" },
        { message: newer, parentId: null },
        { message: message("p"), parentId: null },
      ],
    });

    expect(repository.getMessages()).toEqual([newer]);
  });

  it("heads a history stored out of order at its latest message", () => {
    const repository = new MessageRepository();
    repository.import({
      messages: [
        { message: message("question"), parentId: null },
        { message: message("follow-up"), parentId: "paused" },
        { message: message("answer"), parentId: "follow-up" },
        { message: message("paused"), parentId: "question" },
      ],
    });

    expect(repository.headId).toBe("answer");
    expect(repository.getMessages().map((m) => m.id)).toEqual([
      "question",
      "paused",
      "follow-up",
      "answer",
    ]);
  });
});

const assistantMessage = (id: string, isOptimistic = false): ThreadMessage => ({
  id,
  createdAt: new Date(0),
  role: "assistant",
  content: [{ type: "text", text: id }],
  status: { type: "complete", reason: "stop" },
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
    ...(isOptimistic ? { isOptimistic: true } : {}),
  },
});

const roundTrip = (repository: MessageRepository) => {
  const restored = new MessageRepository();
  restored.import(repository.export());
  return restored;
};

describe("MessageRepository export with an optimistic head", () => {
  it("falls back to a later persisted sibling when a selected running branch has no earlier one", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("u"));
    repository.addOrUpdateMessage("u", {
      ...assistantMessage("placeholder", true),
      status: { type: "running" },
    });
    repository.addOrUpdateMessage("u", assistantMessage("later"));
    expect(repository.headId).toBe("placeholder");

    expect(repository.export().headId).toBe("later");
    const restored = roundTrip(repository);
    expect(restored.getMessages().map((m) => m.id)).toEqual(["u", "later"]);
    expect(restored.getBranches("later")).toEqual(["later"]);
  });

  it("keeps the saved answer before a selected optimistic branch over a later sibling", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("u"));
    repository.addOrUpdateMessage("u", assistantMessage("answer"));
    repository.addOrUpdateMessage("u", {
      ...assistantMessage("placeholder", true),
      status: { type: "running" },
    });
    repository.switchToBranch("placeholder");
    repository.addOrUpdateMessage("u", assistantMessage("later"));
    expect(repository.headId).toBe("placeholder");

    expect(repository.export().headId).toBe("answer");
    const restored = roundTrip(repository);
    expect(restored.getMessages().map((m) => m.id)).toEqual(["u", "answer"]);
  });

  it("keeps a persisted sibling of the optimistic head through export and import", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("u"));
    repository.addOrUpdateMessage("u", assistantMessage("placeholder", true));
    repository.addOrUpdateMessage("u", assistantMessage("a"));
    expect(repository.headId).toBe("placeholder");

    expect(repository.export().headId).toBe("a");

    const restored = roundTrip(repository);
    expect(restored.getMessages().map((m) => m.id)).toEqual(["u", "a"]);
    expect(restored.getBranches("a")).toEqual(["a"]);
  });

  it("exports a persisted root sibling as the head when the optimistic head is a root message", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("a"));
    repository.addOrUpdateMessage(null, assistantMessage("placeholder", true));
    repository.switchToBranch("placeholder");

    expect(repository.export().headId).toBe("a");
    expect(
      roundTrip(repository)
        .getMessages()
        .map((m) => m.id),
    ).toEqual(["a"]);
  });

  it("follows a persisted branch below the optimistic head's ancestor to its leaf", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("u"));
    repository.addOrUpdateMessage("u", assistantMessage("a1"));
    repository.addOrUpdateMessage("a1", assistantMessage("u2"));
    repository.addOrUpdateMessage("u", assistantMessage("placeholder", true));
    repository.switchToBranch("placeholder");

    expect(repository.export().headId).toBe("u2");
    expect(
      roundTrip(repository)
        .getMessages()
        .map((m) => m.id),
    ).toEqual(["u", "a1", "u2"]);
  });

  it("follows a persisted message's selected child, not its last child", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("u"));
    repository.addOrUpdateMessage("u", assistantMessage("a1"));
    repository.addOrUpdateMessage("a1", assistantMessage("b1"));
    repository.addOrUpdateMessage("a1", assistantMessage("b2"));
    repository.switchToBranch("b1");
    repository.addOrUpdateMessage("u", assistantMessage("placeholder", true));
    repository.switchToBranch("placeholder");

    expect(repository.export().headId).toBe("b1");
    const restored = roundTrip(repository);
    expect(restored.getMessages().map((m) => m.id)).toEqual(["u", "a1", "b1"]);
    expect(restored.getBranches("b1")).toEqual(["b1", "b2"]);
  });

  it("follows the selected optimistic chain to its persisted descendant before a later sibling", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("u"));
    repository.addOrUpdateMessage("u", assistantMessage("o1", true));
    repository.addOrUpdateMessage("o1", assistantMessage("d"));
    repository.addOrUpdateMessage("o1", assistantMessage("o2", true));
    repository.switchToBranch("o2");
    repository.addOrUpdateMessage("u", assistantMessage("s"));
    expect(repository.headId).toBe("o2");

    expect(repository.export().headId).toBe("d");
    const restored = roundTrip(repository);
    expect(restored.getMessages().map((m) => m.id)).toEqual(["u", "d"]);
    expect(restored.getBranches("d")).toEqual(["d", "s"]);
  });

  it("follows the selected persisted child below an optimistic message, not its last child", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("a"));
    repository.addOrUpdateMessage("a", assistantMessage("o", true));
    repository.addOrUpdateMessage("o", assistantMessage("b"));
    repository.addOrUpdateMessage("o", assistantMessage("c"));
    repository.addOrUpdateMessage("b", assistantMessage("p", true));
    repository.addOrUpdateMessage(null, assistantMessage("p", true));
    expect(repository.headId).toBe("p");

    expect(repository.export().headId).toBe("b");
    const restored = roundTrip(repository);
    expect(restored.getMessages().map((m) => m.id)).toEqual(["a", "b"]);
    expect(restored.getBranches("b")).toEqual(["b", "c"]);
  });

  it("exports the persisted ancestor when nothing persisted lies below it", () => {
    const repository = new MessageRepository();
    repository.addOrUpdateMessage(null, assistantMessage("u"));
    repository.addOrUpdateMessage("u", assistantMessage("placeholder", true));
    expect(repository.headId).toBe("placeholder");

    expect(repository.export().headId).toBe("u");
  });
});
