import { describe, expect, it } from "vitest";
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
        id: "evt-bad-1",
        content: { parts: "not-an-array" },
      } as unknown as AdkEvent),
    ).toEqual([]);
    expect(
      toAdkStructuredEvents({
        id: "evt-bad-2",
        content: { parts: [null, 42, { text: "ok" }] },
      } as unknown as AdkEvent),
    ).toEqual([{ type: "content", content: "ok" }]);
  });
});
