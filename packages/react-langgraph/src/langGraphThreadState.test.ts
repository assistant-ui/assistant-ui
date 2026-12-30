// @vitest-environment node

import { describe, expect, it } from "vitest";
import type { CompleteAttachment } from "@assistant-ui/core";
import type { LangChainMessage } from "./types";
import {
  createLangGraphThreadState,
  reduceLangGraphThreadState,
} from "./langGraphThreadState";

const call = (id: string) => ({ id, name: "tool", args: {} });
const ai = (id: string, toolIds: string[]): LangChainMessage => ({
  type: "ai",
  id,
  content: "",
  tool_calls: toolIds.map(call),
});
const tool = (id: string): LangChainMessage & { type: "tool" } => ({
  type: "tool",
  tool_call_id: id,
  name: "tool",
  content: id,
  status: "success",
});

describe("reduceLangGraphThreadState", () => {
  it("stages and restores messages without changing earlier maps", () => {
    const initial = createLangGraphThreadState();
    const entry = {
      message: { type: "human" as const, id: "draft", content: "hello" },
      runConfig: undefined,
    };
    const staged = reduceLangGraphThreadState(initial, {
      type: "staged.set",
      entry,
    });
    const removed = reduceLangGraphThreadState(staged, {
      type: "staged.remove",
      ids: ["draft"],
    });
    const restored = reduceLangGraphThreadState(removed, {
      type: "staged.restore",
      entries: staged.stagedMessages,
    });
    expect(initial.stagedMessages.size).toBe(0);
    expect(staged.stagedMessages.get("draft")).toBe(entry);
    expect(removed.stagedMessages.size).toBe(0);
    expect(restored.stagedMessages.get("draft")).toBe(entry);
    expect(
      reduceLangGraphThreadState(restored, {
        type: "staged.restore",
        entries: staged.stagedMessages,
      }),
    ).toBe(restored);
  });

  it("tracks unsent transcripts through send, prune, and rollback", () => {
    const initial = createLangGraphThreadState();
    const added = reduceLangGraphThreadState(initial, {
      type: "transcripts.add",
      ids: ["sent", "kept"],
    });
    const sent = reduceLangGraphThreadState(added, {
      type: "transcripts.remove",
      ids: ["sent"],
    });
    const pruned = reduceLangGraphThreadState(sent, {
      type: "transcripts.prune",
      ids: new Set(["other"]),
    });
    const restored = reduceLangGraphThreadState(pruned, {
      type: "operation.restore",
      previous: added,
    });
    expect(initial.unsentTranscriptIds.size).toBe(0);
    expect([...added.unsentTranscriptIds]).toEqual(["sent", "kept"]);
    expect([...sent.unsentTranscriptIds]).toEqual(["kept"]);
    expect(pruned.unsentTranscriptIds.size).toBe(0);
    expect([...restored.unsentTranscriptIds]).toEqual(["sent", "kept"]);
  });

  it("keeps attachments in state across prune and rollback", () => {
    const initial = createLangGraphThreadState();
    const attachments: readonly CompleteAttachment[] = [];
    const staged = reduceLangGraphThreadState(initial, {
      type: "attachments.stage",
      id: "draft",
      attachments,
    });
    const pruned = reduceLangGraphThreadState(staged, {
      type: "messages.prune",
      history: [],
    });
    const restored = reduceLangGraphThreadState(pruned, {
      type: "operation.restore",
      previous: staged,
    });
    expect(initial.attachmentsByMessageId.size).toBe(0);
    expect(staged.attachmentsByMessageId.get("draft")).toBe(attachments);
    expect(pruned.attachmentsByMessageId.size).toBe(0);
    expect(restored.attachmentsByMessageId.get("draft")).toBe(attachments);
  });

  it("keeps the attachments map when a prune drops none of them", () => {
    const staged = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "attachments.stage",
      id: "draft",
      attachments: [],
    });
    const pruned = reduceLangGraphThreadState(staged, {
      type: "messages.prune",
      history: [{ type: "human", id: "draft", content: "hi" }],
    });
    expect(pruned.attachmentsByMessageId).toBe(staged.attachmentsByMessageId);
  });

  it("retains message ownership when tool lists are malformed", () => {
    const malformed = {
      ...ai("m", []),
      tool_calls: {},
    } as unknown as LangChainMessage;
    const state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "messages.remember",
      messages: [malformed, ai("valid", ["t"])],
      runConfig: "run",
    });
    expect(state.runConfigByMessageId.get("m")).toBe("run");
    expect(state.runConfigByToolCallId.get("t")).toBe("run");
  });

  it("records new message and tool ownership without replacing existing owners", () => {
    const initial = createLangGraphThreadState();
    const started = reduceLangGraphThreadState(initial, {
      type: "run.started",
      messages: [],
    });
    const first = reduceLangGraphThreadState(started, {
      type: "messages.remember",
      messages: [ai("m", ["a"])],
      runConfig: "first",
    });
    const second = reduceLangGraphThreadState(first, {
      type: "messages.remember",
      messages: [ai("m", ["a", "b"])],
      runConfig: "second",
    });
    expect(initial.runConfigByMessageId.size).toBe(0);
    expect(first.runConfigByToolCallId.has("b")).toBe(false);
    expect(second.runConfigByMessageId.get("m")).toBe("first");
    expect(second.runConfigByToolCallId.get("b")).toBe("first");
    expect(second.runIdByMessageId.get("m")).toBe("1");
    expect(second.runIdByToolCallId.get("b")).toBe("1");
  });

  it("keeps state for known chunk IDs and adds new IDs without mutating earlier state", () => {
    const state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "messages.remember",
      messages: [ai("m", ["a"])],
      runConfig: "first",
    });
    const known = reduceLangGraphThreadState(state, {
      type: "messages.remember",
      messages: [
        {
          type: "AIMessageChunk",
          id: "m",
          tool_call_chunks: [{ index: 0, id: "a", name: "tool" }],
        },
      ],
      runConfig: "second",
    });
    expect(known).toBe(state);

    const added = reduceLangGraphThreadState(state, {
      type: "messages.remember",
      messages: [ai("m", ["a", "b"])],
      runConfig: "second",
    });
    expect(added).not.toBe(state);
    expect(added.runConfigByToolCallId.get("b")).toBe("first");
    expect(state.runConfigByToolCallId.has("b")).toBe(false);
    expect(added.runConfigByMessageId).toBe(state.runConfigByMessageId);

    const newMessage = reduceLangGraphThreadState(state, {
      type: "messages.remember",
      messages: [ai("n", [])],
      runConfig: "second",
    });
    expect(newMessage).not.toBe(state);
    expect(newMessage.runConfigByMessageId.get("n")).toBe("second");
    expect(state.runConfigByMessageId.has("n")).toBe(false);
    expect(newMessage.runConfigByToolCallId).toBe(state.runConfigByToolCallId);
  });

  it("records chunk tool calls and seeds loaded ownership without a run ID", () => {
    const chunked = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "messages.remember",
      messages: [
        {
          type: "AIMessageChunk",
          id: "chunk",
          tool_call_chunks: [{ index: 0, id: "chunk-tool", name: "tool" }],
        },
      ],
      runConfig: "chunk-config",
    });
    const seeded = reduceLangGraphThreadState(chunked, {
      type: "messages.seed",
      history: [ai("loaded", ["loaded-tool"]), ai("chunk", ["chunk-tool"])],
    });
    expect(seeded.runConfigByToolCallId.get("chunk-tool")).toBe("chunk-config");
    expect(seeded.runConfigByMessageId.get("loaded")).toBeUndefined();
    expect(seeded.runConfigByMessageId.has("loaded")).toBe(true);
    expect(seeded.runIdByToolCallId.has("loaded-tool")).toBe(false);
  });

  it("prunes ownership and run IDs only for removed messages and tools", () => {
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "run.started",
      messages: [],
    });
    state = reduceLangGraphThreadState(state, {
      type: "messages.remember",
      messages: [ai("keep", ["a"]), ai("remove", ["b"])],
      runConfig: "owner",
    });
    const pruned = reduceLangGraphThreadState(state, {
      type: "messages.prune",
      history: [ai("keep", ["a"])],
    });
    expect([...pruned.runConfigByMessageId.keys()]).toEqual(["keep"]);
    expect([...pruned.runConfigByToolCallId.keys()]).toEqual(["a"]);
    expect([...pruned.runIdByMessageId.keys()]).toEqual(["keep"]);
    expect([...pruned.runIdByToolCallId.keys()]).toEqual(["a"]);
    expect(state.runConfigByMessageId.has("remove")).toBe(true);
  });

  it("tracks interrupt ownership and error balance across runs", () => {
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "interrupt.set",
      runConfig: "resume",
    });
    state = reduceLangGraphThreadState(state, { type: "run.error", delta: 1 });
    state = reduceLangGraphThreadState(state, { type: "run.error", delta: -1 });
    expect(state.runErrorBalance).toBe(0);
    expect(state.interruptRunConfig).toBe("resume");
    state = reduceLangGraphThreadState(state, {
      type: "run.started",
      messages: [],
    });
    expect(state.runErrorBalance).toBe(0);
    expect(state.currentRunId).toBe("1");
    state = reduceLangGraphThreadState(state, {
      type: "run.finished",
      runId: "1",
    });
    expect(state.activeRunIds.size).toBe(0);
    expect(state.currentRunId).toBe("1");
  });

  it("merges sibling results into a queued resume without mutating its batch", () => {
    const queued = [tool("a")];
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "resume.enqueue",
      groupKey: "run:1",
      batch: queued,
    });
    const before = state;
    state = reduceLangGraphThreadState(state, {
      type: "resume.enqueue",
      groupKey: "run:1",
      batch: [tool("b"), tool("a")],
    });
    state = reduceLangGraphThreadState(state, {
      type: "results.flush",
      runId: "1",
      expected: ["a", "b"],
      failed: false,
    });
    expect(queued).toEqual([tool("a")]);
    expect(before.pendingResume.get("run:1")?.messages).toEqual([tool("a")]);
    expect(state.pendingResume.get("run:1")?.messages).toEqual([
      tool("a"),
      tool("b"),
    ]);
    state = reduceLangGraphThreadState(state, {
      type: "run.started",
      messages: queued,
    });
    expect(state.startedMessages).toEqual([tool("a"), tool("b")]);
    expect(state.pendingResume.size).toBe(0);
    expect(state.pendingToolCallIdsByRun.has("1")).toBe(false);
    expect(state.nextRunId).toBe(1);
  });

  it("releases only the matching queued resume and clears dropped resumes", () => {
    const batch = [tool("a")];
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "resume.enqueue",
      groupKey: "run:1",
      batch,
    });
    state = reduceLangGraphThreadState(state, {
      type: "resume.release",
      groupKey: "run:1",
      batch: [tool("a")],
    });
    expect(state.pendingResume.has("run:1")).toBe(true);
    state = reduceLangGraphThreadState(state, {
      type: "resume.release",
      groupKey: "run:1",
      batch,
    });
    expect(state.pendingResume.size).toBe(0);
    state = reduceLangGraphThreadState(state, {
      type: "resume.enqueue",
      groupKey: "run:2",
      batch,
    });
    expect(
      reduceLangGraphThreadState(state, { type: "resume.clear" }).pendingResume
        .size,
    ).toBe(0);
  });

  it("buffers parallel results and flushes them in pending call order", () => {
    let state = createLangGraphThreadState();
    state = reduceLangGraphThreadState(state, {
      type: "results.received",
      pendingCalls: [{ id: "a" }, { id: "b" }],
      message: tool("b"),
    });
    expect(state.readyBatch).toBeNull();
    expect(state.toolResultBuffer.has("b")).toBe(true);
    const buffered = state;
    state = reduceLangGraphThreadState(state, {
      type: "results.received",
      pendingCalls: [{ id: "a" }, { id: "b" }],
      message: tool("a"),
    });
    expect(state.readyBatch).toEqual([tool("a"), tool("b")]);
    expect(state.toolResultBuffer.size).toBe(0);
    expect(buffered.toolResultBuffer.has("b")).toBe(true);
  });

  it("holds active run results until completion and retains failed batches", () => {
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "run.started",
      messages: [],
    });
    state = reduceLangGraphThreadState(state, {
      type: "results.buffer",
      message: tool("a"),
    });
    state = reduceLangGraphThreadState(state, {
      type: "results.flush",
      runId: "1",
      expected: ["a", "b"],
      failed: false,
    });
    expect(state.pendingToolCallIdsByRun.get("1")).toEqual(["a", "b"]);
    expect(state.readyBatch).toBeNull();
    state = reduceLangGraphThreadState(state, {
      type: "results.buffer",
      message: tool("b"),
    });
    const failed = reduceLangGraphThreadState(state, {
      type: "results.flush",
      runId: "1",
      expected: ["a", "b"],
      failed: true,
    });
    expect(failed.readyBatch).toBeNull();
    expect(failed.toolResultBuffer.size).toBe(2);
    const complete = reduceLangGraphThreadState(state, {
      type: "results.flush",
      runId: "1",
      expected: ["a", "b"],
      failed: false,
    });
    expect(complete.readyBatch).toEqual([tool("a"), tool("b")]);
    expect(complete.toolResultBuffer.size).toBe(0);
  });

  it("keeps unrelated buffered results when cancelling an active run", () => {
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "run.started",
      messages: [],
    });
    state = reduceLangGraphThreadState(state, {
      type: "messages.remember",
      messages: [ai("m", ["active"])],
      runConfig: undefined,
    });
    state = reduceLangGraphThreadState(state, {
      type: "results.buffer",
      message: tool("active"),
    });
    state = reduceLangGraphThreadState(state, {
      type: "results.buffer",
      message: tool("other"),
    });
    state = reduceLangGraphThreadState(state, {
      type: "results.flush",
      runId: "1",
      expected: ["active", "missing"],
      failed: false,
    });
    state = reduceLangGraphThreadState(state, {
      type: "cancellations.add",
      messages: [tool("active")],
    });
    state = reduceLangGraphThreadState(state, {
      type: "resume.enqueue",
      groupKey: "run:1",
      batch: [tool("active")],
    });
    const cancelled = reduceLangGraphThreadState(state, {
      type: "run.cancelled",
    });
    expect([...cancelled.toolResultBuffer.keys()]).toEqual(["other"]);
    expect(cancelled.pendingToolCallIdsByRun.size).toBe(0);
    expect(cancelled.activeRunIds.size).toBe(0);
    expect(cancelled.pendingResume.size).toBe(0);
    expect(cancelled.autoCancelledToolCallTokens.size).toBe(0);
    expect(cancelled.currentRunId).toBe("1");
  });

  it("tracks cancellation tokens by identity and removes them on reconciliation", () => {
    const messages = [tool("a"), tool("b")];
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "cancellations.add",
      messages,
    });
    state = reduceLangGraphThreadState(state, {
      type: "cancellations.remove",
      toolCallId: "a",
      token: [tool("a")],
    });
    expect(state.autoCancelledToolCallTokens.has("a")).toBe(true);
    state = reduceLangGraphThreadState(state, {
      type: "cancellations.remove",
      toolCallId: "a",
      token: messages,
    });
    expect(state.autoCancelledToolCallTokens.has("a")).toBe(false);
    state = reduceLangGraphThreadState(state, {
      type: "messages.reconciled",
      messages: [tool("b")],
    });
    expect(state.autoCancelledToolCallTokens.size).toBe(0);
  });

  it("keeps state when reconciliation has no matching cancellation token", () => {
    const state = createLangGraphThreadState();
    expect(
      reduceLangGraphThreadState(state, {
        type: "messages.reconciled",
        messages: [],
      }),
    ).toBe(state);

    const pending = reduceLangGraphThreadState(state, {
      type: "cancellations.add",
      messages: [tool("a")],
    });
    expect(
      reduceLangGraphThreadState(pending, {
        type: "messages.reconciled",
        messages: [tool("b")],
      }),
    ).toBe(pending);
  });

  it("clears a new turn, edit results, and initial load at their existing boundaries", () => {
    let state = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "run.started",
      messages: [],
    });
    state = reduceLangGraphThreadState(state, {
      type: "messages.remember",
      messages: [ai("m", ["a"])],
      runConfig: "owner",
    });
    state = reduceLangGraphThreadState(state, {
      type: "results.buffer",
      message: tool("a"),
    });
    state = reduceLangGraphThreadState(state, {
      type: "interrupt.set",
      runConfig: "resume",
    });
    state = reduceLangGraphThreadState(state, {
      type: "resume.enqueue",
      groupKey: "run:1",
      batch: [tool("b")],
    });
    const turn = reduceLangGraphThreadState(state, { type: "run.newTurn" });
    expect(turn.toolResultBuffer.size).toBe(0);
    expect(turn.pendingResume.size).toBe(0);
    expect(turn.interruptRunConfig).toBeUndefined();
    expect(turn.runConfigByMessageId.get("m")).toBe("owner");
    const edit = reduceLangGraphThreadState(state, { type: "results.clear" });
    expect(edit.pendingResume.size).toBe(1);
    expect(edit.toolResultBuffer.size).toBe(0);
    const queuedTurn = reduceLangGraphThreadState(turn, {
      type: "turn.enqueue",
      messages: [tool("a"), { type: "human", content: "next" }],
      results: new Map([["a", tool("a")]]),
    });
    const editBehindTurn = reduceLangGraphThreadState(
      reduceLangGraphThreadState(queuedTurn, { type: "results.clear" }),
      { type: "run.cancelled" },
    );
    expect(editBehindTurn.toolResultBuffer.size).toBe(0);
    const load = reduceLangGraphThreadState(state, { type: "run.initialLoad" });
    expect(load.runConfigByMessageId.size).toBe(0);
    expect(load.runIdByToolCallId.size).toBe(0);
    expect(load.activeRunIds.size).toBe(0);
    expect(load.pendingResume.size).toBe(1);
    expect(load.currentRunId).toBe("1");
    expect(load.nextRunId).toBe(1);
  });

  it("restores replaced run bookkeeping after a pre-event failure without reviving a cancelled run", () => {
    let previous = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "run.started",
      messages: [],
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "messages.remember",
      messages: [ai("old-message", ["old-tool"])],
      runConfig: "old-config",
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "results.buffer",
      message: tool("old-tool"),
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "resume.enqueue",
      groupKey: "run:1",
      batch: [tool("old-resume")],
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "interrupt.set",
      runConfig: "old-resume-config",
    });

    let failed = reduceLangGraphThreadState(previous, {
      type: "results.clear",
    });
    failed = reduceLangGraphThreadState(failed, { type: "run.cancelled" });
    failed = reduceLangGraphThreadState(failed, {
      type: "interrupt.set",
      runConfig: undefined,
    });
    failed = reduceLangGraphThreadState(failed, {
      type: "run.started",
      messages: [],
    });
    failed = reduceLangGraphThreadState(failed, {
      type: "run.finished",
      runId: failed.currentRunId!,
    });
    failed = reduceLangGraphThreadState(failed, {
      type: "run.preEventFailed",
      previous,
    });

    expect(failed.runConfigByMessageId.get("old-message")).toBe("old-config");
    expect(failed.runConfigByToolCallId.get("old-tool")).toBe("old-config");
    expect(failed.toolResultBuffer.has("old-tool")).toBe(true);
    expect(failed.interruptRunConfig).toBe("old-resume-config");
    expect(failed.activeRunIds.size).toBe(0);
    expect(failed.currentRunId).toBe("2");
  });

  it("sends a late tool result after the failed operation drops its queued resume", () => {
    let previous = reduceLangGraphThreadState(createLangGraphThreadState(), {
      type: "run.started",
      messages: [],
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "messages.remember",
      messages: [ai("answer", ["late-tool"])],
      runConfig: "original",
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "resume.enqueue",
      groupKey: "run:1",
      batch: [tool("earlier-tool")],
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "run.error",
      delta: 1,
    });
    previous = reduceLangGraphThreadState(previous, {
      type: "results.received",
      pendingCalls: [{ id: "other-tool" }],
      message: tool("other-tool"),
    });
    const failedRun = reduceLangGraphThreadState(
      reduceLangGraphThreadState(
        reduceLangGraphThreadState(previous, { type: "run.cancelled" }),
        { type: "run.started", messages: [] },
      ),
      { type: "run.preEventFailed", previous },
    );
    const received = reduceLangGraphThreadState(failedRun, {
      type: "results.received",
      pendingCalls: [{ id: "late-tool" }],
      message: tool("late-tool"),
    });

    expect(failedRun.pendingResume.size).toBe(0);
    expect(failedRun.runErrorBalance).toBe(0);
    expect(failedRun.readyBatch).toBeNull();
    expect(received.readyBatch).toEqual([tool("late-tool")]);
  });
});
