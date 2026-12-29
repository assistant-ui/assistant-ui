import { Component, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Text } from "ink";
import { cleanup, render } from "ink-testing-library";
import {
  AssistantRuntimeProvider,
  MessagePrimitive,
  PartByIndexProvider,
  ThreadPrimitive,
  useLocalRuntime,
  type AssistantRuntime,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react-ink";
import { MarkdownTextPrimitive } from "./MarkdownTextPrimitive";

afterEach(cleanup);

const noOpAdapter: ChatModelAdapter = {
  async *run() {},
};

class ErrorBoundary extends Component<
  { children: ReactNode; onError: (error: Error) => void },
  { error: Error | null }
> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  override render() {
    if (this.state.error) {
      return <Text>CRASH:{this.state.error.message}</Text>;
    }
    return this.props.children;
  }
}

const textMessages: ThreadMessageLike[] = [
  {
    id: "m1",
    role: "assistant",
    content: [
      { type: "text", text: "Hello **world**" },
      { type: "reasoning", text: "Thinking *step*" },
    ],
    status: { type: "complete", reason: "stop" },
  },
];

const toolCallMessages: ThreadMessageLike[] = [
  {
    id: "m1",
    role: "assistant",
    content: [
      {
        type: "tool-call",
        toolCallId: "tc1",
        toolName: "search",
        args: {},
        argsText: "{}",
      },
    ],
    status: { type: "complete", reason: "stop" },
  },
];

function LocalApp({
  initialMessages,
  onRuntime,
  directPart = false,
  preprocess,
}: {
  initialMessages: ThreadMessageLike[];
  onRuntime?: (runtime: AssistantRuntime) => void;
  directPart?: boolean;
  preprocess?: (text: string) => string;
}) {
  const runtime = useLocalRuntime(noOpAdapter, { initialMessages });
  onRuntime?.(runtime);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <ThreadPrimitive.Messages>
        {() =>
          directPart ? (
            <>
              <PartByIndexProvider index={0}>
                <MarkdownTextPrimitive preprocess={preprocess} />
              </PartByIndexProvider>
              <Text>alive</Text>
            </>
          ) : (
            <MessagePrimitive.Parts
              components={{
                Text: () => <MarkdownTextPrimitive preprocess={preprocess} />,
                Reasoning: () => (
                  <MarkdownTextPrimitive preprocess={preprocess} />
                ),
                tools: {
                  Fallback: ({ toolName }) => <Text>tool:{toolName}</Text>,
                },
              }}
            />
          )
        }
      </ThreadPrimitive.Messages>
    </AssistantRuntimeProvider>
  );
}

describe("MarkdownTextPrimitive", () => {
  it("renders markdown for text and reasoning parts and applies preprocess", () => {
    const errors: Error[] = [];
    const { lastFrame } = render(
      <ErrorBoundary onError={(e) => errors.push(e)}>
        <LocalApp
          initialMessages={textMessages}
          preprocess={(s) => s.toUpperCase()}
        />
      </ErrorBoundary>,
    );

    const frame = lastFrame() ?? "";
    expect(errors).toEqual([]);
    expect(frame).toContain("HELLO");
    expect(frame).toContain("WORLD");
    expect(frame).toContain("THINKING");
    expect(frame).toContain("STEP");
  });

  it("renders empty output without crashing when the part is a tool-call", () => {
    const errors: Error[] = [];
    const { lastFrame } = render(
      <ErrorBoundary onError={(e) => errors.push(e)}>
        <LocalApp initialMessages={toolCallMessages} directPart />
      </ErrorBoundary>,
    );

    expect(errors).toEqual([]);
    expect(lastFrame()?.trim()).toBe("alive");
  });

  it("does not crash when runtime.thread.reset swaps part 0 from text to tool-call", async () => {
    let runtime!: AssistantRuntime;
    const errors: Error[] = [];
    const { lastFrame } = render(
      <ErrorBoundary onError={(e) => errors.push(e)}>
        <LocalApp
          initialMessages={textMessages}
          onRuntime={(r) => {
            runtime = r;
          }}
          directPart
        />
      </ErrorBoundary>,
    );

    expect(lastFrame()).toContain("Hello");
    runtime.thread.reset(toolCallMessages);

    await vi.waitFor(() => {
      expect(lastFrame()?.trim()).toBe("alive");
    });
    expect(errors).toEqual([]);
  });

  it("transitions cleanly inside MessagePrimitive.Parts when runtime.thread.reset swaps part types", async () => {
    let runtime!: AssistantRuntime;
    const errors: Error[] = [];
    const { lastFrame } = render(
      <ErrorBoundary onError={(e) => errors.push(e)}>
        <LocalApp
          initialMessages={textMessages}
          onRuntime={(r) => {
            runtime = r;
          }}
        />
      </ErrorBoundary>,
    );

    expect(lastFrame()).toContain("Hello");
    runtime.thread.reset(toolCallMessages);

    await vi.waitFor(() => {
      expect(lastFrame()).toContain("tool:search");
    });
    expect(errors).toEqual([]);
  });
});
