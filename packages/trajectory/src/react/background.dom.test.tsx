// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { toHtml } from "hast-util-to-html";
import { applyStatepatch } from "unist-util-statepatch";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { claudeCodeFold } from "../convert/claude-code-fold.ts";
import {
  logFormats,
  readMessages,
  type MessagePage,
} from "../convert/read-messages.ts";
import { documentMeta, foldLines, foldText } from "../convert/shared.ts";
import { t3codeFold, t3codeSessionDocument } from "../convert/t3code.ts";
import { followTrajectory } from "../stream.ts";
import { toTree } from "../tree/convert.ts";
import type { Message } from "../convert/message.ts";
import { messageTree, plainMessageTree } from "../tree/message.ts";
import type { CallNode, StepNode, TrajectoryNode } from "../tree/nodes.ts";
import { toHast } from "../tree/to-hast.ts";
import { createTranscriptSource } from "../tree/transcript-source.ts";
import { TrajectoryMessage, TrajectoryMessages } from "./messages.tsx";
import { TrajectoryTreeTranscript } from "./transcript.tsx";

const OPTIONS = { path: "proj/s.jsonl", session: "s" };

type Line = { type: "assistant" | "user"; message: object };
const call = (id: string, name: string, input: object): Line => ({
  type: "assistant",
  message: {
    id: `m-${id}`,
    role: "assistant",
    model: "claude-opus-5-6",
    content: [{ type: "tool_use", id, name, input }],
  },
});
const result = (id: string, content: string, isError = false): Line => ({
  type: "user",
  message: {
    role: "user",
    content: [
      {
        type: "tool_result",
        tool_use_id: id,
        content,
        ...(isError && { is_error: true }),
      },
    ],
  },
});
const ran = (id: string, name: string, input: object, content: string) => [
  call(id, name, input),
  result(id, content),
];
const notice = (...tags: [string, string][]): Line => ({
  type: "user",
  message: {
    role: "user",
    content: `<task-notification>${tags.map(([tag, text]) => `<${tag}>${text}</${tag}>`).join("")}</task-notification>`,
  },
});
const ended = (status: string, summary: string) =>
  notice(["tool-use-id", "c"], ["status", status], ["summary", summary]);

const launch = ran(
  "c",
  "Bash",
  { command: "npm test", run_in_background: true },
  "Command running in background with ID: b1. Output is being written to: /tmp/b1.output.",
);
const completed = ended("completed", 'Background command "npm test" completed');

const LONG = `${"cart.test.ts passed\n".repeat(200)}Command did not complete within its 120s timeout and was moved to the background (ID: b1). Output is being written to: /tmp/b1.output.`;
const STOPPED = JSON.stringify({
  message: "Successfully stopped task: b1 (npm test)",
  task_id: "b1",
});

/** A log's lines, each under the one before. */
const logOf = (lines: Line[]) =>
  lines.map((line, i) =>
    JSON.stringify({
      ...line,
      uuid: `u${i}`,
      parentUuid: i ? `u${i - 1}` : null,
      ...(line.type === "user" && { promptSource: "system" }),
    }),
  );

const wholeOf = (log: string[]) =>
  toTree({
    meta: documentMeta("test"),
    trajectories: [
      foldText(claudeCodeFold(OPTIONS), log.join("\n")).trajectory(),
    ],
  })!;

/** What the page says of its first command, and the color it gives it. */
const drawn = () => {
  const row = document.querySelector<HTMLElement>(
    '[data-slot="trajectory-transcript-command"]',
  )!;
  const chip = row.querySelector(
    '[data-slot="trajectory-transcript-task-state"]',
  );
  return [row.dataset["status"], chip?.textContent];
};

const inTranscript = (tree: TrajectoryNode) => {
  render(<TrajectoryTreeTranscript tree={tree} />);
  const out = drawn();
  cleanup();
  return out;
};

/** The log read a message at a time, from its end up. */
const treesOf = (log: string[]) => {
  const format = logFormats["claude-code"](OPTIONS);
  let end = 0;
  const entries = log.map((text) => {
    const at = end;
    end += text.length + 1;
    return { text, at, end };
  });
  const messages: MessagePage["messages"] = [];
  let above: MessagePage["above"] = { at: end, line: "" };
  while (above) {
    const { at, line } = above;
    const page = readMessages(
      format,
      entries.filter((entry) => entry.end <= at).toReversed(),
      {
        count: 1,
        ...(line && { tip: line }),
      },
    );
    messages.unshift(...page.messages);
    above = page.above;
  }
  return Promise.all(
    messages.map((one) => messageTree(one, { maxBytes: 100_000 })),
  );
};

const inMessages = async (log: string[]) => {
  const trees = await treesOf(log);
  render(
    <TrajectoryMessages messages={trees}>
      {trees.map((tree) => (
        <TrajectoryMessage key={tree.id} message={tree} />
      ))}
    </TrajectoryMessages>,
  );
  const out = drawn();
  cleanup();
  return out;
};

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

describe("a command Claude Code left running", () => {
  it.each<[string, Line[], string, string | undefined]>([
    [
      "is in the background until the log says more",
      launch,
      "unknown",
      "in the background",
    ],
    [
      "is done once a later notification says so",
      [...launch, completed],
      "done",
      "done",
    ],
    [
      "failed, with its exit code",
      [
        ...launch,
        ended(
          "failed",
          'Background command "npm test" failed with exit code 2',
        ),
      ],
      "failed",
      "failed · exit 2",
    ],
    [
      "was killed, whatever its own words are",
      [
        ...launch,
        ended(
          "killed",
          'Background command "echo failed with exit code 9" was stopped',
        ),
      ],
      "failed",
      "killed",
    ],
    [
      "was killed by the agent, which no notification says",
      [
        ...launch,
        ...ran(
          "k",
          "TaskStop",
          { task_id: "b1" },
          JSON.stringify({
            message: "Successfully stopped task: b1 (npm test)",
            task_id: "b1",
          }),
        ),
      ],
      "failed",
      "killed",
    ],
    [
      "isn't killed by a stop that failed, or that was another's",
      [
        ...launch,
        ...ran("k", "TaskStop", { task_id: "b1" }, "No task found with ID: b1"),
        call("q", "TaskStop", { task_id: "b1" }),
        result("q", "Error: expected Successfully stopped task: b1", true),
        ...ran(
          "l",
          "TaskStop",
          { task_id: "b2" },
          '{"message":"Successfully stopped task: b2 (ls)"}',
        ),
      ],
      "unknown",
      "in the background",
    ],
    [
      "still runs while it is looked at",
      [
        ...launch,
        ...ran("r1", "Read", { file_path: "/tmp/b1.output" }, "1 passed"),
        notice(
          ["tool-use-id", "c"],
          [
            "summary",
            'Background command "npm test" appears to be waiting for input',
          ],
        ),
        ...ran("r2", "Read", { file_path: "/tmp/b1.output" }, "2 passed"),
      ],
      "unknown",
      "in the background",
    ],
    [
      "is done though its own words say that something still runs",
      [
        ...launch,
        ended(
          "completed",
          'Background command "check what is still running" completed',
        ),
      ],
      "done",
      "done",
    ],
    [
      "was moved to the background after it had printed something",
      [
        ...ran(
          "c",
          "Bash",
          { command: "npm test" },
          "1 passed\nCommand did not complete within its 120s timeout and was moved to the background (ID: b1). Output is being written to: /tmp/b1.output.",
        ),
      ],
      "unknown",
      "in the background",
    ],
    [
      "was moved there after 200 lines, and then killed by the agent",
      [
        ...ran("c", "Bash", { command: "npm test" }, LONG),
        ...ran("k", "TaskStop", { task_id: "b1" }, STOPPED),
      ],
      "failed",
      "killed",
    ],
    [
      "is told from one that ran to its end, when a task is stopped that has words after its id",
      [
        ...ran("c", "Bash", { command: "ls" }, "a.ts"),
        notice(
          ["status", "stopped"],
          ["summary", "1 task didn't finish. Task ids: b1 (npm test)"],
        ),
      ],
      "done",
      undefined,
    ],
    [
      "was stopped with the session it ran in",
      [
        ...launch,
        notice(
          ["status", "stopped"],
          [
            "summary",
            "2 background shell command tasks didn't finish before the previous session ended. Task ids: b0, b1.",
          ],
        ),
      ],
      "failed",
      "stopped",
    ],
    [
      "is told from one that ran to its end",
      ran("c", "Bash", { command: "npm test" }, "2 passed"),
      "done",
      undefined,
    ],
  ])("%s", async (_, lines, status, chip) => {
    const log = logOf(lines);
    const whole = wholeOf(log);
    expect(inTranscript(whole)).toEqual([status, chip]);
    expect(await inMessages(log)).toEqual([status, chip]);

    const fold = claudeCodeFold(OPTIONS);
    const follower = followTrajectory(createTranscriptSource(fold));
    const read = foldLines(fold, (n) => log[n - 1]!);
    let client: TrajectoryNode | undefined;
    for (const [i, line] of log.entries()) {
      read([line]);
      client = applyStatepatch(client, follower.update());
      expect(inTranscript(client!)).toEqual(
        inTranscript(wholeOf(log.slice(0, i + 1))),
      );
    }

    const html = toHtml(toHast(whole));
    expect(html).toContain(`data-kind="shell" data-status="${status}"`);
    if (chip) expect(html).toContain(`<p>${chip}</p>`);
  });

  it("says the same over T3 Code's record, where a stop is all that is kept of an end", () => {
    const fold = t3codeFold({ path: "x", thread: "t" });
    const item = (id: string, type: string, more: object) =>
      JSON.stringify({
        id,
        threadId: "t",
        runId: "r",
        type,
        status: "completed",
        startedAt: "2026-12-18T10:00:00.000Z",
        ...more,
      });
    const states = (lines: string[]) => {
      lines.forEach((line, i) => fold.line(line, i + 1));
      return inTranscript(
        toTree(t3codeSessionDocument([fold.trajectory()], undefined))!,
      );
    };
    const command = item("c", "command_execution", {
      ordinal: 1,
      input: "npm run dev",
      output:
        "Command running in background with ID: b1. Output is being written to: /tmp/b1.output.",
    });
    expect(states([command])).toEqual(["unknown", "in the background"]);
    const stop = item("k", "dynamic_tool", {
      ordinal: 2,
      toolName: "TaskStop",
      input: { task_id: "b1" },
      output: { message: "Successfully stopped task: b1 (npm run dev)" },
    });
    expect(states([command, stop])).toEqual(["failed", "killed"]);
  });

  it("says so where many long outputs share a small message", async () => {
    const message: Message = {
      type: "message",
      id: "m",
      role: "assistant",
      status: "done",
      harness: "claude-code",
      children: Array.from({ length: 12 }, (_, i) => ({
        type: "call" as const,
        id: `c${i}`,
        name: "Bash",
        status: "done" as const,
        input: { command: "npm test" },
        preview: LONG,
        bytes: LONG.length,
      })),
    };
    const maxBytes = 10_000;
    for (const tree of [
      await messageTree(message, { maxBytes }),
      plainMessageTree(message, { maxBytes }),
    ]) {
      expect(JSON.stringify(tree).length).toBeLessThanOrEqual(maxBytes);
      render(
        <TrajectoryMessages messages={[tree]}>
          <TrajectoryMessage message={tree} />
        </TrajectoryMessages>,
      );
      expect(screen.getAllByText("in the background")).toHaveLength(12);
      cleanup();
    }
  });

  it("leaves the start of another tool's output as it is, whatever it says further down", async () => {
    const text = `${"passed\n".repeat(400)}Command running in background with ID: b1`;
    const log = logOf(ran("r", "Read", { file_path: "run.log" }, text));
    const { messages } = readMessages(
      logFormats["claude-code"](OPTIONS),
      log.map((line, i) => ({ text: line, at: i, end: i + 1 })).toReversed(),
      { count: 5 },
    );
    const message = messages.find(({ children }) =>
      children.some(({ type }) => type === "call"),
    )!;
    expect(message.children).toMatchObject([{ preview: text.slice(0, 2_000) }]);

    const many = {
      ...message,
      children: Array.from({ length: 12 }, () => message.children).flat(),
    };
    const tree = JSON.stringify(await messageTree(many, { maxBytes: 10_000 }));
    expect(tree).toContain("passed");
    expect(tree).not.toContain("running in background");
  });

  it("is drawn again in a growing run only when it was stopped itself", async () => {
    const command = (id: string, task: string) =>
      ran(
        id,
        "Bash",
        { command: `npm run ${id}` },
        `Command running in background with ID: ${task}.`,
      );
    const stop = (id: string, task: string) =>
      ran(
        id,
        "TaskStop",
        { task_id: task },
        `Successfully stopped task: ${task}`,
      );
    const log = logOf([
      ...command("one", "b1"),
      ...command("two", "b2"),
      ...command("three", "b3"),
      ...stop("k1", "b1"),
      ...ran("r", "Read", { file_path: "a.ts" }, "a"),
      ...stop("k2", "b2"),
    ]);
    /** Counts how often each of the first three commands is drawn. */
    const watch = (calls: CallNode[]) =>
      calls.map(({ shell }) => {
        const { role } = shell!;
        const read = vi.fn(() => role);
        Object.defineProperty(shell, "role", { get: read });
        return () => read.mock.calls.length;
      });
    const check = (reads: (() => number)[], draw: (steps: number) => void) => {
      const drawnBy = (steps: number) => {
        const before = reads.map((read) => read());
        draw(steps);
        return reads.map((read, i) => read() > before[i]!);
      };
      expect(drawnBy(4)).toEqual([true, true, true]);
      expect(drawnBy(5)).toEqual([false, false, false]);
      expect(drawnBy(6)).toEqual([false, true, false]);
      cleanup();
    };
    const callOf = (node: { children: unknown[] }) =>
      node.children[0] as CallNode;

    const tree = wholeOf(log);
    const steps = tree.children as StepNode[];
    const run = render(<div />);
    check(watch(steps.slice(0, 3).map(callOf)), (count) =>
      run.rerender(
        <TrajectoryTreeTranscript
          tree={{ ...tree, children: steps.slice(0, count) }}
        />,
      ),
    );

    const messages = await treesOf(log);
    const list = render(<div />);
    check(watch(messages.slice(0, 3).map(callOf)), (count) =>
      list.rerender(
        <TrajectoryMessages messages={messages.slice(0, count)}>
          {messages.slice(0, count).map((one) => (
            <TrajectoryMessage key={one.id} message={one} />
          ))}
        </TrajectoryMessages>,
      ),
    );

    // The message that stops a task is still written: each update makes its nodes anew.
    const written = render(<div />);
    const growing = (count: number) => [
      ...messages.slice(0, 3),
      ...(count < 6 ? [] : [messages[5]!]),
      structuredClone(messages[3]!),
    ];
    check(watch(messages.slice(0, 3).map(callOf)), (count) =>
      written.rerender(
        <TrajectoryMessages messages={growing(count)}>
          {growing(count).map((one) => (
            <TrajectoryMessage key={one.id} message={one} />
          ))}
        </TrajectoryMessages>,
      ),
    );
  });

  it("isn't drawn again when a later notification is about another command", async () => {
    const end = (id: string) =>
      notice(
        ["tool-use-id", id],
        ["status", "completed"],
        ["summary", `Background command "${id}" completed`],
      );
    const messages = await treesOf(
      logOf([
        ...ran("one", "Bash", { command: "a" }, LONG),
        ...ran("two", "Bash", { command: "b" }, LONG.replace("b1", "b2")),
        end("one"),
        end("two"),
      ]),
    );
    const { shell } = messages[0]!.children[0] as CallNode;
    const { role } = shell!;
    const read = vi.fn(() => role);
    Object.defineProperty(shell, "role", { get: read });
    const list = render(<div />);
    const drawnBy = (count: number) => {
      const before = read.mock.calls.length;
      list.rerender(
        <TrajectoryMessages messages={messages.slice(0, count)}>
          {messages.slice(0, count).map((one) => (
            <TrajectoryMessage key={one.id} message={one} />
          ))}
        </TrajectoryMessages>,
      );
      return read.mock.calls.length > before;
    };
    expect(drawnBy(2)).toBe(true);
    expect(drawnBy(3)).toBe(true);
    expect(drawnBy(4)).toBe(false);
  });

  it("says so to a screen reader, and where its response opens", async () => {
    const log = logOf([
      ...launch,
      ended("failed", 'Background command "npm test" failed with exit code 2'),
    ]);
    render(<TrajectoryTreeTranscript tree={wholeOf(log)} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "npm test, failed · exit 2: show the response",
      }),
    );
    expect((await screen.findByRole("dialog")).textContent).toContain(
      "failed · exit 2",
    );
  });
});
