// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import type { FC, PropsWithChildren } from "react";
import { describe, expect, it, vi } from "vitest";
import { useAuiState } from "@assistant-ui/store";
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
  type ThreadMessageLike,
} from "../index";
import * as ThreadPrimitive from "../primitives/thread";

const messages: ThreadMessageLike[] = [
  { id: "u1", role: "user", content: [{ type: "text", text: "Hi" }] },
  { id: "a1", role: "assistant", content: [{ type: "text", text: "Hello" }] },
];

const Provider: FC<PropsWithChildren<{ onNew?: () => Promise<void> }>> = ({
  children,
  onNew = async () => {},
}) => {
  const runtime = useExternalStoreRuntime({
    messages,
    convertMessage: (m: ThreadMessageLike) => m,
    onNew,
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
};

// A follow-up suggestion rendered inside an assistant message, where the
// nearest composer scope is that message's edit composer, which does not
// exist unless the message is being edited.
const AssistantMessage: FC = () => (
  <>
    <ThreadPrimitive.Suggestion prompt="Tell me more">
      Tell me more
    </ThreadPrimitive.Suggestion>
    <ThreadPrimitive.Suggestion prompt="Go on" send>
      Go on
    </ThreadPrimitive.Suggestion>
  </>
);

const ThreadComposerText: FC = () => {
  const text = useAuiState((s) => s.thread.composer.text);
  return <output data-testid="composer-text">{text}</output>;
};

describe("ThreadPrimitive.Suggestion inside a message", () => {
  it("writes the prompt into the thread composer", () => {
    render(
      <Provider>
        <ThreadPrimitive.Messages
          components={{ UserMessage: () => null, AssistantMessage }}
        />
        <ThreadComposerText />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Tell me more" }));

    expect(screen.getByTestId("composer-text").textContent).toBe(
      "Tell me more",
    );
  });

  it("sends the prompt as a new message", () => {
    const onNew = vi.fn(async () => {});
    render(
      <Provider onNew={onNew}>
        <ThreadPrimitive.Messages
          components={{ UserMessage: () => null, AssistantMessage }}
        />
      </Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Go on" }));

    expect(onNew).toHaveBeenCalledWith(
      expect.objectContaining({
        content: [{ type: "text", text: "Go on" }],
      }),
    );
  });
});
