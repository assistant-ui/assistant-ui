// @vitest-environment node
import { describe, expect, it } from "vitest";
import { applyStatepatch } from "unist-util-statepatch";
import type { Step } from "../types.ts";
import { followTrajectory } from "../stream.ts";
import { createTranscriptSource } from "../tree/transcript-source.ts";
import { toTree } from "../tree/convert.ts";
import { textOf, type Part } from "../tree/nodes.ts";
import { foldText } from "./shared.ts";
import { t3code, t3codeFold, t3codeSessionDocument } from "./t3code.ts";

type Json = Record<string, any>;
const NS = "com.assistant-ui.tracelake";
const THREAD = "thread:1";
const PATH = "threads/thread%3A1.jsonl";
const at = (s: number) => new Date(Date.UTC(2026, 11, 28, 10, 0, s)).toJSON();

/** A turn item as the database holds it: by default of run 1, done in the second it started. */
const item = (ordinal: number, type: string, fields: Json = {}): Json => ({
  id: `item:${ordinal}`,
  threadId: THREAD,
  runId: "run:1",
  nodeId: `node:${ordinal}`,
  providerThreadId: "pt:1",
  providerTurnId: "turn:1",
  nativeItemRef: {
    driver: "codex",
    nativeId: `native:${ordinal}`,
    strength: "strong",
  },
  parentItemId: null,
  ordinal,
  status: "completed",
  title: null,
  startedAt: at(ordinal),
  completedAt: at(ordinal),
  updatedAt: at(ordinal),
  type,
  ...fields,
});
const prompt = (ordinal: number, text: string, fields: Json = {}) =>
  item(ordinal, "user_message", {
    createdBy: "user",
    creationSource: "web",
    messageId: `message:${ordinal}`,
    inputIntent: "turn_start",
    text,
    attachments: [],
    nativeItemRef: null,
    ...fields,
  });
const says = (ordinal: number, text: string, fields: Json = {}) =>
  item(ordinal, "assistant_message", {
    messageId: `message:${ordinal}`,
    text,
    streaming: false,
    ...fields,
  });
const run = (status: string, fields: Json = {}): Json => ({
  id: "run:1",
  threadId: THREAD,
  ordinal: 1,
  providerInstanceId: "codex",
  userMessageId: "message:1",
  rootNodeId: "node:0",
  status,
  startedAt: at(0),
  modelSelection: {
    instanceId: "codex",
    model: "model-a",
    options: [{ id: "reasoningEffort", value: "high" }],
  },
  ...fields,
});
const event = (type: string, payload: Json, sequence?: number): Json => ({
  ...(sequence !== undefined && { kind: "event", sequence }),
  event: { type, threadId: THREAD, occurredAt: at(0), payload },
});
const thread = (fields: Json = {}): Json => ({
  id: THREAD,
  title: "Fix the build",
  branch: "main",
  worktreePath: "/repo",
  modelSelection: { instanceId: "codex", model: "model-a" },
  lineage: {
    parentThreadId: null,
    relationshipToParent: null,
    rootThreadId: THREAD,
  },
  ...fields,
});

const jsonl = (records: Json[]) =>
  records.map((r) => JSON.stringify(r)).join("\n");
const fold = (records: Json[], id = THREAD) =>
  foldText(t3codeFold({ path: PATH, thread: id }), jsonl(records));
const actionsOf = (steps: readonly Step[]) =>
  steps.flatMap((s) => s.actions ?? []);
const action = (records: Json[]) => actionsOf(fold(records).steps)[0]!;

describe("t3code", () => {
  it("tells a reader's thread files from others", () => {
    expect(t3code.roleOf(PATH)).toEqual({
      session: THREAD,
      role: "main",
      log: true,
    });
    expect(
      t3code.roleOf("threads/thread%3A1/subagents/thread%3A2.jsonl"),
    ).toEqual({ session: THREAD, role: "part", log: true });
    expect(t3code.roleOf("userdata/statev2.sqlite")).toBeUndefined();
    expect(t3code.roleOf("threads/%.jsonl")).toBeUndefined();
  });

  it("reads a thread from its turn items alone", () => {
    const doc = t3code.convert(
      new Map([
        [
          PATH,
          jsonl([
            prompt(1, "Run the tests"),
            item(2, "reasoning", { text: "Tests first", streaming: false }),
            says(3, "Running them."),
            item(4, "command_execution", {
              input: "pnpm test",
              output: "FAIL a.test.ts",
              exitCode: 1,
            }),
            says(5, "One fails."),
          ]) + '\n{"id":',
        ],
      ]),
    );
    const steps = doc.trajectories[0]!.steps;
    expect(steps.map((s) => [s.source, s.step_id])).toEqual([
      ["user", 1],
      ["agent", 2],
      ["agent", 3],
    ]);
    expect(steps[1]!.content).toEqual([
      { type: "reasoning", reasoning: { text: "Tests first" } },
      { type: "text", text: "Running them." },
      { type: "action", action_id: "item:4" },
    ]);
    expect(steps[1]).toMatchObject({
      agent_name: "codex",
      stop_reason: "tools",
      start_time: at(2),
      end_time: at(4),
      extensions: { [NS]: { items: ["item:2", "item:3", "item:4"] } },
    });
    expect(steps[1]!.actions).toEqual([
      {
        action_id: "item:4",
        type: "tool",
        executor: "environment",
        name: "shell",
        arguments: { command: "pnpm test" },
        start_time: at(4),
        end_time: at(4),
        canonical: {
          type: "shell_command",
          shell_command: { command: "pnpm test", exit_code: 1 },
        },
        output: [{ type: "text", text: "FAIL a.test.ts" }],
        errored: true,
        error: { message: "exit code 1" },
      },
    ]);
    expect(doc.sessions?.[0]?.session_id).toBe(THREAD);
  });

  it("starts a step where the model answered: after text, or once every call had ended", () => {
    const call = (n: number, start: number, end: number) =>
      item(n, "dynamic_tool", {
        toolName: "Read",
        input: { file_path: `/repo/${n}.ts` },
        startedAt: at(start),
        completedAt: at(end),
      });
    const { steps } = fold([
      call(1, 1, 5),
      call(2, 2, 3),
      call(3, 4, 6),
      call(4, 7, 8),
    ]);
    expect(steps.map((s) => s.actions!.map((a) => a.action_id))).toEqual([
      ["item:1", "item:2", "item:3"],
      ["item:4"],
    ]);
  });

  it("orders items by ordinal, then id, whatever order they came in", () => {
    const { steps } = fold([
      says(3, "c"),
      { ...says(2, "b"), id: "item:2b" },
      says(2, "a"),
      prompt(1, "Go"),
    ]);
    expect(steps.at(-1)!.content!.map((c) => c.text)).toEqual(["a", "b", "c"]);
  });

  it("takes the turn's model, tokens and end from its run and provider turn", () => {
    const t = fold([
      event("thread.created", thread()),
      event("run.updated", run("completed")),
      event("provider-turn.updated", {
        id: "turn:1",
        runAttemptId: null,
        model: "model-b",
        nativeTurnRef: { driver: "claudeAgent", nativeId: "t" },
        status: "completed",
        turnTokenUsage: {
          usageStatus: "complete",
          inputTokens: 900,
          cachedInputTokens: 600,
          outputTokens: 40,
        },
      }),
      prompt(1, "Hi"),
      says(2, "Hello.", { nativeItemRef: null }),
    ]).trajectory();
    expect(t.steps[1]).toMatchObject({
      stop_reason: "completed",
      agent_name: "claudeAgent",
      model: {
        name: "model-b",
        provider: "anthropic",
        reasoning_effort: "high",
      },
    });
    expect(t.steps[1]!.metrics).toBeUndefined();
    expect(t.trajectory).toMatchObject({
      title: "Fix the build",
      status: "completed",
      agent: { name: "t3code", model: { name: "model-b" } },
      environments: [{ cwd: "/repo", vcs: { system: "git", branch: "main" } }],
      final_metrics: {
        total_input_tokens: 900,
        total_cache_read_tokens: 600,
        total_output_tokens: 40,
      },
    });
  });

  it("reads each kind of tool call", () => {
    const [edit, create, remove, grep, web, fetch, todo, mcp] = actionsOf(
      fold([
        item(1, "file_change", {
          fileName: "/repo/a.ts",
          diffStr: "@@ -1 +1 @@\n-a\n+b",
          changes: [{ operation: "update", path: "/repo/a.ts" }],
        }),
        item(2, "file_change", {
          fileName: "/repo/b.ts",
          operation: "create",
          newStr: "b\n",
          diffStr: "File created",
        }),
        item(3, "file_change", { fileName: "/repo/c.ts", operation: "delete" }),
        item(4, "file_search", {
          pattern: "TODO",
          results: [
            { fileName: "a.ts", line: 3, preview: "// TODO" },
            { fileName: "b.ts" },
          ],
        }),
        item(5, "web_search", {
          patterns: ["vitest", "vitest docs"],
          results: [{ title: "Vitest", url: "https://example.com/v" }],
        }),
        item(6, "web_search", {
          patterns: ["https://example.com/v"],
          results: [{ url: "https://example.com/v", snippet: "A page" }],
        }),
        item(7, "todo_list", {
          planId: "plan:1",
          steps: [{ id: "1", text: "Look", status: "running" }],
        }),
        item(8, "dynamic_tool", {
          toolName: "mcp__docs__find",
          input: { query: "x" },
          output: {
            content: [
              { type: "text", text: "found" },
              { type: "image", data: "AAAA", mimeType: "image/png" },
            ],
            structuredContent: { n: 1 },
          },
        }),
      ]).steps,
    );
    expect(edit).toMatchObject({
      name: "edit",
      arguments: { patch: "@@ -1 +1 @@\n-a\n+b" },
      canonical: {
        file_write: {
          path: "/repo/a.ts",
          operation: "edit",
          diff: "@@ -1 +1 @@\n-a\n+b",
        },
      },
    });
    expect(edit!.output).toBeUndefined();
    expect(create).toMatchObject({
      name: "write",
      arguments: { file_path: "/repo/b.ts", content: "b\n" },
      output: [{ text: "File created" }],
    });
    expect(remove!.canonical).toEqual({
      type: "file_delete",
      file_delete: { path: "/repo/c.ts" },
    });
    expect(grep!.output![0]!.text).toBe("a.ts:3: // TODO\nb.ts");
    expect(web).toMatchObject({
      name: "web_search",
      arguments: { query: "vitest, vitest docs" },
      output: [{ text: "Vitest\nhttps://example.com/v" }],
    });
    expect(fetch).toMatchObject({
      name: "web_fetch",
      canonical: { web_fetch: { url: "https://example.com/v" } },
      output: [{ text: "A page" }],
    });
    expect(todo!.arguments).toEqual({
      plan: [{ step: "Look", status: "in_progress" }],
    });
    expect(mcp).toMatchObject({
      canonical: { mcp: { server_name: "docs", tool_name: "find" } },
      output: [
        { type: "text", text: "found" },
        {
          type: "image",
          source: {
            media_type: "image/png",
            uri: "data:image/png;base64,AAAA",
          },
        },
      ],
    });
  });

  it("keeps a running call's output back until it, or its turn, has ended", () => {
    const running = item(1, "command_execution", {
      input: "sleep 9",
      output: "so far",
      status: "running",
      completedAt: null,
    });
    const going = action([event("run.updated", run("running")), running]);
    expect(going.output).toBeUndefined();
    expect(going.end_time).toBeUndefined();
    const left = action([event("run.updated", run("interrupted")), running]);
    expect(left).toMatchObject({
      output: [{ type: "text", text: "so far" }],
      error: { message: "interrupted" },
    });
    expect(left.end_time).toBeUndefined();
  });

  it("leaves out T3 Code's own preparation, and ends a todo list when it is written", () => {
    const preparation = item(1, "command_execution", {
      id: "turn-item:provider:codex:native-item:workspace-preparation%3Arun%3A1",
      input: "Preparing workspace",
    });
    const f = fold([
      event("run.updated", run("completed")),
      preparation,
      item(2, "todo_list", { steps: [], status: "running", completedAt: null }),
    ]);
    expect(actionsOf(f.steps)).toMatchObject([
      { name: "update_plan", end_time: at(2) },
    ]);
    expect(action([{ ...preparation, status: "failed" }]).errored).toBe(true);
  });

  it("starts a step at text after an answered question", () => {
    const { steps } = fold([
      item(1, "user_input_request", { requestId: "r", questions: [] }),
      says(2, "Then SQLite."),
    ]);
    expect(steps).toHaveLength(2);
  });

  it("marks failed, cancelled and declined calls, and output T3 Code dropped", () => {
    const tool = (fields: Json) =>
      action([item(1, "dynamic_tool", { toolName: "Find", ...fields })]);
    expect(tool({ status: "failed", output: "no such file" }).error).toEqual({
      message: "no such file",
    });
    expect(tool({ status: "cancelled" }).error).toEqual({
      message: "cancelled",
    });
    expect(
      tool({ status: "failed", toolNonExecutionKind: "declined" }).error,
    ).toEqual({ message: "declined" });
    const expired = tool({ outputExpired: true });
    expect(expired.errored).toBeUndefined();
    expect(expired.truncated_fields).toEqual({ output: {} });
  });

  it("puts a permission prompt's answer on it and on the call it was about", () => {
    const [asked, ran] = actionsOf(
      fold([
        event("node.updated", {
          id: "node:1",
          kind: "approval_request",
          parentNodeId: "node:2",
          rootNodeId: "node:0",
        }),
        event("runtime-request.updated", {
          id: "request:1",
          status: "resolved",
          decision: "decline",
          feedback: "Not now",
          resolvedAt: at(2),
        }),
        item(1, "approval_request", {
          requestId: "request:1",
          requestKind: "command",
          prompt: "Run rm?",
          nativeItemRef: null,
        }),
        item(2, "command_execution", { input: "rm a", status: "failed" }),
      ]).steps,
    );
    const approval = {
      decision: "rejected",
      authority: "user",
      reason: "Not now",
      decision_time: at(2),
    };
    expect(asked).toMatchObject({
      name: "request_permissions",
      type: "user_interaction",
      arguments: { reason: "Run rm?", kind: "command" },
      output: [{ text: "decline\nNot now" }],
      approval,
    });
    expect(asked!.errored).toBeUndefined();
    expect(ran!.approval).toEqual(approval);
  });

  it("fails a command cancelled after its permission was given", () => {
    const [, ran] = actionsOf(
      fold([
        event("runtime-request.updated", {
          id: "request:1",
          status: "resolved",
          decision: "accept",
        }),
        item(1, "approval_request", {
          requestId: "request:1",
          nativeItemRef: { driver: "codex", nativeId: "native:2" },
        }),
        item(2, "command_execution", { input: "ls", status: "cancelled" }),
      ]).steps,
    );
    expect(ran).toMatchObject({
      approval: { decision: "approved" },
      errored: true,
      error: { message: "cancelled" },
    });
  });

  it("takes the status of the newest turn, also when nothing says how that goes", () => {
    const next = { runId: "run:2" };
    const { trajectory } = fold([
      event("run.updated", run("completed")),
      prompt(1, "Go"),
      says(2, "Done"),
      prompt(3, "More", next),
      says(4, "Wor", { ...next, status: "running", streaming: true }),
    ]).trajectory();
    expect(trajectory.status).toBe("running");
  });

  it("reads questions, waiting and answered", () => {
    const question = item(1, "user_input_request", {
      requestId: "request:1",
      status: "waiting",
      completedAt: null,
      questions: [
        { id: "db", header: "Database", question: "Which one?", options: [] },
      ],
    });
    const waiting = action([question]);
    expect(waiting).toMatchObject({
      name: "request_user_input",
      arguments: { questions: [{ question: "Which one?" }] },
    });
    expect(waiting.end_time).toBeUndefined();
    const answered = action([
      question,
      event("runtime-request.updated", {
        id: "request:1",
        status: "resolved",
        answers: { db: { answers: ["SQLite", "Postgres"] } },
      }),
      { ...question, status: "completed", completedAt: at(3) },
    ]);
    expect(answered.output).toEqual([
      { type: "text", text: "Which one?\nSQLite, Postgres" },
    ]);
  });

  it("reads a stopped turn, with or without its run", () => {
    const items = [
      prompt(1, "Go"),
      says(2, "Working"),
      item(98, "run_interrupt_request", { message: "Stop" }),
      item(99, "run_interrupt_result", {
        message: "Stopped by user",
        status: "interrupted",
      }),
    ];
    for (const records of [
      items,
      [event("run.updated", run("interrupted")), ...items],
    ]) {
      const t = fold(records).trajectory();
      expect(t.trajectory.status).toBe("cancelled");
      expect(t.steps[1]!.stop_reason).toBe("cancelled");
      expect(t.steps[2]).toMatchObject({
        source: "system",
        content: [{ text: "Stopped by user" }],
      });
      expect(t.steps).toHaveLength(3);
    }
  });

  it("reads errors, notices, notifications, compactions and handovers as system steps", () => {
    const t = fold([
      event("run.updated", run("failed")),
      item(1, "compaction", {
        driver: "codex",
        summary: "So far…",
        beforeTokenCount: 900,
        afterTokenCount: 100,
      }),
      item(2, "compaction", { driver: "codex", status: "failed" }),
      item(3, "system_notice", { message: "Slow today", level: "warning" }),
      item(4, "notification", {
        source: { kind: "command" },
        outcome: "completed",
        summary: "Build finished",
        detail: "in 3 s",
      }),
      item(5, "handoff", { toModel: "model-b", summary: "Context" }),
      item(6, "checkpoint", { files: [] }),
      item(7, "error", {
        status: "failed",
        failure: {
          class: "usage_limit",
          code: null,
          message: "Limit reached",
          retryable: false,
        },
      }),
    ]).trajectory();
    expect(t.steps.map((s) => s.source)).toEqual(Array(6).fill("system"));
    expect(t.steps[0]!.compaction).toEqual({
      boundary: "replace",
      summary: "So far…",
      tokens_before: 900,
      tokens_after: 100,
    });
    expect(t.steps[1]!.compaction).toBeUndefined();
    expect(t.steps[1]!.error).toMatchObject({ code: "compaction" });
    expect(t.steps.slice(2, 5).map((s) => s.content![0]!.text)).toEqual([
      "Slow today",
      "Build finished\n\nin 3 s",
      "Handed over to model-b\n\nContext",
    ]);
    expect(t.steps[5]!.error).toMatchObject({
      code: "usage_limit",
      message: "Limit reached",
    });
    expect(t.trajectory).toMatchObject({
      status: "failed",
      error: { message: "Limit reached" },
    });
  });

  it.each<[string, string, Json, string, boolean]>([
    ["a retry", "error", { status: "running" }, "Connection lost", true],
    ["a failed retry", "error", { status: "failed" }, "Connection lost", true],
    [
      "a retry that worked",
      "error",
      {},
      "Provider recovered (2 retries)\n\nConnection lost",
      false,
    ],
    [
      "a running compaction",
      "compaction",
      { status: "running" },
      "Compacting context",
      false,
    ],
    [
      "a stopped compaction",
      "compaction",
      { status: "cancelled" },
      "compaction cancelled",
      true,
    ],
    [
      "a finished compaction",
      "compaction",
      {},
      "The agent went on from a summary of what is above.",
      false,
    ],
  ])("says how %s stands", (_, type, fields, said, isError) => {
    const lost = {
      failure: { message: "Connection lost" },
      retry: { attempt: 2 },
    };
    const run = fold([item(1, type, { ...lost, ...fields })]).trajectory();
    const { children } = toTree(t3codeSessionDocument([run], undefined))!;
    expect(children.map((s) => textOf(s.children[0] as Part))).toEqual([said]);
    expect(!!run.steps[0]!.error).toBe(isError);
  });

  it("leaves out rewound turns and messages still in the queue", () => {
    const queued = prompt(5, "Later", {
      runId: "run:2",
      inputIntent: "queued_turn",
    });
    const f = fold([
      event("run.updated", run("completed")),
      event("run.updated", run("queued", { id: "run:2", startedAt: null })),
      prompt(1, "Go"),
      says(2, "Done"),
      queued,
    ]);
    expect(f.steps).toHaveLength(2);
    f.takeChanges();
    f.line(JSON.stringify(event("run.updated", run("rolled_back"))), 6);
    f.line(
      JSON.stringify(event("run.updated", run("running", { id: "run:2" }))),
      7,
    );
    const { changed, removed } = f.takeChanges();
    expect(removed).toBe(true);
    expect([...changed]).toEqual(f.steps);
    expect(f.steps.map((s) => s.content![0]!.text)).toEqual(["Later"]);
  });

  it("reads channel events harness-launcher sends into a thread as steps of their own", () => {
    const { steps } = fold([
      prompt(
        1,
        '<channel source="board" type="message" from="Ada" task="X-1">Hello</channel>\n\n<channel source="ci" type="build">passed</channel>\n\nharness-launcher message 6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d',
      ),
      prompt(2, "/compact", { createdBy: "system" }),
      prompt(3, "Look", {
        attachments: [
          {
            type: "image",
            id: "a1",
            name: "a.png",
            mimeType: "image/png",
            sizeBytes: 9,
          },
        ],
      }),
    ]);
    expect(steps.map((s) => [s.source, s.content![0]!.text])).toEqual([
      ["user", "Hello"],
      ["system", "ci · build: passed"],
      ["system", "/compact"],
      ["user", "Look"],
    ]);
    expect(steps[3]!.content![1]).toMatchObject({
      type: "image",
      source: { media_type: "image/png", filename: "a.png", size_bytes: 9 },
    });
  });

  it("hangs a subagent's thread, whose turns have no run, under the call that started it", () => {
    const child = "thread:2";
    const task = item(2, "subagent", {
      title: "Reader",
      subagentId: "node:2",
      driver: "codex",
      childThreadId: child,
      prompt: "Read it",
      result: "It says hi",
    });
    const files = new Map([
      [
        "threads/thread%3A1/subagents/thread%3A2.jsonl",
        [
          {
            event: {
              type: "thread.created",
              threadId: child,
              payload: thread({
                id: child,
                title: "Reader",
                lineage: {
                  parentThreadId: THREAD,
                  relationshipToParent: "subagent",
                  rootThreadId: THREAD,
                },
              }),
            },
          },
          ...["root", "n"].map((id) => ({
            event: {
              type: "node.updated",
              threadId: child,
              payload: { id, rootNodeId: "root", status: "completed" },
            },
          })),
          ...[prompt(1, "Read it"), says(2, "It says hi")].map((i) => ({
            ...i,
            id: `child:${i.ordinal}`,
            threadId: child,
            runId: null,
            nodeId: "n",
          })),
        ],
      ],
      [PATH, [event("thread.created", thread()), prompt(1, "Go"), task]],
    ] as [string, Json[]][]);
    const doc = t3code.convert(
      new Map([...files].map(([path, r]) => [path, jsonl(r)])),
    );
    const [main, sub] = doc.trajectories;
    expect(main!.trajectory_id).toBe(THREAD);
    expect(doc.sessions![0]).toMatchObject({
      session_id: THREAD,
      session: { title: "Fix the build" },
    });
    expect(main!.steps[1]!.actions![0]).toMatchObject({
      canonical: { subagent: { trajectory_id: child, agent_name: "Reader" } },
      output: [{ text: "It says hi" }],
    });
    expect(sub).toMatchObject({
      session_id: THREAD,
      trajectory_id: child,
      trajectory: {
        parent_trajectory_id: THREAD,
        parent_action_id: "item:2",
        parent_step_id: 2,
        parent_reason: "subagent",
        status: "completed",
      },
    });
    expect(toTree(doc)!.children.map((n) => n.type)).toEqual([
      "step",
      "step",
      "subagent",
    ]);
  });

  it("starts over at a snapshot, restores the bodies it leaves out and skips events it holds", () => {
    const f = fold([
      says(50, "Old"),
      {
        kind: "snapshot",
        snapshotSequence: 10,
        hasMoreHistory: true,
        ids: [THREAD, "message:2", "item:2"],
        projection: {
          thread: thread({ id: 0 }),
          runs: [run("completed")],
          messages: [{ id: 1, text: "Whole text" }],
          turnItems: [
            { ...says(2, "", { textOmitted: true }), id: 2, messageId: 1 },
          ],
          visibleTurnItems: [
            {
              position: 0,
              visibility: "inherited",
              sourceThreadId: "thread:0",
              item: {
                ...prompt(1, "From before"),
                id: "item:1",
                runId: "run:0",
              },
            },
          ],
        },
      },
      event("turn-item.updated", says(3, "Known already"), 9),
      event("turn-item.updated", says(4, "New"), 11),
    ]);
    const t = f.trajectory();
    expect(t.steps.map((s) => s.content!.map((c) => c.text))).toEqual([
      ["From before"],
      ["Whole text", "New"],
    ]);
    expect(t.steps[0]).toMatchObject({
      original_trajectory_id: "thread:0",
      original_trajectory_reason: "fork",
    });
    expect(t.trajectory.extensions![NS]).toEqual({ raw: PATH, partial: true });

    f.line(
      JSON.stringify({
        items: [
          {
            position: 0,
            visibility: "local",
            sourceThreadId: THREAD,
            item: prompt(1, "Earlier", { id: "item:1b" }),
          },
        ],
        hasMoreHistory: false,
      }),
      5,
    );
    expect(f.steps.map((s) => s.content![0]!.text)).toEqual([
      "From before",
      "Earlier",
      "Whole text",
    ]);
  });

  it("follows a growing thread: the tree a reader keeps is the one the whole thread makes", () => {
    const command = item(3, "command_execution", {
      input: "ls",
      status: "running",
      completedAt: null,
    });
    const records = [
      event("thread.created", thread(), 1),
      event("run.updated", run("running"), 2),
      event("turn-item.updated", prompt(1, "Go"), 3),
      event(
        "turn-item.updated",
        says(2, "Let", { streaming: true, status: "running" }),
        4,
      ),
      {
        kind: "text-delta",
        sequence: 5,
        target: "message",
        id: "message:2",
        mirrorItemId: "item:2",
        offset: 3,
        chunk: " me look",
        occurredAt: at(2),
        done: true,
      },
      {
        kind: "text-delta",
        sequence: 6,
        target: "turn-item",
        id: "item:2",
        offset: 99,
        chunk: "lost",
        occurredAt: at(2),
      },
      event("turn-item.updated", command, 7),
      event(
        "turn-item.updated",
        { ...command, status: "completed", completedAt: at(4), output: "a.ts" },
        8,
      ),
      event("turn-item.updated", says(5, "One file."), 9),
      event("run.updated", run("completed"), 10),
    ];
    const live = t3codeFold({ path: PATH, thread: THREAD });
    const follower = followTrajectory(createTranscriptSource(live));
    let held: any;
    let agent: Step | undefined;
    records.forEach((record, i) => {
      live.line(JSON.stringify(record), i + 1);
      const ops = follower.update();
      held = applyStatepatch(held, ops);
      expect(held).toEqual(follower.tree);
      if (i === 4)
        expect(live.steps[1]!.content).toEqual([
          { type: "text", text: "Let me look" },
        ]);
      if (i === 3) agent = live.steps[1];
      if (i > 3) expect(live.steps[1]).toBe(agent);
    });
    expect(live.trajectory()).toEqual(fold(records).trajectory());
    const whole = t3codeSessionDocument(
      [fold(records).trajectory()],
      undefined,
    );
    expect(held.children).toEqual(toTree(whole)!.children);
    // Nothing new: nothing changed.
    expect(live.takeChanges()).toEqual({ changed: new Set(), removed: false });
  });

  it("replaces only the step of an item that is written again", () => {
    const f = fold([prompt(1, "Go"), says(2, "a"), prompt(3, "More")]);
    f.takeChanges();
    f.line(JSON.stringify(says(2, "ab")), 4);
    expect([...f.takeChanges().changed]).toEqual([f.steps[1]]);
    expect(f.steps[1]!.content![0]!.text).toBe("ab");
  });
});
