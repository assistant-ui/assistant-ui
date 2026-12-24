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

const renderCopyAction = (copy: (text: string) => void) => {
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
  return render(<App />);
};

const settle = () => new Promise((resolve) => setImmediate(resolve));

it("keeps a message action visible before keyboard focus and activates it on Enter", async () => {
  const copy = vi.fn();
  const { lastFrame, stdin } = renderCopyAction(copy);

  await vi.waitFor(() => expect(lastFrame()).toBe("Copy"));
  stdin.write("\t");
  await vi.waitFor(() => expect(lastFrame()).toBe("[Copy]"));
  stdin.write("\r");
  await vi.waitFor(() => expect(copy).toHaveBeenCalledWith("hello"));
  await settle();
  expect(copy).toHaveBeenCalledTimes(1);
});

it("copies exactly once when Enter arrives as the focused frame is painted", async () => {
  const copy = vi.fn();
  const { lastFrame, stdin, stdout } = renderCopyAction(copy);

  await vi.waitFor(() => expect(lastFrame()).toBe("Copy"));
  const write = stdout.write;
  let sentEnter = false;
  stdout.write = (frame: string) => {
    write(frame);
    if (!sentEnter && frame === "[Copy]") {
      sentEnter = true;
      stdin.write("\r");
    }
  };
  stdin.write("\t");
  await vi.waitFor(() => expect(lastFrame()).toBe("[Copy]"));
  stdout.write = write;
  await vi.waitFor(() => expect(copy).toHaveBeenCalledWith("hello"));
  await settle();
  expect(sentEnter).toBe(true);
  expect(copy).toHaveBeenCalledTimes(1);
});
