// @vitest-environment jsdom

import { act } from "react";
import type { UIMessage } from "ai";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAISDKRuntime } from "./useAISDKRuntime";

afterEach(cleanup);

const createChat = (id: string, messages: UIMessage[]) => ({
  id,
  status: "ready",
  error: undefined,
  messages,
  setMessages: vi.fn(),
  sendMessage: vi.fn(async () => {}),
  regenerate: vi.fn(async () => {}),
  addToolResult: vi.fn(),
  addToolOutput: vi.fn(async () => {}),
  addToolApprovalResponse: vi.fn(),
  stop: vi.fn(),
});

const storedCall = (id: string, name: string): UIMessage[] => [
  { id: `${id}-u`, role: "user", parts: [{ type: "text", text: "hi" }] },
  {
    id: `${id}-a`,
    role: "assistant",
    parts: [
      { type: "step-start" },
      {
        type: "tool-delete_project",
        toolCallId: `${id}-call`,
        state: "input-available",
        input: { name },
      },
    ],
  } as UIMessage,
];

it("does not run a stored tool call of a chat switched to while mounted", async () => {
  const execute = vi.fn(async (_args: unknown) => "deleted");
  let chat = createChat("chat-1", [
    { id: "u1", role: "user", parts: [{ type: "text", text: "hello" }] },
  ]);
  let runtime!: ReturnType<typeof useAISDKRuntime>;
  const Host = () => {
    runtime = useAISDKRuntime(chat as never);
    return null;
  };
  const view = render(<Host />);
  act(() => {
    runtime.registerModelContextProvider({
      getModelContext: () => ({
        tools: {
          delete_project: {
            parameters: { type: "object", properties: {} },
            execute,
          },
        },
      }),
    });
  });

  chat = createChat("chat-2", storedCall("c2", "payroll"));
  view.rerender(<Host />);
  await waitFor(() =>
    expect(runtime.thread.getState().messages.map((m) => m.id)).toEqual([
      "c2-u",
      "c2-a",
    ]),
  );

  // Calls start in snapshot order, so once a call made after the switch has
  // run, a stored call that was going to run has as well.
  chat = createChat("chat-2", [
    ...storedCall("c2", "payroll"),
    ...storedCall("c3", "scratch"),
  ]);
  view.rerender(<Host />);
  await waitFor(() => expect(execute).toHaveBeenCalled());

  expect(execute.mock.calls.map(([args]) => args)).toEqual([
    { name: "scratch" },
  ]);
});
