// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Action, TrajectoryDocument } from "../types.ts";
import {
  addBakeoffCommands,
  BAKEOFF_NAMESPACE,
  type BakeoffCommand,
} from "./bakeoff.ts";

const T0 = Date.parse("2026-12-18T10:00:00Z") / 1000;
const bash = (id: string, command: string, cwd?: string): Action => ({
  action_id: id,
  name: "Bash",
  start_time: "2026-12-18T10:00:00Z",
  canonical: {
    type: "shell_command",
    shell_command: { command, ...(cwd && { cwd }) },
  },
});
const docOf = (...actions: Action[]): TrajectoryDocument => ({
  meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
  trajectories: [
    {
      type: "trajectory",
      trajectory_id: "t",
      trajectory: {},
      steps: [{ source: "agent", actions }],
    },
  ],
});
const jsonl = (...rows: object[]) =>
  rows.map((r) => JSON.stringify(r)).join("\n");
const commandsOf = (a: Action) =>
  a.extensions?.[BAKEOFF_NAMESPACE]?.["commands"] as
    | BakeoffCommand[]
    | undefined;

describe("addBakeoffCommands", () => {
  it("leaves a document without a record as it was", () => {
    const doc = docOf(bash("a", "ls"));
    addBakeoffCommands(doc, new Map());
    expect(doc).toEqual(docOf(bash("a", "ls")));
  });

  it("puts a pipeline's and a command's statuses and output on their call", () => {
    const action = bash("a", "echo hi | grep h; false");
    addBakeoffCommands(
      docOf(action, bash("b", "never ran")),
      new Map([
        [
          "bakeoff/commands.jsonl",
          [
            jsonl(
              {
                k: "k1",
                p: 100,
                t: T0,
                call: "eval 'echo hi | grep h; false' < /dev/null",
              },
              {
                k: "k1",
                p: 100,
                t: T0 + 1,
                n: 1,
                c: "echo hi",
                r: "f",
                o: 0,
                o1: 0,
                o2: 0,
              },
              {
                k: "k1",
                p: 100,
                t: T0 + 1,
                n: 2,
                c: "grep h",
                r: "l",
                o: 0,
                o1: 0,
                o2: 0,
              },
              {
                k: "k1",
                p: 100,
                t: T0 + 2,
                n: 3,
                c: "false",
                o: 3,
                o1: 3,
                o2: 0,
                s: 0,
                ps: [0, 0],
              },
              {
                k: "k1",
                p: 100,
                t: T0 + 3,
                end: 1,
                s: 1,
                ps: [1],
                o: 3,
                o1: 3,
                o2: 0,
              },
            ),
            '{"k":"cut sh',
            "",
          ].join("\n"),
        ],
        ["bakeoff/out/k1.txt", "hi\n"],
      ]),
    );

    expect(commandsOf(action)).toEqual([
      {
        text: "echo hi",
        start_time: "2026-12-18T10:00:01.000Z",
        end_time: "2026-12-18T10:00:02.000Z",
        exit_code: 0,
      },
      {
        text: "grep h",
        start_time: "2026-12-18T10:00:01.000Z",
        end_time: "2026-12-18T10:00:02.000Z",
        exit_code: 0,
        output: "hi\n",
        stdout: "hi\n",
      },
      {
        text: "false",
        start_time: "2026-12-18T10:00:02.000Z",
        end_time: "2026-12-18T10:00:03.000Z",
        exit_code: 1,
      },
    ]);
  });

  it("reads subshells, substitutions, process exits, /dev/null and redirects", () => {
    const make = bash(
      "a",
      "make 2>/dev/null > log.txt; (cd sub && ls)",
      "/repo",
    );
    const sub = bash("b", "echo $(date)");
    const quoted = bash("c", "echo x");
    const cd = bash("d", "pwd");
    addBakeoffCommands(
      docOf(make, sub, quoted, cd),
      new Map([
        [
          "bakeoff/commands.jsonl",
          jsonl(
            {
              k: "k2",
              p: 200,
              t: T0,
              call: "eval 'make 2>/dev/null > log.txt; (cd sub && ls)' < /dev/null",
            },
            { k: "k2", p: 200, t: T0 + 1, n: 1, c: "make", o: 0, o1: 0, o2: 0 },
            {
              k: "k2",
              p: 202,
              f: 200,
              same: 1,
              t: T0 + 2,
              n: 1,
              c: "cd sub",
              o: 5,
              o1: 0,
              o2: 5,
              s: 0,
            },
            {
              k: "k2",
              p: 202,
              t: T0 + 3,
              n: 2,
              c: "ls",
              o: 5,
              o1: 0,
              o2: 5,
              s: 0,
            },
            {
              k: "k2",
              p: 200,
              t: T0 + 4,
              end: 1,
              s: 0,
              ps: [0],
              o: 10,
              o1: 5,
              o2: 5,
            },
            { k: "k3", p: 300, t: T0, call: "eval 'echo $(date)' < /dev/null" },
            { k: "k3", p: 300, t: T0 + 1, n: 1, c: "echo $(date)", o: 0 },
            { k: "k3", p: 301, f: 300, t: T0 + 1, n: 1, c: "date", o: 0 },
            { k: "k3", p: 300, t: T0 + 2, end: 1, s: 0, o: 4 },
            { k: "k4", p: 400, t: T0, call: 'eval echo\\ "x" < /dev/null' },
            { k: "k4", p: 400, t: T0 + 1, n: 1, c: "echo x" },
            {
              k: "k5",
              p: 500,
              t: T0,
              call: "eval 'cd /repo && pwd' < /dev/null",
            },
            { k: "k5", p: 500, t: T0 + 1, n: 1, c: "cd /repo" },
            { k: "k5", p: 500, t: T0 + 1, n: 2, c: "pwd", s: 0 },
          ),
        ],
        [
          "bakeoff/io.jsonl",
          jsonl(
            { k: "k2", p: 200, sp: 200, n: 1, fork: 201 },
            { k: "k2", p: 200, wait: 201, x: 2 },
            { k: "k2", p: 200, sp: 200, n: 1, fork: 202 },
            { k: "k2", p: 200, wait: 202, x: 7 },
            { k: "k2", p: 200, sp: 200, n: 1, null: "z1" },
            { k: "k2", p: 201, null: "z1", fd: 2 },
            {
              k: "k2",
              p: 200,
              sp: 200,
              n: 1,
              redirect: "r1",
              abs: "/repo/log.txt",
              after: 0,
              append: 0,
              before: 1,
            },
            { k: "k2", p: 201, redirect: "r1", fd: 1, size: 12 },
            { k: "k2", p: 200, sp: 9, n: 9, null: "z2" },
          ),
        ],
        ["bakeoff/out/k2.txt", "warn\nfile\n"],
        ["bakeoff/out/k3.txt", "Thu\n"],
        ["bakeoff/null/z1.txt", "noise"],
        ["bakeoff/null/z1.cut", ""],
        ["bakeoff/before/r1.txt", "old"],
      ]),
    );

    const time = (s: number) => new Date((T0 + s) * 1000).toISOString();
    expect(commandsOf(make)).toEqual([
      {
        text: "make",
        start_time: time(1),
        end_time: time(2),
        // The process's own exit wins over the status the shell saw next.
        exit_code: 2,
        output: "warn\n",
        stderr: "warn\n",
        discarded: { stderr: "noise", truncated: true },
        redirects: [
          {
            path: "log.txt",
            mode: "write",
            fd: "stdout",
            bytes: 12,
            before: "old",
          },
        ],
      },
      { text: "cd sub", start_time: time(2), end_time: time(3), exit_code: 0 },
      {
        text: "ls",
        start_time: time(3),
        end_time: time(4),
        exit_code: 0,
        output: "file\n",
        stdout: "file\n",
      },
    ]);
    // What a command substitution wrote is its command's.
    expect(commandsOf(sub)).toEqual([
      {
        text: "echo $(date)",
        start_time: time(1),
        end_time: time(2),
        exit_code: 0,
        output: "Thu\n",
      },
      { text: "date", start_time: time(1) },
    ]);
    expect(commandsOf(quoted)).toEqual([
      { text: "echo x", start_time: time(1) },
    ]);
    // A call run after a `cd` back to where the session started is still its command's.
    expect(commandsOf(cd)).toEqual([
      {
        text: "cd /repo",
        start_time: time(1),
        end_time: time(1),
        exit_code: 0,
      },
      { text: "pwd", start_time: time(1) },
    ]);
  });

  it("tells a compound pipeline's statuses and splits output written to both streams", () => {
    const pipe = bash("a", "a | b | c");
    const both = bash("b", "x");
    addBakeoffCommands(
      docOf(pipe, both),
      new Map([
        [
          "bakeoff/commands.jsonl",
          jsonl(
            { k: "k6", p: 600, t: T0, call: "eval 'a | b | c' < /dev/null" },
            { k: "k6", p: 600, t: T0 + 1, n: 1, c: "a", r: "f" },
            { k: "k6", p: 600, t: T0 + 1, n: 2, c: "b", r: "m" },
            { k: "k6", p: 600, t: T0 + 1, n: 3, c: "c", r: "l" },
            { k: "k6", p: 600, t: T0 + 2, end: 1, s: 1, ps: [0, 1] },
            { k: "k7", p: 700, t: T0, call: "eval x < /dev/null" },
            { k: "k7", p: 700, t: T0 + 1, n: 1, c: "x", o: 0, o1: 0, o2: 0 },
            { k: "k7", p: 700, t: T0 + 2, end: 1, s: 0, o: 6, o1: 3, o2: 6 },
          ),
        ],
        ["bakeoff/out/k7.txt", "abcdef"],
      ]),
    );

    expect(commandsOf(pipe)?.map((c) => c.exit_code)).toEqual([
      0,
      undefined,
      1,
    ]);
    expect(commandsOf(both)?.[0]).toMatchObject({
      output: "abcdef",
      stdout: "abc",
      stderr: "def",
    });
  });
});
