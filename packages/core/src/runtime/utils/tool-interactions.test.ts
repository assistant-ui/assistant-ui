import { describe, expect, it } from "vitest";
import {
  TOOL_INTERACTION_LIMITS,
  appendToolInteraction,
  createToolInteraction,
  mergeToolInteractionLogs,
  readToolInteractionLog,
} from "./tool-interactions";

describe("createToolInteraction", () => {
  it("creates action and human-response interactions", () => {
    expect(
      createToolInteraction(
        { type: "action", payload: { $input: "approved" } },
        10,
      ),
    ).toEqual({
      type: "action",
      occurredAt: 10,
      payload: { $input: "approved" },
    });
    expect(
      createToolInteraction({ type: "human-response", payload: false }, 11),
    ).toEqual({ type: "human-response", occurredAt: 11, payload: false });
  });

  it.each([false, 0, "", null])("keeps the human response %j", (payload) => {
    expect(
      createToolInteraction({ type: "human-response", payload }, 10),
    ).toHaveProperty("payload", payload);
  });

  it("clones shared payload values without treating them as cycles", () => {
    const answer = { value: "yes" };
    const payload = { answer, selections: [answer, answer] };
    const interaction = createToolInteraction({ type: "action", payload }, 10);

    payload.answer.value = "no";

    expect(interaction.payload).toEqual({
      answer: { value: "yes" },
      selections: [{ value: "yes" }, { value: "yes" }],
    });
    expect(interaction.payload).not.toBe(payload);
  });

  it.each([
    ["undefined", undefined],
    ["a function", () => {}],
    ["a bigint", 1n],
    ["a symbol", Symbol("value")],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["a date", new Date()],
    ["a map", new Map()],
    [
      "a class instance",
      new (class Payload {
        readonly value = "x";
      })(),
    ],
  ])("rejects %s", (_label, payload) => {
    expect(() =>
      createToolInteraction({ type: "human-response", payload }, 10),
    ).toThrow("plain JSON");
  });

  it("rejects a cycle", () => {
    const payload: { self?: unknown } = {};
    payload.self = payload;

    expect(() =>
      createToolInteraction({ type: "human-response", payload }, 10),
    ).toThrow("plain JSON");
  });

  it("rejects invalid action payloads, interaction types, and large payloads", () => {
    expect(() =>
      createToolInteraction({ type: "action", payload: ["not an object"] }, 10),
    ).toThrow("JSON object");
    expect(() =>
      createToolInteraction({ type: "unknown", payload: null } as never, 10),
    ).toThrow("Unknown tool interaction type");
    expect(() =>
      createToolInteraction(
        {
          type: "human-response",
          payload: "x".repeat(TOOL_INTERACTION_LIMITS.payloadLength),
        },
        10,
      ),
    ).toThrow("limited");
  });
});

describe("mergeToolInteractionLogs", () => {
  const entry = {
    type: "action",
    occurredAt: 1,
    payload: { a: 1, b: 2 },
  } as const;

  it("reads the current log when stored history is absent", () => {
    expect(mergeToolInteractionLogs(undefined, undefined)).toBeUndefined();
    expect(
      mergeToolInteractionLogs(undefined, { entries: [] }),
    ).toBeUndefined();
    expect(
      mergeToolInteractionLogs(undefined, { entries: [entry, entry] }),
    ).toEqual({ entries: [entry, entry] });
  });

  it("keeps stored history when the current log is unreadable", () => {
    const stored = { entries: [entry], omitted: 2 };
    expect(mergeToolInteractionLogs(stored, { entries: [] })).toBe(stored);
  });

  it("appends distinct entries in order and skips structural duplicates", () => {
    const duplicate = { ...entry, payload: { b: 2, a: 1 } };
    const response = { ...entry, type: "human-response" } as const;
    const later = { ...entry, occurredAt: 2 };
    const changed = { ...entry, payload: { a: 2, b: 2 } };
    expect(
      mergeToolInteractionLogs(
        { entries: [entry], omitted: 2 },
        {
          entries: [duplicate, response, later, changed, response],
          omitted: 1,
        },
      ),
    ).toEqual({ entries: [entry, response, later, changed], omitted: 2 });
  });

  it("counts evictions on top of the larger incoming omitted count", () => {
    const entries = Array.from(
      { length: TOOL_INTERACTION_LIMITS.entries },
      (_, occurredAt) => ({ ...entry, occurredAt }),
    );
    const next = { ...entry, occurredAt: entries.length };
    expect(
      mergeToolInteractionLogs(
        { entries, omitted: 1 },
        { entries: [next], omitted: 3 },
      ),
    ).toEqual({ entries: [...entries.slice(1), next], omitted: 4 });
  });
});

describe("appendToolInteraction", () => {
  const interaction = (occurredAt: number, payload: unknown = occurredAt) =>
    ({
      type: "human-response" as const,
      occurredAt,
      payload,
    }) as ReturnType<typeof createToolInteraction>;

  it("evicts the oldest entries past the entry limit", () => {
    let log = appendToolInteraction(undefined, interaction(0));
    for (let index = 1; index <= TOOL_INTERACTION_LIMITS.entries; index += 1) {
      log = appendToolInteraction(log, interaction(index));
    }

    expect(log).toMatchObject({ omitted: 1 });
    expect(log.entries).toHaveLength(TOOL_INTERACTION_LIMITS.entries);
    expect(log.entries[0]).toHaveProperty("occurredAt", 1);
    expect(log.entries.at(-1)).toHaveProperty(
      "occurredAt",
      TOOL_INTERACTION_LIMITS.entries,
    );
  });

  it("evicts entries past the log length across calls", () => {
    const payload = "x".repeat(16_000);
    let log = appendToolInteraction(undefined, interaction(0, payload));
    for (let index = 1; index < 5; index += 1) {
      log = appendToolInteraction(log, interaction(index, payload));
    }

    expect(log).toMatchObject({ omitted: 1 });
    expect(log.entries.map((entry) => entry.occurredAt)).toEqual([1, 2, 3, 4]);

    log = appendToolInteraction(log, interaction(5, payload));

    expect(log).toMatchObject({ omitted: 2 });
    expect(log.entries.map((entry) => entry.occurredAt)).toEqual([2, 3, 4, 5]);
  });
});

describe("readToolInteractionLog", () => {
  const interaction = (occurredAt: number, payload: unknown = occurredAt) => ({
    type: "human-response",
    occurredAt,
    payload,
  });

  it("keeps readable entries and a positive omitted count", () => {
    const log = readToolInteractionLog({
      entries: [
        { type: "action", occurredAt: 1, payload: { $input: "yes" } },
        { type: "human-response", occurredAt: 2, payload: false },
        { type: "unknown", occurredAt: 3, payload: null },
        { type: "action", occurredAt: Number.POSITIVE_INFINITY, payload: {} },
        { type: "human-response", occurredAt: 4, payload: () => {} },
        { type: "action", occurredAt: 5, payload: [] },
      ],
      omitted: 3,
    });

    expect(log).toEqual({
      entries: [
        { type: "action", occurredAt: 1, payload: { $input: "yes" } },
        { type: "human-response", occurredAt: 2, payload: false },
      ],
      omitted: 3,
    });
  });

  it("evicts the oldest readable entries past the entry limit", () => {
    const log = readToolInteractionLog({
      entries: Array.from(
        { length: TOOL_INTERACTION_LIMITS.entries + 1 },
        (_, index) => interaction(index),
      ),
      omitted: 2,
    });

    expect(log).toMatchObject({ omitted: 3 });
    expect(log?.entries).toHaveLength(TOOL_INTERACTION_LIMITS.entries);
    expect(log?.entries[0]).toHaveProperty("occurredAt", 1);
  });

  it("evicts the oldest readable entries past the log length", () => {
    const payload = "x".repeat(16_000);
    const log = readToolInteractionLog({
      entries: Array.from({ length: 5 }, (_, index) =>
        interaction(index, payload),
      ),
      omitted: 2,
    });

    expect(log).toMatchObject({ omitted: 3 });
    expect(log?.entries.map((entry) => entry.occurredAt)).toEqual([1, 2, 3, 4]);
  });

  it.each([null, "log", [], {}, { entries: [] }])(
    "returns undefined for unreadable logs: %j",
    (value) => {
      expect(readToolInteractionLog(value)).toBeUndefined();
    },
  );
});
