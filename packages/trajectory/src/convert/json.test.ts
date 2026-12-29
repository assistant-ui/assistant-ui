// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { jsonPart, shorten, toJson } from "./json.ts";

afterEach(() => vi.restoreAllMocks());

describe("shorten", () => {
  it("keeps 100 levels of lists and objects, and gives each string to `text`", () => {
    let value: unknown = "end";
    for (let i = 0; i < 101; i++) value = i % 2 ? [value] : { a: value };
    expect(JSON.stringify(shorten(value))).toContain("[nested too deep]");
    expect(shorten({ a: ["x", 1, null] }, (text) => `${text}!`)).toEqual({
      a: ["x!", 1, null],
    });
  });
});

describe("toJson", () => {
  it("writes less where the engine gives up", () => {
    expect(toJson({ a: 1 })).toBe('{"a":1}');
    expect(jsonPart({ a: 1 })).toEqual({ type: "text", text: '{"a":1}' });
    vi.spyOn(JSON, "stringify").mockImplementationOnce(() => {
      throw new RangeError("Maximum call stack size exceeded");
    });
    expect(jsonPart({ a: 1 })).toEqual({
      type: "text",
      text: '{"a":1}',
      truncated_fields: { text: {} },
    });
  });
});
