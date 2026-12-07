import { Text } from "ink";
import { cleanup, render } from "ink-testing-library";
import { afterEach, expect, it, vi } from "vitest";
import {
  AssistantRuntimeProvider,
  MessageByIndexProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import { ActionBarCopy } from "../actionBar/ActionBarCopy";
import { MessageRoot } from "./MessageRoot";

afterEach(cleanup);

it("keeps a message action visible before keyboard focus and activates it on Enter", async () => {
  const copy = vi.fn();
  const App = () => {
    const runtime = useExternalStoreRuntime({
      messages: [{ id: "m1", role: "assistant" as const, content: "hello" }],
      onNew: async () => {},
      convertMessage: (message) => message,
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <MessageByIndexProvider index={0}>
          <MessageRoot>
            <ActionBarCopy copyToClipboard={copy}>
              {({ isFocused }) => <Text>{isFocused ? "[Copy]" : "Copy"}</Text>}
            </ActionBarCopy>
          </MessageRoot>
        </MessageByIndexProvider>
      </AssistantRuntimeProvider>
    );
  };

  const { lastFrame, stdin } = render(<App />);
  await vi.waitFor(() => expect(lastFrame()).toBe("Copy"));
  stdin.write("\t");
  await vi.waitFor(() => expect(lastFrame()).toBe("[Copy]"));
  stdin.write("\r");
  await vi.waitFor(() => expect(copy).toHaveBeenCalledWith("hello"));
});
