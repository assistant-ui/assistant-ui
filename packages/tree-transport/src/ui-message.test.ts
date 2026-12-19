import type { UIMessage } from "ai";
import { expect, it } from "vitest";
import { fromUIMessage, toUIMessage } from "./ui-message.ts";

it("maps every part kind to the tree and back", () => {
  const message: UIMessage = {
    id: "m1",
    role: "assistant",
    metadata: { model: "test" },
    parts: [
      { type: "step-start" },
      { type: "reasoning", text: "thinking", state: "done", id: "r1" } as never,
      { type: "text", text: "**hi**", state: "streaming" },
      {
        type: "tool-search",
        toolCallId: "c1",
        state: "output-available",
        input: { q: "x" },
        output: { hits: [1, 2] },
        providerExecuted: true,
      },
      {
        type: "dynamic-tool",
        toolName: "mcp_fetch",
        toolCallId: "c2",
        state: "output-error",
        input: { url: "u" },
        errorText: "404",
      },
      {
        type: "tool-delete",
        toolCallId: "c3",
        state: "approval-requested",
        input: { path: "/a" },
        approval: { id: "ap1" },
      },
      {
        type: "tool-search",
        toolCallId: "c4",
        state: "input-streaming",
        input: undefined,
      },
      {
        type: "source-url",
        sourceId: "s1",
        url: "https://example.com",
        title: "Example",
      },
      {
        type: "source-document",
        sourceId: "s2",
        mediaType: "application/pdf",
        title: "Doc",
        filename: "d.pdf",
      },
      { type: "file", url: "data:image/png;base64,AA", mediaType: "image/png" },
      { type: "data-weather", id: "w1", data: { tempC: 18 } },
    ],
  };
  const tree = fromUIMessage(message);
  expect(tree.children.map((n) => n.type)).toEqual([
    "step",
    "reasoning",
    "text",
    "call",
    "call",
    "call",
    "call",
    "source",
    "source",
    "file",
    "data",
  ]);
  expect(toUIMessage(tree)).toEqual(message);
  expect(fromUIMessage(toUIMessage(tree))).toEqual(tree);
});
