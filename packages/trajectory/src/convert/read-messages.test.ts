// @vitest-environment node
import { describe, expect, it } from "vitest";
import { claudeCodeFold } from "./claude-code-fold.ts";
import type { Message } from "./message.ts";
import { logFormats, readMessages, type LogEntry } from "./read-messages.ts";
import { foldText } from "./shared.ts";

type Json = Record<string, unknown>;
const SESSION = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const options = { path: `p/${SESSION}.jsonl`, session: SESSION };
const format = logFormats["claude-code"](options);
const AT = "2026-12-18T10:00:01.000Z";

const entriesOf = (lines: Json[]): LogEntry[] => {
  let end = 0;
  return lines.map((line) => {
    const text = JSON.stringify(line);
    const at = end;
    end += text.length + 1;
    return { text, at, end };
  });
};
const read = (lines: Json[], count = 100, tip?: string) =>
  readMessages(format, entriesOf(lines).toReversed(), {
    count,
    ...(tip !== undefined && { tip }),
  });
const ids = (messages: readonly Message[]) => messages.map(({ id }) => id);

const user = (uuid: string, parentUuid: string | null, content: unknown) => ({
  type: "user",
  uuid,
  parentUuid,
  timestamp: AT,
  message: { role: "user", content },
});
const answer = (
  uuid: string,
  parentUuid: string | null,
  id: string,
  content: Json,
  stop_reason: string | null = "end_turn",
) => ({
  type: "assistant",
  uuid,
  parentUuid,
  timestamp: AT,
  message: {
    id,
    model: "claude-opus-5-6",
    content: [content],
    stop_reason,
    usage: { input_tokens: 3, cache_read_input_tokens: 4, output_tokens: 5 },
  },
});
const said = (text: string) => ({ type: "text", text });
const call = (id: string, input: Json = { command: `echo ${id}` }) => ({
  type: "tool_use",
  id,
  name: "Bash",
  input,
});
const result = (
  uuid: string,
  parentUuid: string,
  tool_use_id: string,
  content: unknown = `out ${tool_use_id}`,
  more: Json = {},
) =>
  user(uuid, parentUuid, [
    { type: "tool_result", tool_use_id, content, ...more },
  ]);

const LOG = [
  { type: "custom-title", customTitle: "Made up" },
  user("u1", null, "Begin"),
  { type: "attachment", uuid: "x1", parentUuid: "u1", attachment: {} },
  answer("a1", "x1", "m1", { type: "thinking", thinking: "Hm" }, "tool_use"),
  answer("a2", "a1", "m1", said("Two at once"), "tool_use"),
  answer("a3", "a2", "m1", call("c1"), "tool_use"),
  answer("a4", "a3", "m1", call("c2"), "tool_use"),
  // each result hangs under its own call: the branch passes only one of them
  result("r2", "a4", "c2"),
  result("r1", "a3", "c1"),
  answer("a5", "r1", "m2", said("Both done")),
  user("u2", "a5", "This gets rewound"),
  answer("a6", "u2", "m3", said("A dropped answer")),
  user("u3", "a5", "Another way"),
  answer("a7", "u3", "m4", said("Fine")),
  {
    type: "system",
    subtype: "compact_boundary",
    uuid: "s1",
    parentUuid: null,
    logicalParentUuid: "a7",
    timestamp: AT,
  },
  { ...user("u4", "s1", "The story so far"), isCompactSummary: true },
  answer("a8", "u4", "m5", call("c3"), "tool_use"),
  result("r3", "a8", "c3"),
  {
    type: "system",
    subtype: "informational",
    content: "A note",
    uuid: "s2",
    parentUuid: "r3",
    timestamp: AT,
  },
  answer("a9", "r3", "m6", said("The end")),
];
const BRANCH = ["u1", "m1", "m2", "u3", "m4", "s1", "m5", "s2", "m6"];

describe("readMessages", () => {
  it("gives a message for each step the whole log has, under stable ids", () => {
    const { messages, above } = read(LOG);
    expect(ids(messages)).toEqual(BRANCH);
    expect(above).toBeUndefined();
    const { steps } = foldText(
      claudeCodeFold(options),
      LOG.map((line) => JSON.stringify(line)).join("\n"),
    );
    expect(messages).toHaveLength(steps.length);
  });

  it.each([1, 2, 3])("gives the same messages %i at a time", (count) => {
    const entries = entriesOf(LOG);
    const messages: Message[] = [];
    let page = readMessages(format, entries.toReversed(), { count });
    messages.unshift(...page.messages);
    while (page.above) {
      const { at, line } = page.above;
      const lines = entries.filter(({ end }) => end <= at).reverse();
      page = readMessages(format, lines, { count, tip: line });
      messages.unshift(...page.messages);
    }
    expect(messages).toEqual(read(LOG).messages);
  });

  it("shows a call whole in the message that made it", () => {
    const m1 = read(LOG).messages.find(({ id }) => id === "m1");
    expect(m1).toEqual({
      type: "message",
      id: "m1",
      role: "assistant",
      status: "done",
      harness: "claude-code",
      model: "claude-opus-5-6",
      at: AT,
      tokens: { input: 7, output: 5 },
      children: [
        { type: "reasoning", text: "Hm" },
        { type: "text", text: "Two at once" },
        ...["c1", "c2"].map((id) => ({
          type: "call",
          id,
          name: "Bash",
          status: "done",
          input: { command: `echo ${id}` },
          preview: `out ${id}`,
          bytes: 6,
        })),
      ],
    });
  });

  it("asks for no more lines than the page needs", () => {
    let asked = 0;
    function* lines() {
      for (const entry of entriesOf(LOG).reverse()) {
        asked++;
        yield entry;
      }
    }
    expect(ids(readMessages(format, lines(), { count: 1 }).messages)).toEqual([
      "m6",
    ]);
    expect(asked).toBe(4);
  });

  it("reads the branch a tip is on", () => {
    expect(ids(read(LOG, 100, "m3").messages)).toEqual([
      ...["u1", "m1", "m2"],
      ...["u2", "m3"],
    ]);
  });

  it("follows a parent written after the line that names it", () => {
    const { messages } = read([
      user("u1", null, "Begin"),
      answer("a2", "a1", "m1", said("second")),
      answer("a1", "u1", "m1", said("first")),
      user("u2", "a2", "Next"),
    ]);
    expect(ids(messages)).toEqual(["u1", "m1", "u2"]);
    expect(messages[1]!.children).toHaveLength(2);
  });

  it("begins where the lines begin when a parent isn't among them", () => {
    const { messages, above } = read([
      user("u2", "gone", "Go on"),
      answer("a1", "u2", "m1", said("Sure")),
    ]);
    expect(ids(messages)).toEqual(["u2", "m1"]);
    expect(above).toBeUndefined();
  });

  it("says what a call without a result and an unfinished answer are", () => {
    const running = [
      user("u1", null, "Begin"),
      answer("a1", "u1", "m1", call("c1"), "tool_use"),
    ];
    const statusOf = (lines: Json[]) => {
      const [, m1] = read(lines).messages;
      const [part] = m1!.children;
      return [m1!.status, part!.type === "call" && part!.status];
    };
    expect(statusOf(running)).toEqual(["done", "running"]);
    expect(statusOf([...running, user("u2", "a1", "Stop")])).toEqual([
      "done",
      "unknown",
    ]);
    expect(
      statusOf([
        ...running,
        result("r1", "a1", "c1", "no such file", { is_error: true }),
      ]),
    ).toEqual(["done", "failed"]);
    const cut = [
      user("u1", null, "Begin"),
      answer("a1", "u1", "m1", said("Half a"), null),
    ];
    expect(read(cut).messages[1]!.status).toBe("streaming");
    // a page above another isn't where the agent writes
    expect(read(running, 1, "a1").messages[0]!.children).toMatchObject([
      { status: "unknown" },
    ]);
    expect(read([...cut, user("u2", "a1", "Go")]).messages[1]!.status).toBe(
      "interrupted",
    );
  });

  it("sends a large output and input as their start and their size", () => {
    const large = "é".repeat(20_000);
    const { messages } = read([
      user("u1", null, "Begin"),
      answer("a1", "u1", "m1", call("c1", { command: large }), "tool_use"),
      result("r1", "a1", "c1", large),
      answer("a2", "r1", "m2", call("c2"), "tool_use"),
      result("r2", "a2", "c2", "<persisted-output>\nOutput too large"),
    ]);
    expect(messages[1]!.children[0]).toMatchObject({
      input: { command: "é".repeat(16_000) },
      inputBytes: 40_014,
      preview: "é".repeat(2_000),
      bytes: 40_000,
    });
    expect(messages[2]!.children[0]).not.toHaveProperty("bytes");
  });

  it("names a sub-agent and never sends a picture's bytes", () => {
    const { messages } = read([
      user("u1", null, [
        { type: "image", source: { type: "base64", data: "AAAA" } },
        said("Look"),
      ]),
      answer(
        "a1",
        "u1",
        "m1",
        {
          type: "tool_use",
          id: "c1",
          name: "Agent",
          input: { subagent_type: "Explore", prompt: "Find it" },
        },
        "tool_use",
      ),
      {
        ...result("r1", "a1", "c1", "Found"),
        toolUseResult: { agentId: "a0123456789abcdef" },
      },
    ]);
    expect(messages[0]!.children).toEqual([
      { type: "media", mediaType: "image/png" },
      { type: "text", text: "Look" },
    ]);
    expect(messages[1]!.children[0]).toMatchObject({
      subagent: { name: "Explore", thread: "a0123456789abcdef" },
    });
  });

  it("shows a compaction with its summary and an API error as an error", () => {
    const { messages } = read([
      ...LOG,
      {
        ...answer("a10", "a9", "m7", said("Overloaded")),
        isApiErrorMessage: true,
      },
    ]);
    expect(messages.find(({ id }) => id === "s1")).toMatchObject({
      role: "system",
      children: [{ type: "compaction", summary: "The story so far" }],
    });
    expect(messages.at(-1)).toMatchObject({
      status: "failed",
      children: [{ type: "error", message: "Overloaded" }],
    });
  });

  it("keeps each of a channel's events a message of its own", () => {
    const event = (n: number) =>
      `<channel source="board" type="note">event ${n}</channel>`;
    const { messages } = read(
      [
        user("u0", null, "Begin"),
        { ...user("u1", "u0", `${event(1)}\n${event(2)}`), isMeta: true },
      ],
      1,
    );
    expect(ids(messages)).toEqual(["u1#1", "u1"]);
  });

  it("is empty for a log without messages, and refuses an empty page", () => {
    expect(read([{ type: "mode", mode: "x" }])).toEqual({
      messages: [],
      above: undefined,
    });
    expect(() => read(LOG, 0)).toThrow("count must be at least 1");
  });
});
