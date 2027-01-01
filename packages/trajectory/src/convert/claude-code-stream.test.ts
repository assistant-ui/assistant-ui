// @vitest-environment node
import { describe, expect, it } from "vitest";
import { claudeCodeStream } from "./claude-code-stream.ts";
import type { Message } from "./message.ts";
import { logFormats, readMessages } from "./read-messages.ts";

type Json = Record<string, unknown>;
const AT = "2026-12-18T10:00:00.000Z";
const LATER = "2026-12-18T10:00:09.000Z";
const USAGE = { input_tokens: 10, cache_read_input_tokens: 5 };

const event = (event: Json) => ({
  type: "stream_event",
  event,
  parent_tool_use_id: null,
});
const requesting = {
  type: "system",
  subtype: "status",
  status: "requesting",
  written_at: AT,
};
const starts = (id: string) =>
  event({
    type: "message_start",
    message: { id, model: "opus", content: [], usage: USAGE },
  });
const block = (index: number, content_block: Json) =>
  event({ type: "content_block_start", index, content_block });
const delta = (index: number, delta: Json) =>
  event({ type: "content_block_delta", index, delta });
const says = (index: number, text: string) =>
  delta(index, { type: "text_delta", text });
/** A finished block, as the stream gives it before the block's end. */
const whole = (id: string, content: Json, more: Json = {}) => ({
  type: "assistant",
  uuid: `${id}-${JSON.stringify(content).length}`,
  timestamp: LATER,
  parent_tool_use_id: null,
  message: { id, model: "opus", content: [content], stop_reason: null },
  ...more,
});
const ends = (stop_reason: string | null) => [
  event({
    type: "message_delta",
    delta: { stop_reason },
    usage: { output_tokens: 20 },
  }),
  event({ type: "message_stop" }),
];
const call = (id: string, name: string, input: Json) => ({
  type: "tool_use",
  id,
  name,
  input,
});
const result = (id: string, content: string, more: Json = {}) => ({
  type: "user",
  uuid: `r-${id}`,
  timestamp: LATER,
  parent_tool_use_id: null,
  message: {
    role: "user",
    content: [{ type: "tool_result", tool_use_id: id, content, ...more }],
  },
});

const pushAll = (messages: ({ type: string } & Json)[]) => {
  const { push } = claudeCodeStream();
  return messages.map((message) => push(message));
};

/** The lines Claude Code writes of a stream: its whole blocks and results, each under the one before. */
const logOf = (messages: Json[], stop_reason: string | null) => {
  let parentUuid = "u1";
  const lines: Json[] = [
    { type: "api-request", id: "q1", timestamp: AT },
    {
      type: "user",
      uuid: "u1",
      parentUuid: null,
      timestamp: AT,
      message: { role: "user", content: "Begin" },
    },
  ];
  for (const one of messages) {
    const { type, uuid, timestamp, message, tool_use_result } = one;
    if (type !== "assistant" && type !== "user") continue;
    lines.push({
      type,
      uuid,
      parentUuid,
      timestamp,
      requestRef: "q1",
      toolUseResult: tool_use_result,
      ...("tool_result_meta" in one && { toolDenialKind: "permission-rule" }),
      message:
        type === "user"
          ? message
          : {
              ...(message as Json),
              stop_reason,
              usage: { ...USAGE, output_tokens: 20 },
            },
    });
    parentUuid = uuid as string;
  }
  let end = 0;
  const entries = lines.map((line) => {
    const text = JSON.stringify(line);
    return { text, at: end, end: (end += text.length + 1) };
  });
  const format = logFormats["claude-code"]({ path: "s.jsonl", session: "s" });
  return readMessages(format, entries.toReversed(), { count: 9 }).messages;
};
const texts = (message: Message | undefined) =>
  message?.children.map((part) => ("text" in part ? part.text : part.type));

describe("claudeCodeStream", () => {
  it("grows one message through thinking, text and a call, in order", () => {
    const thinking = { type: "thinking", thinking: "", signature: "" };
    const seen = pushAll([
      requesting,
      starts("m1"),
      block(0, thinking),
      delta(0, { type: "thinking_delta", thinking: "Two " }),
      delta(0, { type: "thinking_delta", thinking: "files" }),
      whole("m1", { ...thinking, thinking: "Two files", signature: "s" }),
      block(1, { type: "text", text: "" }),
      says(1, "I'll "),
      says(1, "look"),
      block(2, call("c1", "Read", {})),
      delta(2, { type: "input_json_delta", partial_json: '{"file' }),
      whole("m1", call("c1", "Read", { file_path: "a" })),
    ]);
    expect(seen[0]).toBeUndefined();
    expect(seen[1]).toEqual({
      type: "message",
      id: "m1",
      role: "assistant",
      status: "streaming",
      harness: "claude-code",
      model: "opus",
      at: AT,
      children: [],
    });
    const thought = (text: string) => [{ type: "reasoning", text }];
    expect(seen[3]!.children).toEqual(thought("Two "));
    expect(seen[5]!.children).toEqual(thought("Two files"));
    expect(texts(seen[8])).toEqual(["Two files", "I'll look"]);
    expect(seen[9]!.children[2]).toMatchObject({
      type: "call",
      id: "c1",
      status: "running",
      input: {},
    });
    expect(seen[11]).toMatchObject({
      status: "streaming",
      children: [{}, {}, { status: "running", input: { file_path: "a" } }],
    });
  });

  it("is the message the log gives, with parallel calls answered while it is written", () => {
    const stream = [
      requesting,
      starts("m1"),
      block(0, { type: "text", text: "" }),
      says(0, "Both, then a helper."),
      whole("m1", { type: "text", text: "Both, then a helper." }),
      block(1, call("c1", "Read", {})),
      whole("m1", call("c1", "Read", { file_path: "a" })),
      result("c1", "rye 3"),
      block(2, call("c2", "Write", {})),
      whole("m1", call("c2", "Write", { file_path: "b", content: "x" })),
      block(3, call("c3", "Agent", {})),
      whole("m1", call("c3", "Agent", { subagent_type: "helper" })),
      ...ends("tool_use"),
      {
        ...result("c2", "Not now, please.", { is_error: true }),
        tool_result_meta: [{ id: "c2", non_execution_kind: "permission-rule" }],
      },
      { ...result("c3", "Six"), tool_use_result: { agentId: "a7" } },
    ];
    const seen = pushAll(stream);
    expect(
      seen[9]!.children.flatMap((part) =>
        part.type === "call" ? part.status : [],
      ),
    ).toEqual(["done", "running"]);
    expect(seen.at(-1)).toEqual(logOf(stream, "tool_use").at(-1));
    expect(seen.at(-1)).toMatchObject({
      status: "done",
      children: [
        { type: "text" },
        { status: "done" },
        { status: "failed", ended: "denied" },
        { status: "done", subagent: { thread: "a7" } },
      ],
    });
  });

  it("is the message the log gives when it was stopped in the middle of a sentence", () => {
    const stream = [
      requesting,
      starts("m1"),
      block(0, { type: "text", text: "" }),
      says(0, "Once there"),
      whole("m1", { type: "text", text: "Once there" }, { aborted: true }),
      ...ends(null),
    ];
    const stopped = {
      type: "user",
      uuid: "u2",
      timestamp: LATER,
      message: { role: "user", content: "[Request interrupted by user]" },
    };
    const streamed = pushAll(stream).at(-1);
    expect(streamed!.status).toBe("interrupted");
    expect(streamed).toEqual(logOf([...stream, stopped], null).at(-2));
  });

  it("stays through what a person sends meanwhile, until the next answer begins", () => {
    const words = {
      type: "user",
      uuid: "u2",
      isReplay: true,
      parent_tool_use_id: null,
      message: { role: "user", content: [{ type: "text", text: "Also" }] },
    };
    const seen = pushAll([
      starts("m1"),
      whole("m1", { type: "text", text: "One" }),
      ...ends("end_turn"),
      words,
      requesting,
      starts("m2"),
      block(0, { type: "text", text: "x" }),
      { type: "result" },
    ]);
    // the same object, so a reader that compares by identity draws nothing again
    expect(seen[3]).toBe(seen[2]);
    expect(seen[4]).toBe(seen[3]);
    expect(seen[5]).toBe(seen[3]);
    expect(seen.slice(5).map((message) => message?.id)).toEqual([
      "m1",
      "m2",
      "m2",
      "m2",
    ]);
    // a turn that ends in the middle of an answer stopped it
    expect(seen.slice(-2).map((message) => message?.status)).toEqual([
      "streaming",
      "interrupted",
    ]);
  });

  it("takes an answer that wasn't streamed, and leaves a subagent's and Claude Code's own words out", () => {
    const text = { type: "text", text: "One" };
    const [first, , ...rest] = pushAll([
      whole("m1", text),
      whole("m1", { type: "text", text: "Two" }),
      whole("m2", text, { parent_tool_use_id: "c1" }),
      { ...starts("m3"), parent_tool_use_id: "c1" },
      { ...whole("m4", text), message: { id: "m4", model: "<synthetic>" } },
    ]);
    expect(first).toMatchObject({ id: "m1", at: LATER });
    for (const message of rest) expect(texts(message)).toEqual(["One", "Two"]);
  });

  it("is the same object when a finished piece says what its deltas said", () => {
    const seen = pushAll([
      starts("m1"),
      block(0, { type: "text", text: "" }),
      says(0, "One"),
      whole("m1", { type: "text", text: "One" }),
    ]);
    expect(seen[3]).toBe(seen[2]);
  });

  it("ends each call of a line by what is said of it alone", () => {
    const meta = (id: string, more: Json) => ({ id, ...more });
    const seen = pushAll([
      whole("m1", call("c1", "Read", {})),
      whole("m1", call("c2", "Write", {})),
      whole("m1", call("c3", "Bash", {})),
      {
        type: "user",
        uuid: "r1",
        message: {
          content: ["c1", "c2", "c3"].map((tool_use_id) => ({
            type: "tool_result",
            tool_use_id,
            content: "x",
          })),
        },
        tool_result_meta: [
          meta("c3", { non_execution_kind: "user-rejected" }),
          meta("c2", {
            non_execution_kind: "user-rejected",
            permission_decision: { decision: "reject" },
          }),
        ],
      },
    ]);
    expect(
      seen[3]!.children.map((part) => part.type === "call" && part.ended),
    ).toEqual([undefined, "denied", "stopped"]);
  });

  it("leaves the answer before alone when one begins without an id", () => {
    const seen = pushAll([
      starts("m1"),
      block(0, { type: "text", text: "One" }),
      event({ type: "message_start", message: {} }),
      says(0, "x"),
      block(1, { type: "text", text: "x" }),
    ]);
    expect(seen[4]).toBe(seen[1]);
  });

  it("takes whatever a stream holds, without throwing", () => {
    const seen = pushAll([
      { type: "stream_event" },
      event({ type: "message_start" }),
      starts(""),
      whole("", { type: "text", text: "x" }),
      event({ type: "message_stop" }),
      says(0, "x"),
      { type: "assistant" },
      { type: "user" },
      result("c1", "x"),
      starts("m1"),
      event({ type: "content_block_start", index: 0 }),
      block(0, { type: "text" }),
      says(7, "x"),
      delta(0, { type: "text_delta", text: 1 }),
      delta(0, { type: "new_delta", text: "x" }),
      result("c1", "x"),
      says(0, "One"),
    ]);
    expect(seen.slice(0, 9)).toEqual(Array(9).fill(undefined));
    expect(texts(seen.at(-1))).toEqual(["One"]);
  });
});
