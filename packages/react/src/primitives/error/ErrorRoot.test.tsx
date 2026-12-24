// @vitest-environment jsdom

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ThreadMessageLike } from "@assistant-ui/core";
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import { MessagePrimitiveError } from "../message/MessageError";
import { ThreadPrimitiveMessages } from "../thread/ThreadMessages";
import { ErrorPrimitiveMessage } from "./ErrorMessage";
import { ErrorPrimitiveRoot } from "./ErrorRoot";

const errorReply = (code: string, content = ""): ThreadMessageLike => ({
  role: "assistant",
  content,
  status: {
    type: "incomplete",
    reason: "error",
    error: { code, message: code },
  },
});

const nextQuestion: ThreadMessageLike = { role: "user", content: "What next?" };

const renderErrors = (turns: ThreadMessageLike[], isRunning = false) => {
  const messages: ThreadMessageLike[] = [
    { role: "user", content: "Hello" },
    ...turns,
  ];
  const Thread = () => {
    const runtime = useExternalStoreRuntime({
      messages,
      isRunning,
      convertMessage: (message) => message,
      onNew: async () => {},
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <ThreadPrimitiveMessages>
          {() => (
            <MessagePrimitiveError>
              <ErrorPrimitiveRoot>
                <ErrorPrimitiveMessage />
              </ErrorPrimitiveRoot>
            </MessagePrimitiveError>
          )}
        </ThreadPrimitiveMessages>
      </AssistantRuntimeProvider>
    );
  };
  return render(<Thread />);
};

describe("ErrorPrimitive.Root", () => {
  it("keeps an earlier error as an alert while a later reply runs", () => {
    const { getByRole } = renderErrors(
      [errorReply("failed"), nextQuestion],
      true,
    );
    const alert = getByRole("alert");
    expect(alert.textContent).toBe("failed");
    expect(alert.getAttribute("data-run-state")).toBeNull();
  });

  it("announces a reply running in another session as a status", () => {
    const { getByRole } = renderErrors([
      errorReply("run_in_progress", "partial"),
    ]);
    expect(getByRole("status").getAttribute("data-run-state")).toBe(
      "in-progress",
    );
  });

  it("marks an empty stale reply as a stale alert", () => {
    const { getByRole } = renderErrors([errorReply("run_stale")]);
    expect(getByRole("alert").getAttribute("data-run-state")).toBe("stale");
  });

  it("shows a stale reply with text as a plain alert", () => {
    const { getByRole } = renderErrors([errorReply("run_stale", "partial")]);
    expect(getByRole("alert").getAttribute("data-run-state")).toBeNull();
  });

  it("keeps a remote run's status after a later reply completes", () => {
    const { getByRole } = renderErrors([
      errorReply("run_in_progress"),
      nextQuestion,
      { role: "assistant", content: "Done" },
    ]);
    expect(getByRole("status").getAttribute("data-run-state")).toBe(
      "in-progress",
    );
  });
});
