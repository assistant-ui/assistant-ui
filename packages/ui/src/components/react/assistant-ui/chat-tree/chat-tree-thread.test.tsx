import type { ConversationNode } from "@assistant-ui/chat-tree";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TreeStore } from "react-unist-statepatch";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ChatTreeThread } from "./chat-tree-thread";

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

it("puts a message whose answer was lost back in the composer, and sends it once", async () => {
  const tree = new TreeStore<ConversationNode>({
    type: "conversation",
    id: "a",
    status: "idle",
    children: [],
  });
  const send = vi.fn(async () => {
    throw new Error("offline");
  });
  render(<ChatTreeThread chat={{ tree, status: "idle", send }} />);
  const input = screen.getByLabelText<HTMLTextAreaElement>("Message input");
  fireEvent.change(input, { target: { value: "Hello" } });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input.value).toBe("");
  await waitFor(() => expect(input.value).toBe("Hello"));
  expect(send).toHaveBeenCalledExactlyOnceWith("Hello");
});
