// @vitest-environment jsdom

import * as upstream from "@assistant-ui/ai-sdk";
import { AssistantRuntimeProvider, useAuiState } from "@assistant-ui/react";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import * as entry from "./index";

afterEach(cleanup);

// oxlint cannot follow the `export *` from @assistant-ui/ai-sdk when it is unbuilt, so members are read through a typed alias.
const index: typeof entry = entry;

describe("@assistant-ui/react-ai-sdk", () => {
  it("exports exactly what @assistant-ui/ai-sdk exports", () => {
    const exported: Record<string, unknown> = { ...entry };
    const expected: Record<string, unknown> = { ...upstream };

    expect(Object.keys(exported).sort()).toEqual(Object.keys(expected).sort());
    for (const name of Object.keys(expected)) {
      expect(exported[name]).toBe(expected[name]);
    }
  });

  it("includes the web-only runtime and tool exports", () => {
    expect(index.useChatRuntime).toBeTypeOf("function");
    expect(index.AssistantChatTransport).toBeTypeOf("function");
    expect(index.AISDKThreads).toBeTypeOf("function");
    expect(index.AISDKToolkit).toBeTypeOf("function");
  });

  it("streams a reply through the web provider and store", async () => {
    let runtime: ReturnType<typeof entry.useChatRuntime>;
    const Transcript = () => {
      const messages = useAuiState((s) => s.thread.messages);
      return messages.map((message) => (
        <p key={message.id}>
          {message.content.map((part) => part.type === "text" && part.text)}
        </p>
      ));
    };
    const Host = () => {
      runtime = index.useChatRuntime({
        transport: {
          async sendMessages() {
            return new ReadableStream({
              start(controller) {
                controller.enqueue({ type: "text-start", id: "answer" });
                controller.enqueue({
                  type: "text-delta",
                  id: "answer",
                  delta: "reply",
                });
                controller.enqueue({ type: "text-end", id: "answer" });
                controller.enqueue({ type: "finish", finishReason: "stop" });
                controller.close();
              },
            });
          },
          reconnectToStream: async () => null,
        },
      });
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Transcript />
        </AssistantRuntimeProvider>
      );
    };

    const view = render(<Host />);
    expect(view.queryAllByRole("paragraph")).toHaveLength(0);
    await act(async () => runtime.thread.append("question"));
    await view.findByText("reply");
    await waitFor(() => {
      expect(runtime.thread.getState().isRunning).toBe(false);
      expect(runtime.thread.getState().messages.at(-1)).toMatchObject({
        role: "assistant",
        status: { type: "complete" },
      });
    });
    expect(view.getAllByRole("paragraph").map((p) => p.textContent)).toEqual([
      "question",
      "reply",
    ]);
  });
});
