// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { ThreadMessageLike } from "../../../runtime/utils/thread-message-like";
import { AssistantRuntimeProvider } from "../../AssistantRuntimeProvider";
import { useExternalStoreRuntime } from "../../runtimes/useExternalStoreRuntime";
import { ThreadPrimitiveMessages } from "../thread/ThreadMessages";
import { MessageIf, type MessageIfProps } from "./MessageIf";

const messages: ThreadMessageLike[] = [
  {
    id: "a",
    role: "assistant",
    content: "Done",
    status: { type: "complete", reason: "stop" },
  },
  { id: "u", role: "user", content: "Continue" },
  {
    id: "b",
    role: "assistant",
    content: "Working",
    status: { type: "running" },
  },
];

function Thread(props: Omit<MessageIfProps, "children">) {
  const runtime = useExternalStoreRuntime({
    messages,
    isRunning: true,
    convertMessage: (message) => message,
    onNew: async () => {},
  });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitiveMessages>
        {({ message }) => <MessageIf {...props}>{message.id}</MessageIf>}
      </ThreadPrimitiveMessages>
    </AssistantRuntimeProvider>
  );
}

afterEach(cleanup);

it.each([
  [{}, "aub"],
  [{ user: true }, "u"],
  [{ user: false }, "ab"],
  [{ assistant: true }, "ab"],
  [{ assistant: false }, "u"],
  [{ running: true }, "b"],
  [{ running: false }, "au"],
  [{ last: true }, "b"],
  [{ last: false }, "au"],
  [{ assistant: true, last: false }, "a"],
] as const)("MessageIf %j shows the matching messages", (filter, expected) => {
  expect(render(<Thread {...filter} />).container.textContent).toBe(expected);
});
