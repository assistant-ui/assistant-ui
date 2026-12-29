// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NESTED, shorten, toJson } from "./json.ts";

afterEach(() => vi.restoreAllMocks());

describe("shorten", () => {
  it("keeps 100 levels of lists and objects, and gives each string to `text`", () => {
    let value: unknown = "end";
    for (let i = 0; i < 101; i++) value = i % 2 ? [value] : { a: value };
    expect(JSON.stringify(shorten(value))).toContain(NESTED);
    expect(shorten({ a: ["x", 1, null] }, (text) => `${text}!`)).toEqual({
      a: ["x!", 1, null],
    });
  });
});

describe("toJson", () => {
  it("writes less where the engine gives up, and hides no other error", () => {
    expect(toJson({ a: 1 })).toBe('{"a":1}');
    vi.spyOn(JSON, "stringify").mockImplementationOnce(() => {
      throw new RangeError("Maximum call stack size exceeded");
    });
    expect(toJson({ a: 1 })).toBe('{"a":1}');
    const loop: Record<string, unknown> = {};
    loop["loop"] = loop;
    expect(() => toJson(loop)).toThrow(TypeError);
  });
});
