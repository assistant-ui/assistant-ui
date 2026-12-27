// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import type { FC } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useLocalRuntime } from "@assistant-ui/core/react";
import { AssistantRuntimeProvider } from "../context";
import * as MessagePrimitive from "../primitives/message";
import * as ThreadPrimitive from "../primitives/thread";
import type { ChatModelAdapter } from "../index";

const noOpAdapter: ChatModelAdapter = {
  async *run() {},
};

const indentedCode = [
  "def total(items):",
  "    s = 0",
  "    for i in items:",
  "        s += i.price",
  "    return s",
].join("\n");

afterEach(cleanup);

const renderUserMessage = (Message: FC) => {
  const Harness: FC = () => {
    const runtime = useLocalRuntime(noOpAdapter, {
      initialMessages: [{ role: "user", content: indentedCode }],
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <ThreadPrimitive.Messages components={{ Message }} />
      </AssistantRuntimeProvider>
    );
  };
  return render(<Harness />);
};

describe("default text part whitespace", () => {
  it("preserves indentation in MessagePrimitive.Parts with white-space: pre-wrap", () => {
    const Message: FC = () => (
      <MessagePrimitive.Root>
        <MessagePrimitive.Parts />
      </MessagePrimitive.Root>
    );
    const { container } = renderUserMessage(Message);
    const paragraph = container.querySelector("p");

    expect(paragraph?.textContent).toBe(indentedCode);
    expect(paragraph?.style.whiteSpace).toBe("pre-wrap");
  });

  it("preserves indentation in MessagePrimitive.Unstable_PartsGrouped with white-space: pre-wrap", () => {
    const Message: FC = () => (
      <MessagePrimitive.Root>
        <MessagePrimitive.Unstable_PartsGrouped
          groupingFunction={(parts) =>
            parts.map((_, index) => ({ groupKey: undefined, indices: [index] }))
          }
          components={{}}
        />
      </MessagePrimitive.Root>
    );
    const { container } = renderUserMessage(Message);
    const paragraph = container.querySelector("p");

    expect(paragraph?.textContent).toBe(indentedCode);
    expect(paragraph?.style.whiteSpace).toBe("pre-wrap");
  });
});
