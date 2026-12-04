import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Text } from "react-native";
import { expect, it, vi } from "vitest";
import type { ThreadMessageLike } from "@assistant-ui/core";
import { useAuiState } from "@assistant-ui/store";
import {
  AssistantRuntimeProvider,
  MessageByIndexProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import { MessageRoot } from "./MessageRoot";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const Runtime = ({ children }: { children: ReactNode }) => {
  const runtime = useExternalStoreRuntime<ThreadMessageLike>({
    messages: [
      { id: "m1", role: "user", content: "hello" },
      { id: "m2", role: "assistant", content: "hi" },
    ],
    onNew: async () => {},
    convertMessage: (message) => message,
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {children}
    </AssistantRuntimeProvider>
  );
};

const HoverState = () => {
  const hovering = useAuiState((s) => s.message.isHovering);
  return <Text>{hovering ? "hovered" : "idle"}</Text>;
};

const pointer = (target: Element, type: string, pointerType: string) =>
  act(async () => {
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerType }),
    );
  });

it("tracks pointer hover independently of touch and clears it on unmount", async () => {
  const enter = vi.fn();
  const leave = vi.fn();
  const App = ({ showMessage }: { showMessage: boolean }) => {
    return (
      <Runtime>
        <MessageByIndexProvider index={0}>
          <HoverState />
          {showMessage && (
            <MessageRoot
              testID="message"
              onPointerEnter={enter}
              onPointerLeave={leave}
            >
              <Text>hello</Text>
            </MessageRoot>
          )}
        </MessageByIndexProvider>
      </Runtime>
    );
  };
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () => root.render(<App showMessage />));
    const message = container.querySelector('[data-testid="message"]')!;
    await pointer(message, "pointerover", "touch");
    expect(container.textContent).toBe("idlehello");
    await pointer(message, "pointerover", "mouse");
    expect(container.textContent).toBe("hoveredhello");
    await pointer(message, "pointerout", "touch");
    expect(container.textContent).toBe("hoveredhello");
    await pointer(message, "pointerout", "mouse");
    expect(container.textContent).toBe("idlehello");
    expect(enter).toHaveBeenCalledTimes(2);
    expect(leave).toHaveBeenCalledTimes(2);

    await pointer(message, "pointerover", "mouse");
    expect(container.textContent).toBe("hoveredhello");
    await act(async () => root.render(<App showMessage={false} />));
    expect(container.textContent).toBe("idle");
  } finally {
    await act(async () => root.unmount());
  }
});

it("transfers hover when a mounted message root switches messages", async () => {
  const App = ({ index }: { index: number }) => (
    <Runtime>
      <MessageByIndexProvider index={0}>
        <HoverState />
      </MessageByIndexProvider>
      <MessageByIndexProvider index={1}>
        <HoverState />
      </MessageByIndexProvider>
      <MessageByIndexProvider index={index}>
        <MessageRoot testID="message">{null}</MessageRoot>
      </MessageByIndexProvider>
    </Runtime>
  );
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () => root.render(<App index={0} />));
    const message = container.querySelector('[data-testid="message"]')!;
    await pointer(message, "pointerover", "mouse");
    expect(container.textContent).toBe("hoveredidle");

    await act(async () => root.render(<App index={1} />));
    expect(container.querySelector('[data-testid="message"]')).toBe(message);
    expect(container.textContent).toBe("idlehovered");

    await pointer(message, "pointerout", "mouse");
    await act(async () => root.render(<App index={0} />));
    expect(container.textContent).toBe("idleidle");
  } finally {
    await act(async () => root.unmount());
  }
});
