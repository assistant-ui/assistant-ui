import type { ComponentType } from "react";
import { cleanup, render, type RenderOptions } from "@testing-library/react";
import { onTestFinished, vi } from "vitest";
import {
  AssistantRuntimeProvider,
  useExternalStoreRuntime,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { AssistantPanelProvider } from "../components/pages/docs/assistant/context";
import { XuluxAnalyticsProvider } from "../lib/xulux/analytics-context";

export function renderXuluxThread(
  Thread: ComponentType,
  options?: RenderOptions,
) {
  onTestFinished(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );

  function Chat({ text }: { text?: string }) {
    const messages: ThreadMessageLike[] = [
      { id: "user", role: "user", content: "Hello" },
    ];
    if (text !== undefined) {
      messages.push({
        id: "reply",
        role: "assistant",
        content: text,
        status: { type: "running" },
      });
    }
    const runtime = useExternalStoreRuntime({
      messages,
      convertMessage: (message) => message,
      onNew: async () => {},
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <AssistantPanelProvider>
          <XuluxAnalyticsProvider sessionId="test">
            <Thread />
          </XuluxAnalyticsProvider>
        </AssistantPanelProvider>
      </AssistantRuntimeProvider>
    );
  }

  const { container, rerender } = render(<Chat />, options);
  return { container, reply: (text: string) => rerender(<Chat text={text} />) };
}
