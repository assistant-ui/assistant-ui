import type { ReactNode } from "react";
import { Text } from "ink";
import { cleanup, render } from "ink-testing-library";
import { afterEach, expect, it, vi } from "vitest";
import {
  AssistantRuntimeProvider,
  MessageByIndexProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import { ActionBarCopy } from "../actionBar/ActionBarCopy";
import { TextInput } from "../textInput/TextInput";
import { MessageRoot } from "./MessageRoot";

afterEach(cleanup);

const renderCopyAction = (copy: (text: string) => void, input?: ReactNode) => {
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
            {input}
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

it.each([
  ["Enter", "\r"],
  ["Space", " "],
])("routes %s only to Copy as its focused frame is painted", async (_, key) => {
  const copy = vi.fn();
  const onSubmit = vi.fn();
  const onChange = vi.fn();
  const { lastFrame, stdin, stdout } = renderCopyAction(
    copy,
    <TextInput
      value="draft"
      onChange={onChange}
      onSubmit={onSubmit}
      submitOnEnter
    />,
  );

  await vi.waitFor(() => expect(lastFrame()).toBe("draft Copy"));
  const write = stdout.write;
  stdout.write = (frame) => {
    write(frame);
    if (frame.includes("[Copy]")) {
      stdout.write = write;
      stdin.write(key);
    }
  };
  try {
    stdin.write("\t");
    await vi.waitFor(() => expect(copy).toHaveBeenCalledWith("hello"));
    await settle();
    expect(copy).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  } finally {
    stdout.write = write;
  }
});
