import { describe, expect, it } from "vitest";
import toolMediaFixture from "./__fixtures__/tool-media.json";
import { toAdkStructuredEvents } from "./structuredEvents";
import type { AdkEvent } from "./types";

const makeEvent = (overrides: Partial<AdkEvent> = {}): AdkEvent => ({
  id: "evt-1",
  ...overrides,
});

describe("toAdkStructuredEvents", () => {
  it("converts a function call with args", () => {
    expect(
      toAdkStructuredEvents(
        makeEvent({
          author: "agent",
          content: {
            role: "model",
            parts: [
              {
                functionCall: { name: "search", id: "tc-1", args: { q: "x" } },
              },
            ],
          },
        }),
      ),
    ).toEqual([
      {
        type: "tool_call",
        call: { name: "search", id: "tc-1", args: { q: "x" } },
      },
    ]);
  });

  it("defaults a function call without args to empty args", () => {
    expect(
      toAdkStructuredEvents(
        makeEvent({
          author: "agent",
          content: {
            role: "model",
            parts: [{ functionCall: { name: "search", id: "tc-1" } }],
          },
        }),
      ),
    ).toEqual([
      { type: "tool_call", call: { name: "search", id: "tc-1", args: {} } },
    ]);
  });

  it("keeps the other parts of an event carrying a call without args", () => {
    expect(
      toAdkStructuredEvents(
        makeEvent({
          author: "agent",
          content: {
            role: "model",
            parts: [
              { functionCall: { name: "search" } },
              { text: "still here" },
            ],
          },
        }),
      ),
    ).toEqual([
      { type: "tool_call", call: { name: "search", args: {} } },
      { type: "content", content: "still here" },
    ]);
  });

  it("normalizes Python ADK snake_case wire events instead of dropping or misclassifying them", () => {
    expect(
      toAdkStructuredEvents({
        id: "evt-snake-1",
        author: "agent",
        content: {
          role: "model",
          parts: [
            { function_call: { id: "tc-1", name: "search", args: { q: "x" } } },
          ],
        },
      } as unknown as AdkEvent),
    ).toEqual([
      {
        type: "tool_call",
        call: { id: "tc-1", name: "search", args: { q: "x" } },
      },
    ]);

    expect(
      toAdkStructuredEvents({
        id: "evt-snake-2",
        error_code: "RATE_LIMIT",
        error_message: "Too many requests",
        actions: {
          requested_tool_confirmations: {
            "tc-1": { hint: "Confirm?", confirmed: false },
          },
        },
      } as unknown as AdkEvent),
    ).toEqual([
      {
        type: "error",
        errorCode: "RATE_LIMIT",
        errorMessage: "Too many requests",
      },
      {
        type: "tool_confirmation",
        confirmations: {
          "tc-1": { hint: "Confirm?", confirmed: false },
        },
      },
    ]);
  });

  it("ignores malformed event and content.parts payloads without throwing", () => {
    expect(toAdkStructuredEvents(null as unknown as AdkEvent)).toEqual([]);
    expect(
      toAdkStructuredEvents({
        id: "bad-call",
        content: { parts: [{ function_call: {}, extra: true }] },
      } as unknown as AdkEvent),
    ).toEqual([]);
    expect(
      toAdkStructuredEvents({
        id: "evt-bad-1",
        content: { parts: "not-an-array" },
      } as unknown as AdkEvent),
    ).toEqual([]);
    expect(
      toAdkStructuredEvents({
        id: "evt-bad-2",
        content: {
          parts: [
            null,
            42,
            { function_call: { name: "search", args: 42 } },
            { function_response: { response: 1 } },
            { text: "ok" },
          ],
        },
      } as unknown as AdkEvent),
    ).toEqual([{ type: "content", content: "ok" }]);
  });

  it("keeps content when actions is a scalar", () => {
    expect(
      toAdkStructuredEvents({
        id: "evt-invalid-actions",
        actions: 42,
        content: { parts: [{ text: "answer" }] },
      } as unknown as AdkEvent),
    ).toEqual([{ type: "content", content: "answer" }]);
  });

  it("preserves snake_case results and code execution in order", () => {
    const parts = [
      {
        function_response: { id: "t", name: "lookup", response: { ok: true } },
      },
      { executable_code: { code: "print(1)" } },
      { code_execution_result: { output: "1" } },
    ];
    expect(
      toAdkStructuredEvents({
        id: "e",
        content: { parts },
      } as unknown as AdkEvent),
    ).toEqual([
      {
        type: "tool_result",
        result: { id: "t", name: "lookup", response: { ok: true } },
      },
      { type: "call_code", code: { code: "print(1)" } },
      { type: "code_result", result: { output: "1" } },
    ]);
  });

  it("ignores empty requestedToolConfirmations maps and keeps finished events", () => {
    // Recorded google-adk 2.13.0 Runner events carry requestedToolConfirmations: {} on every event.
    for (const event of toolMediaFixture.events as unknown as AdkEvent[]) {
      expect(
        toAdkStructuredEvents(event).some(
          (entry) => entry.type === "tool_confirmation",
        ),
      ).toBe(false);
    }

    expect(
      toAdkStructuredEvents(
        makeEvent({
          author: "agent",
          actions: {
            skipSummarization: true,
            requestedToolConfirmations: {},
          },
        }),
      ),
    ).toEqual([{ type: "finished" }]);

    expect(
      toAdkStructuredEvents({
        id: "evt-snake-empty",
        author: "agent",
        actions: {
          skip_summarization: true,
          requested_tool_confirmations: {},
        },
      } as unknown as AdkEvent),
    ).toEqual([{ type: "finished" }]);
  });
});
