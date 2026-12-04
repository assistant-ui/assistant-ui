import { describe, expect, it } from "vitest";
import type {
  ThreadAssistantMessage,
  ToolCallMessagePart,
} from "@assistant-ui/core";
import {
  mergeSnapshotAssistantContent,
  preserveToolResults,
} from "./snapshot-content";

const call = (
  toolCallId: string,
  fields: Partial<ToolCallMessagePart> = {},
): ToolCallMessagePart => ({
  type: "tool-call",
  toolCallId,
  toolName: "lookup",
  args: {},
  argsText: "{}",
  ...fields,
});

const assistant = (
  id: string,
  content: ThreadAssistantMessage["content"],
  status: ThreadAssistantMessage["status"] = {
    type: "complete",
    reason: "stop",
  },
): ThreadAssistantMessage => ({
  id,
  role: "assistant",
  createdAt: new Date(0),
  content,
  status,
  metadata: {
    unstable_annotations: [],
    unstable_data: [],
    unstable_state: null,
    steps: [],
    custom: {},
  },
});

const policy = {
  showThinking: true,
  snapshotHasReasoning: false,
  snapshotHasActivity: false,
};

describe("preserveToolResults", () => {
  it("fills absent results and restores an approval from the supplied decision source", () => {
    const result = { result: 0, isError: false, artifact: "local" };
    const approval = { id: "gate", approved: false };
    const previous = [call("one", result), call("two", { result: "old" })];
    const next = [
      call("two", { result: "fresh" }),
      call("one", { approval: { id: "gate" } }),
    ];
    expect(
      preserveToolResults(previous, next, [call("one", { approval })]),
    ).toEqual([next[0], call("one", { ...result, approval })]);
    expect(preserveToolResults(previous, next)).toEqual([
      next[0],
      call("one", { ...result, approval: { id: "gate" } }),
    ]);
  });

  it("carries interactions into a nested call only when its incoming log is absent", () => {
    const log = {
      entries: [{ type: "action", occurredAt: 1, payload: { choice: "keep" } }],
    } as const;
    const previous = [
      call("one", { unstable_interactions: log }),
      call("two", { unstable_interactions: log }),
    ];
    const two = call("two", { unstable_interactions: { entries: [] } });
    const snapshot = (one: ToolCallMessagePart) => [
      call("parent", { messages: [assistant("sub", [one, two])] }),
    ];
    expect(preserveToolResults(previous, snapshot(call("one")))).toEqual(
      snapshot(call("one", { unstable_interactions: log })),
    );
  });
});

describe("mergeSnapshotAssistantContent", () => {
  it("keeps missing local parts at their original anchors and honors snapshot-wide presence flags", () => {
    const text = { type: "text", text: "intro" } as const;
    const reasoning = { type: "reasoning", text: "thinking" } as const;
    const activity = {
      type: "data",
      name: "agui-activity/progress",
      data: 1,
    } as const;
    const local = { type: "data", name: "local", data: 2 } as const;
    const keep = call("keep");
    const previous = [reasoning, text, keep, call("drop"), activity, local];
    const next = [text, { ...local, data: 3 }];
    const options = { ...policy, keepMissingToolCalls: new Set(["keep"]) };
    expect(mergeSnapshotAssistantContent(previous, next, options)).toEqual([
      reasoning,
      text,
      keep,
      activity,
      next[1],
    ]);
    expect(
      mergeSnapshotAssistantContent(previous, next, {
        ...options,
        snapshotHasReasoning: true,
        snapshotHasActivity: true,
      }),
    ).toEqual([text, keep, next[1]]);
  });

  it("applies a flattened result to its nested owner and honors an explicitly empty transcript", () => {
    const sub = assistant("sub", [call("child")]);
    const previous = [call("parent", { messages: [sub] })];
    const child = call("child", {
      result: null,
      artifact: "server",
      isError: true,
    });
    expect(
      mergeSnapshotAssistantContent(previous, [call("parent"), child], policy),
    ).toEqual([call("parent", { messages: [{ ...sub, content: [child] }] })]);
    const cleared = call("parent", { messages: [] });
    expect(
      mergeSnapshotAssistantContent(previous, [cleared, child], policy),
    ).toEqual([cleared]);
  });

  it.each([true, false])(
    "passes showThinking=%s into nested transcript merges",
    (showThinking) => {
      const reasoning = {
        type: "reasoning",
        text: "nested reasoning",
      } as const;
      const text = { type: "text", text: "full text" } as const;
      const parent = (content: ThreadAssistantMessage["content"]) =>
        call("parent", { messages: [assistant("sub", content)] });
      expect(
        mergeSnapshotAssistantContent(
          [parent([reasoning, text])],
          [parent([{ type: "text", text: "full" }])],
          { ...policy, showThinking, snapshotHasReasoning: true },
        ),
      ).toEqual([parent(showThinking ? [reasoning, text] : [text])]);
    },
  );

  it("retains prior nested messages and status only when importing a snapshot", () => {
    const old = assistant("old", []);
    const fresh = assistant("fresh", []);
    const saved = assistant("sub", [call("child", { result: "done" })]);
    const pending = assistant("sub", [call("child")], {
      type: "requires-action",
      reason: "tool-calls",
    });
    const previous = [call("parent", { messages: [old, saved] })];
    const next = [call("parent", { messages: [pending, fresh] })];
    expect(
      mergeSnapshotAssistantContent(previous, next, {
        ...policy,
        keepPriorTranscripts: true,
      }),
    ).toEqual([call("parent", { messages: [old, saved, fresh] })]);
    expect(mergeSnapshotAssistantContent(previous, next, policy)).toEqual([
      call("parent", {
        messages: [{ ...saved, status: pending.status }, fresh],
      }),
    ]);
  });
});
