import { describe, expect, it, vi } from "vitest";
import type { ModelContextProvider } from "../../model-context/types";
import {
  ExportedMessageRepository,
  MessageRepository,
} from "../../runtime/utils/message-repository";
import type { ThreadMessage, ThreadUserMessage } from "../../types/message";
import type { ExternalStoreAdapter } from "./external-store-adapter";
import { ExternalStoreThreadRuntimeCore } from "./external-store-thread-runtime-core";

const contextProvider: ModelContextProvider = {
  getModelContext: () => ({}),
};

const messages = ExportedMessageRepository.fromArray([
  { id: "u1", role: "user", content: "first" },
  { id: "a1", role: "assistant", content: "first reply" },
  { id: "u2", role: "user", content: "second" },
  { id: "a2", role: "assistant", content: "second reply" },
  { id: "u3", role: "user", content: "third" },
  { id: "a3", role: "assistant", content: "third reply" },
]).messages.map(({ message }) => message);

const replacement = ExportedMessageRepository.fromArray([
  { id: "a1b", role: "assistant", content: "replacement" },
]).messages[0]!.message;

const adapter = (items: readonly ThreadMessage[]) =>
  ({
    messages: items,
    onNew: async () => {},
    adapters: { feedback: { submit: vi.fn() } },
  }) as ExternalStoreAdapter;

const createRuntime = (items: readonly ThreadMessage[]) =>
  new ExternalStoreThreadRuntimeCore(contextProvider, adapter(items));

const exportedIds = (runtime: ExternalStoreThreadRuntimeCore) =>
  runtime.export().messages.map(({ message }) => message.id);

describe("external-store host deletions from the middle of a message array", () => {
  it("evicts a dropped message and its feedback", () => {
    const initial = messages.slice(0, 4);
    const runtime = createRuntime(initial);
    runtime.submitFeedback({ messageId: "a1", type: "positive" });

    runtime.__internal_setAdapter(adapter([initial[0]!, ...initial.slice(2)]));

    expect(runtime.getBranches("u2")).toEqual(["u2"]);
    expect(exportedIds(runtime)).toEqual(["u1", "u2", "a2"]);
    expect(runtime.getMessageById("a1")).toBeUndefined();

    runtime.__internal_setAdapter(adapter(initial));
    expect(
      runtime.getMessageById("a1")?.message.metadata.submittedFeedback,
    ).toBeUndefined();
  });

  it("evicts both messages skipped by a deeper relink", () => {
    const runtime = createRuntime(messages);

    runtime.__internal_setAdapter(
      adapter([messages[0]!, messages[1]!, messages[4]!, messages[5]!]),
    );

    expect(runtime.getBranches("u3")).toEqual(["u3"]);
    expect(exportedIds(runtime)).toEqual(["u1", "a1", "u3", "a3"]);
    expect(runtime.getMessageById("u2")).toBeUndefined();
    expect(runtime.getMessageById("a2")).toBeUndefined();
  });

  it("keeps a replaced message as a sibling", () => {
    const runtime = createRuntime(messages.slice(0, 4));

    runtime.__internal_setAdapter(
      adapter([messages[0]!, replacement, messages[2]!, messages[3]!]),
    );

    expect(runtime.getBranches("a1b")).toEqual(["a1", "a1b"]);
    expect(exportedIds(runtime)).toContain("a1");
  });

  it("keeps messages when the host republishes the same path", () => {
    const initial = messages.slice(0, 4);
    const runtime = createRuntime(initial);

    runtime.__internal_setAdapter(adapter([...initial]));

    expect(exportedIds(runtime)).toEqual(["u1", "a1", "u2", "a2"]);
    expect(runtime.getBranches("u2")).toEqual(["u2"]);
  });
});

describe("external-store trailing user id swap during a run", () => {
  const prefix = messages.slice(0, 2);
  const user: ThreadUserMessage = {
    id: "u2",
    role: "user",
    createdAt: new Date(0),
    content: [{ type: "text", text: "second" }],
    attachments: [],
    metadata: { custom: {} },
  };
  const history = [...prefix, user];

  const storeWithRun = (
    items: readonly ThreadMessage[],
    setMessages?: (messages: readonly ThreadMessage[]) => void,
  ) =>
    ({
      messages: items,
      isRunning: true,
      onNew: async () => {},
      onCancel: vi.fn(),
      ...(setMessages ? { setMessages } : {}),
    }) as ExternalStoreAdapter;

  it("evicts the stale client id so Stop does not write it back", () => {
    const renamed = [
      ...structuredClone(prefix),
      { ...structuredClone(user), id: "u2srv" },
    ];
    const setMessages = vi.fn();
    const runtime = new ExternalStoreThreadRuntimeCore(
      contextProvider,
      storeWithRun(history, setMessages),
    );

    runtime.__internal_setAdapter(storeWithRun(renamed, setMessages));

    vi.useFakeTimers({ toFake: ["setTimeout"] });
    try {
      runtime.cancelRun();
      vi.runAllTimers();
    } finally {
      vi.useRealTimers();
    }

    expect(runtime.composer.text).toBe("second");
    expect(runtime.getMessageById("u2")).toBeUndefined();
    expect(exportedIds(runtime)).not.toContain("u2");
    expect(exportedIds(runtime)).not.toContain("u2srv");
    expect(setMessages).toHaveBeenCalledExactlyOnceWith(renamed.slice(0, 2));
  });

  it("keeps a trailing user with different text as a sibling branch", () => {
    const edited: ThreadUserMessage = {
      ...user,
      id: "u3",
      content: [{ type: "text", text: "other" }],
    };
    const runtime = new ExternalStoreThreadRuntimeCore(
      contextProvider,
      storeWithRun(history),
    );
    runtime.__internal_setAdapter(storeWithRun([...prefix, edited]));

    expect(runtime.getMessageById("u2")).toBeDefined();
    expect(runtime.getBranches("u3")).toEqual(["u2", "u3"]);
  });

  const attachment = {
    id: "photo",
    name: "photo.png",
    type: "image",
    status: { type: "complete" },
    content: [],
  } satisfies ThreadUserMessage["attachments"][number];

  it.each([
    {
      edit: "attachment content",
      payload: (image: string) => ({
        attachments: [
          { ...attachment, content: [{ type: "image", image } as const] },
        ],
      }),
    },
    {
      edit: "attached file",
      payload: (bytes: string) => ({
        attachments: [{ ...attachment, file: new File([bytes], "photo.png") }],
      }),
    },
    {
      edit: "inline image",
      payload: (image: string) => ({
        content: [...user.content, { type: "image", image } as const],
      }),
    },
    {
      edit: "quote",
      payload: (text: string) => ({
        metadata: { custom: { quote: { text, messageId: "a1" } } },
      }),
    },
  ])("keeps both siblings when only the $edit changes", ({ payload }) => {
    const original = { ...user, ...payload("first") };
    const edited = { ...user, id: "u3", ...payload("other") };
    const runtime = new ExternalStoreThreadRuntimeCore(
      contextProvider,
      storeWithRun([...prefix, original]),
    );
    runtime.__internal_setAdapter(storeWithRun([...prefix, edited]));

    expect(runtime.getBranches("u3")).toEqual(["u2", "u3"]);
  });

  it("evicts only the matching sibling when the host recopies its attachment", () => {
    const original = { ...user, attachments: [attachment] };
    const runtime = createRuntime([...prefix, { ...user, id: "other" }]);
    runtime.__internal_setAdapter(storeWithRun([...prefix, original]));
    runtime.__internal_setAdapter(
      storeWithRun([...prefix, { ...structuredClone(original), id: "u2srv" }]),
    );

    expect(runtime.getBranches("u2srv")).toEqual(["other", "u2srv"]);
  });

  it("keeps all siblings when two existing users match the incoming tail", () => {
    const runtime = createRuntime([...prefix, { ...user, id: "other" }]);
    runtime.__internal_setAdapter(adapter(history));
    runtime.__internal_setAdapter(storeWithRun(history));
    runtime.__internal_setAdapter(
      storeWithRun([...prefix, { ...user, id: "u2srv" }]),
    );

    expect(runtime.getBranches("u2srv")).toEqual(["other", "u2", "u2srv"]);
  });

  it("keeps the previous tail's id when it belongs to the replacement repository", () => {
    const runtime = new ExternalStoreThreadRuntimeCore(
      contextProvider,
      storeWithRun(history),
    );
    const repository = new MessageRepository();
    repository.import(ExportedMessageRepository.fromArray(history));
    runtime.__internal_setAdapter({
      ...storeWithRun([...prefix, { ...user, id: "u2srv" }]),
      unstable_messageRepositoryInstance: repository,
    });

    expect(runtime.getBranches("u2srv")).toEqual(["u2", "u2srv"]);
  });
});
