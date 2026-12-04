import { act } from "react";
import { createRoot } from "react-dom/client";
import { Text } from "react-native";
import { expect, it, vi } from "vitest";
import { useAuiState } from "@assistant-ui/store";
import {
  AssistantRuntimeProvider,
  MessageByIndexProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import { MessageRoot } from "./MessageRoot";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

it("tracks pointer hover independently of touch and clears it on unmount", async () => {
  const enter = vi.fn();
  const leave = vi.fn();
  const HoverState = () => {
    const hovering = useAuiState((s) => s.message.isHovering);
    return <Text>{hovering ? "hovered" : "idle"}</Text>;
  };
  const App = ({ showMessage }: { showMessage: boolean }) => {
    const runtime = useExternalStoreRuntime({
      messages: [{ id: "m1", role: "assistant" as const, content: "hello" }],
      onNew: async () => {},
      convertMessage: (message) => message,
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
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
      </AssistantRuntimeProvider>
    );
  };
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    await act(async () => root.render(<App showMessage />));
    const message = container.querySelector('[data-testid="message"]')!;
    const pointer = (type: string, pointerType: string) =>
      act(async () => {
        message.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType }),
        );
      });

    await pointer("pointerover", "touch");
    expect(container.textContent).toBe("idlehello");
    await pointer("pointerout", "touch");
    await pointer("pointerover", "mouse");
    expect(container.textContent).toBe("hoveredhello");
    await pointer("pointerout", "mouse");
    expect(container.textContent).toBe("idlehello");
    expect(enter).toHaveBeenCalledTimes(2);
    expect(leave).toHaveBeenCalledTimes(2);

    await pointer("pointerover", "mouse");
    expect(container.textContent).toBe("hoveredhello");
    await act(async () => root.render(<App showMessage={false} />));
    expect(container.textContent).toBe("idle");
  } finally {
    await act(async () => root.unmount());
  }
});
