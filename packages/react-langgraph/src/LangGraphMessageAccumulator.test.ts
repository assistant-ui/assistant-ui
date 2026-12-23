// @vitest-environment node

import { describe, expect, it } from "vitest";

import { appendLangChainChunk } from "./appendLangChainChunk";
import { LangGraphMessageAccumulator } from "./LangGraphMessageAccumulator";
import type {
  LangChainMessage,
  LangChainMessageChunk,
  UIMessage,
} from "./types";

const makeUIMessage = (
  id: string,
  name: string,
  props: Record<string, unknown> = {},
  extra?: NonNullable<UIMessage["metadata"]>,
): UIMessage => ({
  type: "ui",
  id,
  name,
  props,
  ...(extra !== undefined && { metadata: extra }),
});

describe("LangGraphMessageAccumulator UI reducer", () => {
  it("appends new UI messages by id", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart", { value: 1 }));
    acc.applyUIUpdate(makeUIMessage("ui-2", "table", { rows: [] }));

    expect(acc.getUIMessages()).toHaveLength(2);
    expect(acc.getUIMessages()[0]!.id).toBe("ui-1");
    expect(acc.getUIMessages()[1]!.name).toBe("table");
  });

  it("replaces an existing UI message when merge is not set", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart", { a: 1, b: 2 }));
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart", { c: 3 }));

    expect(acc.getUIMessages()).toHaveLength(1);
    expect(acc.getUIMessages()[0]!.props).toEqual({ c: 3 });
  });

  it("shallow-merges props when metadata.merge is true", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart", { a: 1, b: 2 }));
    acc.applyUIUpdate(
      makeUIMessage("ui-1", "chart", { b: 99, c: 3 }, { merge: true }),
    );

    expect(acc.getUIMessages()).toHaveLength(1);
    expect(acc.getUIMessages()[0]!.props).toEqual({ a: 1, b: 99, c: 3 });
  });

  it("removes a UI message on remove-ui", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart"));
    acc.applyUIUpdate(makeUIMessage("ui-2", "table"));
    acc.applyUIUpdate({ type: "remove-ui", id: "ui-1" });

    expect(acc.getUIMessages().map((u) => u.id)).toEqual(["ui-2"]);
  });

  it("returns a new array reference on every mutation", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    const a = acc.getUIMessages();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart"));
    const b = acc.getUIMessages();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart", { x: 1 }));
    const c = acc.getUIMessages();
    acc.applyUIUpdate({ type: "remove-ui", id: "ui-1" });
    const d = acc.getUIMessages();

    expect(a).not.toBe(b);
    expect(b).not.toBe(c);
    expect(c).not.toBe(d);
  });

  it("replaces UI messages wholesale via replaceUIMessages", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart"));
    const next = [makeUIMessage("ui-2", "table"), makeUIMessage("ui-3", "map")];
    acc.replaceUIMessages(next);

    expect(acc.getUIMessages().map((u) => u.id)).toEqual(["ui-2", "ui-3"]);
  });

  it("persists initial UI messages passed via the constructor", () => {
    const initial = [makeUIMessage("ui-1", "chart")];
    const acc = new LangGraphMessageAccumulator<LangChainMessage>({
      initialUIMessages: initial,
    });

    expect(acc.getUIMessages()).toEqual(initial);
    // defensive copy
    initial.push(makeUIMessage("ui-2", "table"));
    expect(acc.getUIMessages()).toHaveLength(1);
  });

  it("clear() drops both messages and UI state", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([{ id: "m-1", type: "ai", content: "hi" }]);
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart"));
    acc.clear();

    expect(acc.getMessages()).toHaveLength(0);
    expect(acc.getUIMessages()).toHaveLength(0);
  });

  it("accepts an array of updates, mirroring upstream reducer", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate([
      makeUIMessage("ui-1", "chart", { a: 1 }),
      makeUIMessage("ui-2", "table", { rows: 10 }),
      { type: "remove-ui", id: "ui-1" },
    ]);

    expect(acc.getUIMessages().map((u) => u.id)).toEqual(["ui-2"]);
  });

  it("merges batch updates forward against the running state", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart", { a: 1, b: 2 }));

    acc.applyUIUpdate([
      makeUIMessage("ui-1", "chart", { b: 99 }, { merge: true }),
      makeUIMessage("ui-1", "chart", { c: 3 }, { merge: true }),
    ]);

    expect(acc.getUIMessages()).toHaveLength(1);
    expect(acc.getUIMessages()[0]!.props).toEqual({ a: 1, b: 99, c: 3 });
  });

  it("handles batch remove + later-element update without index aliasing", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate([
      makeUIMessage("ui-1", "chart", { v: 1 }),
      makeUIMessage("ui-2", "table", { rows: 10 }),
    ]);

    acc.applyUIUpdate([
      { type: "remove-ui", id: "ui-1" },
      makeUIMessage("ui-2", "table", { rows: 999 }),
    ]);

    expect(acc.getUIMessages()).toHaveLength(1);
    expect(acc.getUIMessages()[0]!.id).toEqual("ui-2");
    expect(acc.getUIMessages()[0]!.props).toEqual({ rows: 999 });
  });

  it("treats non-object metadata as non-merge", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart", { a: 1 }));
    // Cast — runtime payloads from the wire could be malformed.
    acc.applyUIUpdate({
      type: "ui",
      id: "ui-1",
      name: "chart",
      props: { b: 2 },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      metadata: "bogus" as any,
    });

    expect(acc.getUIMessages()[0]!.props).toEqual({ b: 2 });
  });

  it("returns defensive copies that cannot corrupt internal state", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();

    // getUIMessages returns a copy
    acc.applyUIUpdate(makeUIMessage("ui-1", "chart"));
    const fromGetter = acc.getUIMessages();
    fromGetter.push(makeUIMessage("fake-1", "table"));
    expect(acc.getUIMessages()).toHaveLength(1);

    // applyUIUpdate return is a copy
    const fromApply = acc.applyUIUpdate(makeUIMessage("ui-2", "chart"));
    fromApply.push(makeUIMessage("fake-2", "table"));
    expect(acc.getUIMessages()).toHaveLength(2);

    // replaceUIMessages return is a copy
    const fromReplace = acc.replaceUIMessages([makeUIMessage("ui-3", "chart")]);
    fromReplace.push(makeUIMessage("fake-3", "table"));
    expect(acc.getUIMessages()).toHaveLength(1);
    expect(acc.getUIMessages()[0]!.id).toBe("ui-3");
  });
});

describe("LangGraphMessageAccumulator remove messages", () => {
  it("deletes the message with the matching id on type:remove", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([
      { id: "user-1", type: "human", content: "hi" },
      { id: "ai-1", type: "ai", content: "to be pruned" },
      { id: "ai-2", type: "ai", content: "kept" },
    ]);

    acc.addMessages([
      { id: "ai-1", type: "remove" } as unknown as LangChainMessage,
    ]);

    expect(acc.getMessages().map((m) => m.id)).toEqual(["user-1", "ai-2"]);
  });

  it("is a no-op when the remove id is not present", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([{ id: "ai-1", type: "ai", content: "kept" }]);

    acc.addMessages([
      { id: "missing", type: "remove" } as unknown as LangChainMessage,
    ]);

    expect(acc.getMessages().map((m) => m.id)).toEqual(["ai-1"]);
  });

  it("clears the metadata for the removed id", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessageWithMetadata(
      { id: "ai-1", type: "ai", content: "to be pruned" },
      { langgraph_node: "agent" },
    );

    acc.addMessages([
      { id: "ai-1", type: "remove" } as unknown as LangChainMessage,
    ]);

    expect(acc.getMessages().map((m) => m.id)).toEqual([]);
    expect(acc.getMetadataMap().get("ai-1")).toBeUndefined();
  });

  it("honors type:remove via addMessageWithMetadata", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([
      { id: "ai-1", type: "ai", content: "pruned" },
      { id: "ai-2", type: "ai", content: "kept" },
    ]);

    acc.addMessageWithMetadata(
      { id: "ai-1", type: "remove" } as unknown as LangChainMessage,
      { langgraph_node: "agent" },
    );

    expect(acc.getMessages().map((m) => m.id)).toEqual(["ai-2"]);
    expect(acc.getMetadataMap().get("ai-1")).toBeUndefined();
  });

  it("clears all messages and metadata on the REMOVE_ALL_MESSAGES sentinel", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessageWithMetadata(
      { id: "ai-1", type: "ai", content: "old" },
      { langgraph_node: "agent" },
    );
    acc.addMessages([{ id: "ai-2", type: "ai", content: "old too" }]);

    acc.addMessages([
      { id: "__remove_all__", type: "remove" } as unknown as LangChainMessage,
    ]);

    expect(acc.getMessages()).toEqual([]);
    expect(acc.getMetadataMap().size).toBe(0);

    acc.addMessages([{ id: "sum-1", type: "ai", content: "summary" }]);
    expect(acc.getMessages().map((m) => m.id)).toEqual(["sum-1"]);
  });
});

describe("LangGraphMessageAccumulator reconcileMessages", () => {
  it("updates message content from server snapshot", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([{ id: "ai-1", type: "ai", content: "Streaming partial" }]);
    const result = acc.reconcileMessages([
      { id: "ai-1", type: "ai", content: "Final server content" },
    ]);
    const ai1 = result.find((m) => m.id === "ai-1");
    expect(ai1!.content).toBe("Final server content");
  });

  it("preserves accumulator-only messages not in server snapshot", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([
      { id: "ai-1", type: "ai", content: "Parent msg" },
      { id: "sub-ai-1", type: "ai", content: "Subgraph msg" },
    ]);
    const result = acc.reconcileMessages([
      { id: "ai-1", type: "ai", content: "Parent updated" },
    ]);
    expect(result).toHaveLength(2);
    expect(result.find((m) => m.id === "ai-1")!.content).toBe("Parent updated");
    expect(result.find((m) => m.id === "sub-ai-1")!.content).toBe(
      "Subgraph msg",
    );
  });

  it("preserves metadata for all surviving messages", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessageWithMetadata(
      { id: "ai-1", type: "ai", content: "Hello" },
      { langgraph_node: "agent", ls_model_name: "claude-sonnet-4-6" },
    );
    acc.addMessageWithMetadata(
      { id: "sub-ai-1", type: "ai", content: "Sub" },
      { langgraph_node: "sub_agent" },
    );
    acc.reconcileMessages([{ id: "ai-1", type: "ai", content: "Hello world" }]);
    const metadata = acc.getMetadataMap();
    expect(metadata.get("ai-1")).toEqual({
      langgraph_node: "agent",
      ls_model_name: "claude-sonnet-4-6",
    });
    // Subgraph message metadata preserved since the message still exists
    expect(metadata.get("sub-ai-1")).toEqual({ langgraph_node: "sub_agent" });
  });

  it("adds new messages from server snapshot", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([{ id: "ai-1", type: "ai", content: "Hello" }]);
    const result = acc.reconcileMessages([
      { id: "ai-1", type: "ai", content: "Hello updated" },
      { id: "ai-2", type: "ai", content: "New from server" },
    ]);
    expect(result).toHaveLength(2);
    expect(result.find((m) => m.id === "ai-2")!.content).toBe(
      "New from server",
    );
  });

  it("returns a fresh array reference", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([{ id: "ai-1", type: "ai", content: "A" }]);
    const result = acc.reconcileMessages([
      { id: "ai-1", type: "ai", content: "B" },
    ]);
    result.push({ id: "fake", type: "ai", content: "injected" });
    expect(acc.getMessages()).toHaveLength(1);
  });

  it("preserves insertion order when updating existing messages", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([
      { id: "user-1", type: "human", content: "hi" },
      { id: "ai-1", type: "ai", content: "partial" },
      {
        id: "tool-1",
        type: "tool",
        content: "result",
        tool_call_id: "tc-1",
        name: "tool-1",
        status: "success",
      },
    ]);
    const result = acc.reconcileMessages([
      { id: "user-1", type: "human", content: "hi" },
      { id: "ai-1", type: "ai", content: "final" },
    ]);
    expect(result.map((m) => m.id)).toEqual(["user-1", "ai-1", "tool-1"]);
  });

  it("handles empty server snapshot by preserving all accumulator state", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([{ id: "ai-1", type: "ai", content: "preserved" }]);
    const result = acc.reconcileMessages([]);
    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe("ai-1");
  });
});

describe("LangGraphMessageAccumulator values-path appendMessage", () => {
  const partialJson = '{"city":';

  const streamedChunk = (): LangChainMessageChunk => ({
    id: "ai-1",
    type: "AIMessageChunk",
    content: "",
    tool_call_chunks: [
      {
        id: "call-1",
        index: 0,
        name: "weather",
        args_json: partialJson,
      },
    ],
  });

  const fullAiMessage = (): Extract<LangChainMessage, { type: "ai" }> => ({
    id: "ai-1",
    type: "ai",
    content: "",
    tool_calls: [
      {
        id: "call-1",
        index: 0,
        name: "weather",
        args: { city: "Tokyo" },
      },
    ],
  });

  const createAccumulator = () =>
    new LangGraphMessageAccumulator<LangChainMessage>({
      appendMessage: appendLangChainChunk,
    });

  it("carries streamed partial_json through replaceMessages", () => {
    const acc = createAccumulator();
    acc.addMessages([streamedChunk() as unknown as LangChainMessage]);

    const result = acc.replaceMessages([fullAiMessage()]);

    expect(result[0]).toMatchObject({
      type: "ai",
      tool_calls: [
        {
          args: { city: "Tokyo" },
          partial_json: partialJson,
        },
      ],
    });
  });

  it.each(["ai-1", "__remove_all__"])(
    "does not carry removed streamed state into a reused id after %s",
    (removedId) => {
      const acc = createAccumulator();
      acc.addMessages([streamedChunk() as unknown as LangChainMessage]);
      const replacement = fullAiMessage();

      expect(
        acc.replaceMessages([
          { id: removedId, type: "remove" } as unknown as LangChainMessage,
          replacement,
        ]),
      ).toEqual([replacement]);
    },
  );
  it("carries streamed partial_json through reconcileMessages", () => {
    const acc = createAccumulator();
    acc.addMessages([streamedChunk() as unknown as LangChainMessage]);

    const result = acc.reconcileMessages([fullAiMessage()]);

    expect(result[0]).toMatchObject({
      type: "ai",
      tool_calls: [
        {
          args: { city: "Tokyo" },
          partial_json: partialJson,
        },
      ],
    });
  });

  it("drops ids absent from a replaceMessages snapshot", () => {
    const acc = createAccumulator();
    acc.addMessages([
      { id: "ai-1", type: "ai", content: "first" },
      { id: "ai-2", type: "ai", content: "second" },
    ]);

    const result = acc.replaceMessages([
      { id: "ai-1", type: "ai", content: "replacement" },
    ]);

    expect(result).toEqual([
      { id: "ai-1", type: "ai", content: "replacement" },
    ]);
  });

  it("preserves accumulator-only messages through reconcileMessages", () => {
    const acc = createAccumulator();
    acc.addMessages([
      { id: "ai-1", type: "ai", content: "first" },
      { id: "ai-2", type: "ai", content: "accumulator only" },
    ]);

    const result = acc.reconcileMessages([
      { id: "ai-1", type: "ai", content: "server" },
    ]);

    expect(result).toEqual([
      { id: "ai-1", type: "ai", content: "server" },
      { id: "ai-2", type: "ai", content: "accumulator only" },
    ]);
  });

  it("passes new and non-ai messages through unchanged on both values paths", () => {
    const aiMessage: LangChainMessage = {
      id: "ai-1",
      type: "ai",
      content: "new",
    };
    const humanMessage: LangChainMessage = {
      id: "human-1",
      type: "human",
      content: "hello",
    };

    const replaceAccumulator = createAccumulator();
    expect(
      replaceAccumulator.replaceMessages([aiMessage, humanMessage]),
    ).toEqual([aiMessage, humanMessage]);

    const reconcileAccumulator = createAccumulator();
    expect(
      reconcileAccumulator.reconcileMessages([aiMessage, humanMessage]),
    ).toEqual([aiMessage, humanMessage]);
  });

  it("honors type:remove and REMOVE_ALL_MESSAGES in reconcileMessages", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessageWithMetadata(
      { id: "ai-1", type: "ai", content: "first" },
      { langgraph_node: "agent" },
    );
    acc.addMessageWithMetadata(
      { id: "ai-2", type: "ai", content: "second" },
      { langgraph_node: "agent" },
    );

    const afterSingle = acc.reconcileMessages([
      { id: "ai-1", type: "remove" } as unknown as LangChainMessage,
    ]);
    expect(afterSingle.map((m) => m.id)).toEqual(["ai-2"]);
    expect(acc.getMetadataMap().get("ai-1")).toBeUndefined();
    expect(acc.getMetadataMap().get("ai-2")).toEqual({
      langgraph_node: "agent",
    });

    const afterAll = acc.reconcileMessages([
      { id: "__remove_all__", type: "remove" } as unknown as LangChainMessage,
      { id: "sum-1", type: "ai", content: "summary" },
    ]);
    expect(afterAll.map((m) => m.id)).toEqual(["sum-1"]);
    expect(acc.getMetadataMap().size).toBe(0);
  });

  it("honors type:remove and REMOVE_ALL_MESSAGES in replaceMessages", () => {
    const acc = new LangGraphMessageAccumulator<LangChainMessage>();
    acc.addMessages([{ id: "old", type: "ai", content: "old" }]);

    const afterSingle = acc.replaceMessages([
      { id: "m1", type: "human", content: "hi" },
      { id: "m2", type: "ai", content: "drop me" },
      { id: "m2", type: "remove" } as unknown as LangChainMessage,
    ]);
    expect(afterSingle.map((m) => m.id)).toEqual(["m1"]);

    const afterAll = acc.replaceMessages([
      { id: "m1", type: "human", content: "hi" },
      { id: "__remove_all__", type: "remove" } as unknown as LangChainMessage,
      { id: "sum-1", type: "ai", content: "summary" },
    ]);
    expect(afterAll.map((m) => m.id)).toEqual(["sum-1"]);
  });
});
