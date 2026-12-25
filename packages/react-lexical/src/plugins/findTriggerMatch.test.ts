import { describe, it, expect } from "vitest";
import type { TextNode } from "lexical";
import { findTriggerMatch } from "./DirectivePlugin";
import type { Unstable_TriggerMatcher } from "@assistant-ui/react";

const matchFromLastTrigger: Unstable_TriggerMatcher = (
  text,
  triggerChar,
  cursorPosition,
) => {
  const textUpToCursor = text.slice(0, cursorPosition);
  const offset = textUpToCursor.lastIndexOf(triggerChar);
  if (offset === -1) return null;
  return {
    query: textUpToCursor.slice(offset + triggerChar.length),
    offset,
    endOffset: cursorPosition,
  };
};

function mockTextNode(text: string): TextNode {
  return { getTextContent: () => text } as unknown as TextNode;
}

describe("findTriggerMatch", () => {
  it.each([
    ["at the cursor", "hello @wea", "@", 10, "wea", 6],
    ["at the start of the text", "@foo", "@", 4, "foo", 0],
    ["with an empty query", "hello @", "@", 7, "", 6],
    ["with several characters", "hello @@foo", "@@", 11, "foo", 6],
    ["after a newline", "line1\n@foo", "@", 10, "foo", 6],
    ["after a full-width space", "hello\u3000@foo", "@", 10, "foo", 6],
    ["after a no-break space", "hello\u00a0@foo", "@", 10, "foo", 6],
    ["before the anchor only", "@first @second", "@", 6, "first", 0],
  ])("finds a trigger %s", (_, text, trigger, anchor, query, startOffset) => {
    const node = mockTextNode(text);
    expect(findTriggerMatch(trigger, node, anchor)).toEqual({
      query,
      node,
      startOffset,
      endOffset: anchor,
    });
  });

  it.each([
    ["the text has none", "hello world", 11],
    ["it comes after the anchor", "hello @weather", 5],
    ["it follows a word character", "email@test", 10],
    ["a space ends the query", "@foo bar", 8],
    ["a newline ends the query", "@foo\nbar", 8],
  ])("returns null when %s", (_, text, anchor) => {
    expect(findTriggerMatch("@", mockTextNode(text), anchor)).toBeNull();
  });

  it("uses a custom matcher for multi-word queries", () => {
    const node = mockTextNode("@Example UK");
    expect(findTriggerMatch("@", node, 11, matchFromLastTrigger)).toEqual({
      query: "Example UK",
      node,
      startOffset: 0,
      endOffset: 11,
    });
  });

  it("uses the matcher endOffset instead of the caret", () => {
    const matchSpan: Unstable_TriggerMatcher = () => ({
      query: "example",
      offset: 0,
      endOffset: 11,
    });
    const node = mockTextNode("@Example UK extra");
    expect(findTriggerMatch("@", node, 17, matchSpan)).toEqual({
      query: "example",
      node,
      startOffset: 0,
      endOffset: 11,
    });
  });

  it("rejects a matcher whose offset is not the trigger", () => {
    const match: Unstable_TriggerMatcher = () => ({
      query: "x",
      offset: 0,
      endOffset: 2,
    });
    const node = mockTextNode("hello @x");
    expect(findTriggerMatch("@", node, 8, match)).toBeNull();
  });
});
