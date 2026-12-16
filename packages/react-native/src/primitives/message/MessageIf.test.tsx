import { renderToStaticMarkup } from "react-dom/server";
import { Text } from "react-native";
import { expect, it } from "vitest";
import {
  AssistantRuntimeProvider,
  MessageByIndexProvider,
  useExternalStoreRuntime,
} from "@assistant-ui/core/react";
import type { ThreadMessageLike } from "@assistant-ui/core";
import { ThreadIf } from "../thread/ThreadIf";
import { MessageIf } from "./MessageIf";

it("filters native text through the thread and message primitives", () => {
  const Thread = () => {
    const runtime = useExternalStoreRuntime({
      messages: [
        { role: "user", content: "Hello" },
      ] satisfies ThreadMessageLike[],
      convertMessage: (message) => message,
      onNew: async () => {},
    });
    return (
      <AssistantRuntimeProvider runtime={runtime}>
        <ThreadIf empty>
          <Text>Empty</Text>
        </ThreadIf>
        <ThreadIf empty={false}>
          <MessageByIndexProvider index={0}>
            <MessageIf user>
              <Text>Question</Text>
            </MessageIf>
            <MessageIf assistant>
              <Text>Answer</Text>
            </MessageIf>
          </MessageByIndexProvider>
        </ThreadIf>
      </AssistantRuntimeProvider>
    );
  };
  const html = renderToStaticMarkup(<Thread />);
  expect(html).toContain("Question");
  expect(html).not.toMatch(/Empty|Answer/);
});
