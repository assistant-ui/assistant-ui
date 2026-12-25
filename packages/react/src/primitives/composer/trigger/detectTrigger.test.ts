import { describe, it, expect } from "vitest";
import { detectTrigger, type TriggerMatcher } from "./detectTrigger";

describe("detectTrigger", () => {
  it.each([
    ["at the cursor", "hello @wea", "@", 10, "wea", 6],
    ["at the start of the text", "@foo", "@", 4, "foo", 0],
    ["with an empty query", "hello @", "@", 7, "", 6],
    ["with several characters", "hello @@foo", "@@", 11, "foo", 6],
    ["after a tab", "hello\t@foo", "@", 10, "foo", 6],
    ["after a full-width space", "hello\u3000@foo", "@", 10, "foo", 6],
    ["after a no-break space", "hello\u00a0@foo", "@", 10, "foo", 6],
    ["closest to the cursor", "hello @old text @new", "@", 20, "new", 16],
  ])("finds a trigger %s", (_, text, trigger, cursor, query, offset) => {
    expect(detectTrigger(text, trigger, cursor)).toEqual({
      query,
      offset,
      endOffset: cursor,
    });
  });

  it.each([
    ["the text has none", "hello world", 11],
    ["it comes after the cursor", "hello @weather", 5],
    ["it follows a word character", "email@test", 10],
    ["a space ends the query", "@foo bar", 8],
    ["a newline ends the query", "@foo\nbar", 8],
    ["a full-width space ends the query", "@foo\u3000bar", 8],
    ["it is the full-width form", "hello \uff20foo", 10],
  ])("returns null when %s", (_, text, cursor) => {
    expect(detectTrigger(text, "@", cursor)).toBeNull();
  });

  it("keeps a matcher endOffset that is not the query length", () => {
    const matchNormalized: TriggerMatcher = (
      text,
      triggerChar,
      cursorPosition,
    ) => {
      const textUpToCursor = text.slice(0, cursorPosition);
      const offset = textUpToCursor.lastIndexOf(triggerChar);
      if (offset === -1) return null;
      return {
        query: "example",
        offset,
        endOffset: cursorPosition,
      };
    };

    expect(
      detectTrigger("hello @Example UK", "@", 17, matchNormalized),
    ).toEqual({
      query: "example",
      offset: 6,
      endOffset: 17,
    });
  });

  it("rejects a matcher whose offset is not the trigger", () => {
    const match: TriggerMatcher = () => ({
      query: "x",
      offset: 0,
      endOffset: 2,
    });
    expect(detectTrigger("hello @x", "@", 8, match)).toBeNull();
  });

  it("rejects a matcher that matches at the caret", () => {
    const match: TriggerMatcher = () => ({
      query: "",
      offset: 6,
      endOffset: 7,
    });
    expect(detectTrigger("hello @foo", "@", 6, match)).toBeNull();
  });

  it("rejects a matcher whose endOffset is inside the trigger", () => {
    const match: TriggerMatcher = () => ({
      query: "",
      offset: 6,
      endOffset: 6,
    });
    expect(detectTrigger("hello @foo", "@", 10, match)).toBeNull();
  });
});
