import { applyStatepatch } from "unist-util-statepatch";
import { describe, expect, it, vi } from "vitest";
import { claudeCodeFold } from "./convert/claude-code-fold.ts";
import { codexFold } from "./convert/codex.ts";
import { documentMeta, foldLines, foldText } from "./convert/shared.ts";
import { followTrajectory } from "./stream.ts";
import { running, source } from "./stream/testUtils.ts";
import { toTree } from "./tree/convert.ts";
import {
  textOf,
  type CallNode,
  type Part,
  type StepNode,
  type TrajectoryNode,
} from "./tree/nodes.ts";
import { createTranscriptSource } from "./tree/transcript-source.ts";
import type { Action } from "./types.ts";

vi.mock("statewire", () => {
  throw new Error("statewire is not installed");
});
vi.mock("statewire/host", () => {
  throw new Error("statewire is not installed");
});

it("loads without statewire, an optional peer only /stream/statewire needs", async () => {
  await expect(import("./stream.ts")).resolves.toHaveProperty(
    "followTrajectory",
  );
});

describe("followTrajectory", () => {
  it("mounts the tree first, then sends a running step as appends", () => {
    const fold = source();
    fold.add({ step_id: 1, source: "user", content: [{ text: "Fix it" }] });
    const step = fold.add(running());
    const snapshot = vi.spyOn(fold, "trajectory");
    const tree = createTranscriptSource(fold);
    let conversions = 0;
    const follower = followTrajectory({
      ...tree,
      step: (s, i) => (conversions++, tree.step(s, i)),
    });

    expect(follower.update()).toEqual([{ op: "mount", value: follower.tree }]);
    expect(conversions).toBe(2);
    expect(snapshot).toHaveBeenCalledTimes(1);

    step.content[0]!.text += " look 😀";
    fold.touch(step);
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: [
          "children",
          1,
          "children",
          0,
          "children",
          0,
          "children",
          0,
          "value",
          6,
        ],
        value: " look 😀",
      },
      {
        op: "replace",
        path: ["children", 1, "children", 0, "data", "chars"],
        value: 14,
      },
    ]);
    expect(conversions).toBe(3);

    const call: Action = {
      action_id: "c1",
      name: "Bash",
      arguments: { command: "ls" },
    };
    step.actions.push(call);
    fold.touch(step);
    const [added] = follower.update();
    expect(added).toMatchObject({
      op: "add",
      path: ["children", 1, "children", 1],
      value: {
        type: "call",
        id: "c1",
        status: "unknown",
        children: [{ type: "result", kind: "terminal" }],
      },
    });

    call.output = [{ text: "ok\n" }];
    fold.touch(step);
    expect(follower.update()).toEqual([
      {
        op: "replace",
        path: ["children", 1, "children", 1, "status"],
        value: "done",
      },
      {
        op: "replace",
        path: [
          "children",
          1,
          "children",
          1,
          "children",
          0,
          "terminals",
          0,
          "stdout",
        ],
        value: {
          type: "element",
          tagName: "code",
          properties: {},
          children: [{ type: "text", value: "ok" }],
        },
      },
    ]);

    fold.add({ step_id: 3, source: "agent", content: [{ text: "Done" }] });
    expect(follower.update()).toEqual([
      {
        op: "add",
        path: ["children", 2],
        value: tree.step(fold.steps[2]!, 2),
      },
      { op: "replace", path: ["totals", "steps"], value: 3 },
    ]);
    expect(conversions).toBe(6);
    expect(follower.update()).toEqual([]);
  });

  it("removes the steps a fold drops and keeps the rest", () => {
    const fold = source();
    for (let i = 1; i <= 3; i++)
      fold.add({ step_id: i, source: "agent", content: [{ text: `s${i}` }] });
    const follower = followTrajectory(createTranscriptSource(fold));
    follower.update();
    const kept = follower.tree!.children[2];
    fold.drop(1);
    expect(follower.update()).toEqual([
      { op: "remove", path: ["children", 1] },
      { op: "replace", path: ["totals", "steps"], value: 2 },
    ]);
    expect(follower.tree!.children[1]).toBe(kept);
  });
});

describe("createTranscriptSource over a Claude Code log", () => {
  const OPTIONS = { path: "proj/s.jsonl", session: "s" };
  let clock = 0;
  const line = (
    type: "user" | "assistant",
    uuid: string,
    parentUuid: string | null,
    message: object,
    extra: object = {},
  ) =>
    JSON.stringify({
      type,
      uuid,
      parentUuid,
      timestamp: new Date(Date.UTC(2026, 11, 18) + ++clock * 1000),
      cwd: "/repo",
      message,
      ...extra,
    });
  const user = (
    uuid: string,
    parent: string | null,
    content: unknown,
    extra: object = {},
  ) => line("user", uuid, parent, { role: "user", content }, extra);
  const agent = (uuid: string, parent: string, content: object) =>
    line("assistant", uuid, parent, {
      id: `m-${uuid}`,
      role: "assistant",
      model: "claude-opus-5",
      content: [content],
    });
  const answer = (id: string, content: string) => [
    { type: "tool_result", tool_use_id: id, content },
  ];

  /** A server following a log, and its client: after each read, the client holds the tree the whole log converts to. */
  const follow = () => {
    const fold = claudeCodeFold(OPTIONS);
    const replayLine = vi.spyOn(fold, "replayLine");
    const follower = followTrajectory(createTranscriptSource(fold));
    const log: string[] = [];
    const read = foldLines(fold, (n) => log[n - 1]!);
    let client: TrajectoryNode | undefined;
    const steps = () => follower.tree!.children as StepNode[];
    return {
      replayLine,
      steps,
      call: (index: number) => steps()[index]!.children[0] as CallNode,
      read(...lines: string[]) {
        log.push(...lines);
        read(lines);
        client = applyStatepatch(client, follower.update());
        const whole = foldText(claudeCodeFold(OPTIONS), log.join("\n"));
        const tree = toTree({
          meta: documentMeta("test"),
          trajectories: [whole.trajectory()],
        });
        expect(client).toEqual(tree);
      },
    };
  };

  const launch = [
    user("u1", null, "Review it"),
    agent("a1", "u1", {
      type: "tool_use",
      id: "task",
      name: "Task",
      input: { description: "Review", prompt: "Look", run_in_background: true },
    }),
    user("r1", "a1", answer("task", "Async agent launched successfully.")),
    agent("a2", "r1", { type: "text", text: "Waiting" }),
  ];
  const notification = user(
    "n1",
    "a2",
    "<task-notification><tool-use-id>task</tool-use-id><status>completed</status><summary>Review finished</summary></task-notification>",
    { isMeta: true },
  );

  it("folds a late task notification onto the call sent before it, and keeps the other steps' nodes", () => {
    const run = follow();
    run.read(...launch);
    expect(run.call(1).notices).toBeUndefined();
    const [prompt, , reply] = run.steps();

    run.read(notification);

    expect(run.call(1).notices).toMatchObject([
      { status: "completed", summary: "Review finished" },
    ]);
    expect(run.steps()[0]).toBe(prompt);
    expect(run.steps()[2]).toBe(reply);
  });

  it("shows a compaction when it happens, and its summary once that is written", () => {
    const run = follow();
    const boundary = JSON.stringify({
      type: "system",
      subtype: "compact_boundary",
      uuid: "c1",
      parentUuid: null,
      logicalParentUuid: "a2",
      compactMetadata: { trigger: "auto" },
    });
    run.read(...launch, boundary);
    const said = () => textOf(run.steps().at(-1)!.children[0] as Part);
    expect(said()).toMatch(/^The agent went on from a summary/);
    run.read(user("s1", "c1", "The review runs.", { isCompactSummary: true }));
    expect(said()).toMatch(/\nThe review runs\.$/);
  });

  it("folds a skill's late instructions onto the call sent before them, and hides their step", () => {
    const run = follow();
    run.read(
      user("u1", null, "Review it"),
      agent("a1", "u1", {
        type: "tool_use",
        id: "skill",
        name: "Skill",
        input: { skill: "review" },
      }),
      user("r1", "a1", answer("skill", "Launching skill: review")),
    );
    expect(run.call(1).instructions).toBeUndefined();
    const [prompt] = run.steps();

    run.read(
      user(
        "s1",
        "r1",
        "Base directory for this skill: /skills/review\n\nRead the diff.",
        { isMeta: true },
      ),
    );

    expect(textOf(run.call(1).instructions!)).toBe("Read the diff.");
    expect(run.steps()[2]!.hiddenBy).toBe("skill");
    expect(run.steps()[0]).toBe(prompt);
  });

  it("hides an existing instruction row when a skill is added to the preceding message", () => {
    const run = follow();
    run.read(
      user("u1", null, "Review"),
      agent("a1", "u1", { type: "text", text: "Checking" }),
      user(
        "s1",
        "a1",
        "Base directory for this skill: /skills/review\n\nRead the diff.",
        { isMeta: true },
      ),
    );
    expect(run.steps()[2]!.hiddenBy).toBeUndefined();
    run.read(
      line("assistant", "a2", "s1", {
        id: "m-a1",
        role: "assistant",
        model: "claude-opus-5",
        content: [
          {
            type: "tool_use",
            id: "skill",
            name: "Skill",
            input: { skill: "review" },
          },
        ],
      }),
    );
    expect(run.steps()[2]!.hiddenBy).toBe("skill");
  });

  it("takes a rewound notification back off its call, and replays the log when its branch returns", () => {
    const run = follow();
    run.read(...launch, notification);
    expect(run.call(1).notices).toHaveLength(1);

    run.read(user("u2", "r1", "Do something else"));
    expect(run.replayLine).not.toHaveBeenCalled();
    expect(run.steps()).toHaveLength(3);
    expect(run.call(1).notices).toBeUndefined();

    run.read(user("u3", "n1", "Go on"));
    expect(run.replayLine).toHaveBeenCalledTimes(7);
    expect(run.steps()).toHaveLength(5);
    expect(run.call(1).notices).toHaveLength(1);
  });
});

it("follows a Codex script line by line, keeping the id of every call it has shown", () => {
  const OPTIONS = { path: "sessions/r.jsonl", session: "s" };
  let clock = 0;
  const line = (type: string, payload: object) =>
    JSON.stringify({ timestamp: new Date(++clock * 1000), type, payload });
  const exec = (call_id: string) =>
    line("response_item", { type: "custom_tool_call", call_id, name: "exec" });
  const output = (call_id: string, text: string) =>
    line("response_item", {
      type: "custom_tool_call_output",
      call_id,
      output: `Script completed\nWall time 1 seconds\nOutput:\n${text}`,
    });
  /** A command that started at a second of the log and ends on this line. */
  const ran = (id: string, started: number) =>
    line("event_msg", {
      type: "item_completed",
      item: {
        type: "CommandExecution",
        id,
        command: ["bash", "-lc", id],
        aggregated_output: id,
        exit_code: 0,
      },
      started_at_ms: started * 1000,
    });
  const log = [
    line("session_meta", { cwd: "/repo" }),
    exec("a"),
    ran("exec-1", 2),
    ran("exec-2", 2),
    output("a", "both fine"),
    exec("b"),
    output("b", ""),
    ran("exec-3", 6),
    ran("exec-4", 5),
    line("event_msg", { type: "task_complete" }),
  ];

  const fold = codexFold(OPTIONS);
  const follower = followTrajectory(createTranscriptSource(fold));
  const read = foldLines(fold, (n) => log[n - 1]!);
  let client: TrajectoryNode | undefined;
  let shown: string[] = [];
  log.forEach((text, i) => {
    read([text]);
    client = applyStatepatch(client, follower.update());
    const whole = foldText(codexFold(OPTIONS), log.slice(0, i + 1).join("\n"));
    expect(client).toEqual(
      toTree({
        meta: documentMeta("test"),
        trajectories: [whole.trajectory()],
      }),
    );
    const ids = client!.children.flatMap((step) =>
      step.children.flatMap((node) => (node.type === "call" ? [node.id] : [])),
    );
    expect(ids).toEqual(expect.arrayContaining(shown));
    shown = ids;
  });
  expect(shown).toEqual(["a", "exec-2", "exec-4", "a.script", "b"]);
});
