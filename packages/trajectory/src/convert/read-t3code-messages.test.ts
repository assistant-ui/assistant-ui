// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Message } from "./message.ts";
import { readT3CodeMessages } from "./read-t3code-messages.ts";

type Json = Record<string, any>;
const at = (s: number) => new Date(Date.UTC(2026, 11, 28, 10, 0, s)).toJSON();
const item = (ordinal: number, type: string, fields: Json = {}): Json => ({
  id: `i${ordinal}`,
  runId: "run:1",
  ordinal,
  status: "completed",
  startedAt: at(ordinal),
  completedAt: at(ordinal),
  updatedAt: at(ordinal),
  type,
  ...fields,
});
const prompt = (ordinal: number, text: string, fields: Json = {}) =>
  item(ordinal, "user_message", { text, createdBy: "user", ...fields });
const says = (ordinal: number, text: string, fields: Json = {}) =>
  item(ordinal, "assistant_message", { text, streaming: false, ...fields });
const shell = (ordinal: number, fields: Json = {}) =>
  item(ordinal, "command_execution", {
    input: `echo ${ordinal}`,
    output: `${ordinal}`,
    ...fields,
  });
const run = (id: string, status: string, more: Json = {}) =>
  JSON.stringify({
    event: {
      type: "run.updated",
      payload: { id, status, modelSelection: { model: "model-a" }, ...more },
    },
  });

/** The turns of THREAD that were stopped. */
const STOPPED = new Set(Array.from({ length: 14 }, (_, i) => `turn:${i * 3}`));

const read = (
  items: Json[],
  {
    count = 1000,
    status = "completed",
    tip,
  }: { count?: number; status?: string; tip?: string } = {},
) =>
  readT3CodeMessages(
    {
      path: "x",
      thread: "thread:1",
      records: [...new Set(items.map(({ runId }) => runId as string))].map(
        (id) => run(id, STOPPED.has(id) ? "interrupted" : status),
      ),
      rows: items
        .toSorted((a, b) => b.ordinal - a.ordinal)
        .map((i) => JSON.stringify(i)),
    },
    { count, ...(tip !== undefined && { tip }) },
  );
const ids = (messages: readonly Message[]) => messages.map(({ id }) => id);

const event = (n: number) =>
  `<channel source="board" type="note">event ${n}</channel>`;
/** Turns with parallel calls, calls in a row without text, and a row that holds two messages. */
const THREAD = Array.from({ length: 40 }, (_, turn) => {
  const n = turn * 10;
  const runId = `turn:${turn}`;
  return [
    prompt(n + 1, turn % 7 ? "Go on" : `${event(1)}\n${event(2)}`),
    item(n + 2, "reasoning", { text: "Hm" }),
    shell(n + 3, { completedAt: at(n + 5) }),
    shell(n + 4, { completedAt: at(n + 6) }),
    shell(n + 7),
    shell(n + 8),
    // calls one after another with nothing said between them
    ...(turn === 20
      ? Array.from({ length: 200 }, (_, i) =>
          shell(n + 8 + (i + 1) / 1000, {
            startedAt: at(n + 8 + i),
            completedAt: at(n + 8 + i),
          }),
        )
      : []),
    ...(turn % 3
      ? [says(n + 9, "Done")]
      : [
          item(n + 9, "system_notice", { message: "Slow today" }),
          item(n + 10, "run_interrupt_result", { message: "Stopped" }),
        ]),
  ].map((i): Json => ({ ...i, runId }));
}).flat();

describe("readT3CodeMessages", () => {
  it("leaves out the size of an output the engine couldn't write whole", () => {
    const depth = 20_000;
    const deep = `[${'{"a":'.repeat(depth)}1${"}".repeat(depth)}]`;
    const row = JSON.stringify(
      item(1, "dynamic_tool", { toolName: "Find", output: "DEEP" }),
    ).replace('"DEEP"', deep);
    const { messages } = readT3CodeMessages(
      { path: "x", thread: "thread:1", records: [], rows: [row] },
      { count: 1 },
    );
    const [part] = messages[0]!.children;
    if (part?.type !== "call") throw new Error("not a call");
    // an engine that can write it does: then the size is the whole one, indented
    if (part.bytes === undefined) expect(part.preview).toMatch(/^\[\n {2}\{/);
    else expect(part.bytes).toBeGreaterThan(deep.length);
  });

  it("gives an answer as one message, named by its first item", () => {
    const { messages, above } = read([
      prompt(1, "Run it"),
      says(2, "Sure."),
      shell(3),
      says(4, "Done"),
    ]);
    expect(above).toBeUndefined();
    expect(ids(messages)).toEqual(["i1", "i2", "i4"]);
    expect(messages[1]).toEqual({
      type: "message",
      id: "i2",
      role: "assistant",
      status: "done",
      harness: "t3code",
      model: "model-a",
      at: at(2),
      children: [
        { type: "text", text: "Sure." },
        {
          type: "call",
          id: "i3",
          name: "shell",
          status: "done",
          input: { command: "echo 3" },
          preview: "3",
          bytes: 1,
        },
      ],
    });
  });

  it("doesn't end a stopped turn at a page's end", () => {
    const items = [
      prompt(1, "Go"),
      says(2, "One"),
      prompt(3, "And this"),
      says(4, "Two"),
    ];
    const { above } = read(items, { count: 2, status: "interrupted" });
    expect(above).toEqual({ at: 3, line: "i3" });
    const page = read(items.slice(0, 3), {
      tip: "i3",
      status: "interrupted",
    }).messages;
    expect(page.map(({ status }) => status)).toEqual(["done", "done"]);
  });

  it.each([1, 2, 5, 64])(
    "gives in pages of %i what the whole thread gives",
    (count) => {
      const whole = read(THREAD).messages;
      const paged: Message[] = [];
      let page = read(THREAD, { count });
      paged.unshift(...page.messages);
      while (page.above) {
        expect(page.messages.length).toBeGreaterThanOrEqual(count);
        expect(page.messages.length).toBeLessThan(count + 4);
        const { at: ordinal, line: tip } = page.above;
        page = read(
          THREAD.filter((i) => i.ordinal <= ordinal),
          { count, tip },
        );
        paged.unshift(...page.messages);
      }
      expect(paged).toEqual(whole);
      expect(whole.filter((m) => m.status === "interrupted")).toHaveLength(14);
    },
  );

  it("doesn't read far above the page", () => {
    let asked = 0;
    function* rows() {
      for (const i of THREAD.toReversed()) {
        asked++;
        yield JSON.stringify(i);
      }
    }
    const { messages, above } = readT3CodeMessages(
      { path: "x", thread: "thread:1", records: [], rows: rows() },
      { count: 2 },
    );
    expect(messages.length).toBeLessThan(9);
    expect(above).toBeDefined();
    expect(asked).toBe(64);
  });

  it("says what is going on, by the record rather than by place", () => {
    const going = { status: "running", completedAt: null };
    const items = [
      prompt(1, "Go"),
      shell(2, going),
      says(3, "While it runs", { ...going, streaming: true }),
    ];
    const statuses = (status: string) => {
      const [, first, second] = read(items, { status }).messages;
      const [part] = first!.children;
      return [part!.type === "call" && part!.status, second!.status];
    };
    expect(statuses("running")).toEqual(["running", "streaming"]);
    expect(statuses("interrupted")).toEqual(["failed", "interrupted"]);
    // a page above another isn't where the agent writes
    expect(
      read([prompt(1, "Go"), says(2, "One")], { status: "running", tip: "i9" })
        .messages[1]!.status,
    ).toBe("interrupted");
  });

  it("gives a failed turn's last answer as failed", () => {
    const items = [prompt(1, "Go"), says(2, "Half a")];
    expect(read(items, { status: "failed" }).messages[1]!.status).toBe(
      "failed",
    );
  });

  describe("with a stop of an attempt that was replaced", () => {
    const attempt = JSON.stringify({
      event: {
        type: "run-attempt.updated",
        payload: {
          id: "a1",
          runId: "run:1",
          rootNodeId: "root",
          status: "superseded",
        },
      },
    });
    const work = (from: number, length: number, runId = "run:1") =>
      Array.from({ length }, (_, i) =>
        i % 2 ? shell(from + i, { runId }) : says(from + i, "Hm", { runId }),
      );
    const request = item(2, "run_interrupt_request", { message: "Stop" });
    /** Whether the last page shows the stop, and how many rows it took. */
    const last = (above: Json[], runs = [run("run:1", "completed")]) => {
      let asked = 0;
      const end = above.at(-1)!.ordinal + 1;
      function* rows() {
        const all = [
          ...above,
          item(end, "run_interrupt_result", {
            message: "Stopped",
            nodeId: "root",
          }),
          says(end + 1, "Then this"),
        ];
        for (const i of all.toReversed()) {
          asked++;
          yield JSON.stringify(i);
        }
      }
      const { messages } = readT3CodeMessages(
        {
          path: "x",
          thread: "thread:1",
          records: [...runs, attempt],
          rows: rows(),
        },
        { count: 3 },
      );
      const isShown = messages.some(({ children }) =>
        children.some((c) => c.type === "text" && c.text === "Stopped"),
      );
      return { isShown, asked };
    };

    it("shows it when its request stands far above", () => {
      const above = [prompt(1, "Go"), request, ...work(3, 152)];
      expect(last(above).isShown).toBe(true);
    });

    it("shows it when another run's rows stand between the two", () => {
      const above = [request, ...work(3, 150, "run:2")];
      expect(last(above).isShown).toBe(true);
    });

    it("looks past the message a steered run was restarted with", () => {
      // T3 Code puts that message's id in the run, in the place of the one the run began with.
      const steered = run("run:1", "completed", { userMessageId: "m2" });
      const above = [
        prompt(1, "Go", { messageId: "m1" }),
        request,
        ...work(3, 100),
        prompt(200, "Not like that", { messageId: "m2" }),
        ...work(201, 40),
      ];
      expect(last(above, [steered]).isShown).toBe(true);
    });

    it("leaves it out without a request, and looks no further than its run's own rows", () => {
      const above = [
        ...work(1_000_001, 5_000, "run:0"),
        prompt(2_000_001, "Go"),
        ...work(2_000_002, 100),
      ];
      expect(last(above)).toEqual({ isShown: false, asked: 128 });
    });

    it("looks for the request of no stop above the page", () => {
      const above = work(1, 8_000).map((i) =>
        i.ordinal % 512 === 0
          ? {
              ...i,
              type: "run_interrupt_result",
              nodeId: "root",
              message: "Old",
            }
          : i,
      );
      expect(last(above)).toEqual({ isShown: false, asked: 2_048 });
    });

    it("looks no further than some thousand rows when nothing says where its run began", () => {
      expect(last(work(1, 5_000))).toEqual({ isShown: false, asked: 2_048 });
    });
  });

  it("gives no size for an output T3 Code didn't keep whole", () => {
    const [cut, whole] = read([
      shell(1, { output: "a\n[9 characters removed]\nb" }),
      says(2, "Hm"),
      shell(3),
    ]).messages.map(({ children }) => children.at(-1));
    expect(cut).toMatchObject({ preview: "a\n[9 characters removed]\nb" });
    expect(cut).not.toHaveProperty("bytes");
    expect(whole).toMatchObject({ bytes: 1 });
  });

  it("is empty for a thread without items, and refuses an empty page", () => {
    expect(read([])).toEqual({ messages: [], above: undefined });
    expect(() => read(THREAD, { count: 0 })).toThrow(
      "count must be at least 1",
    );
  });
});
