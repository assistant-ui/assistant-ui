import { act, Component, type ReactNode } from "react";
import { Text } from "ink";
import { cleanup, render } from "ink-testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { resource, useResource } from "@assistant-ui/tap";
import {
  AuiConfig,
  AuiProvider,
  ExternalThread,
  MessagePrimitive,
  ReadonlyThreadProvider,
  ThreadPrimitive,
  type ExternalThreadProps,
  type ThreadMessage,
} from "../../index";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const StandaloneThread = resource(function useStandaloneThread(
  props: ExternalThreadProps,
) {
  return useResource(ExternalThread(props));
});

class ErrorBoundary extends Component<
  { children: ReactNode; onError: (error: Error) => void },
  { error: Error | undefined }
> {
  override state = { error: undefined as Error | undefined };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  override render() {
    return this.state.error ? (
      <Text>CRASH:{this.state.error.message}</Text>
    ) : (
      this.props.children
    );
  }
}

const sampleMessages: readonly ThreadMessage[] = [
  {
    id: "m1",
    role: "user",
    createdAt: new Date(0),
    content: [{ type: "text", text: "Hello standalone" }],
    attachments: [],
    metadata: { custom: {} },
  },
  {
    id: "m2",
    role: "assistant",
    createdAt: new Date(0),
    content: [{ type: "text", text: "Reply from thread" }],
    status: { type: "complete", reason: "stop" },
    metadata: {
      unstable_state: null,
      unstable_annotations: [],
      unstable_data: [],
      steps: [],
      custom: {},
    },
  },
];

afterEach(async () => {
  await act(async () => cleanup());
});

describe("ThreadPrimitive.Messages without a threads scope", () => {
  it("renders messages inside ReadonlyThreadProvider", async () => {
    const errors: Error[] = [];
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        <ErrorBoundary onError={(error) => errors.push(error)}>
          <ReadonlyThreadProvider messages={sampleMessages}>
            <ThreadPrimitive.Messages>
              {() => <MessagePrimitive.Parts />}
            </ThreadPrimitive.Messages>
          </ReadonlyThreadProvider>
        </ErrorBoundary>,
      );
    });

    expect(errors).toEqual([]);
    expect(view.lastFrame()).toContain("Hello standalone");
    expect(view.lastFrame()).toContain("Reply from thread");
  });

  it("renders messages inside a standalone ExternalThread provider", async () => {
    const errors: Error[] = [];
    let view!: ReturnType<typeof render>;
    await act(async () => {
      view = render(
        <ErrorBoundary onError={(error) => errors.push(error)}>
          <AuiProvider
            config={AuiConfig({
              thread: StandaloneThread({ messages: sampleMessages }),
            })}
          >
            <ThreadPrimitive.Messages windowSize={5}>
              {() => <MessagePrimitive.Parts />}
            </ThreadPrimitive.Messages>
          </AuiProvider>
        </ErrorBoundary>,
      );
    });

    expect(errors).toEqual([]);
    expect(view.lastFrame()).toContain("Hello standalone");
    expect(view.lastFrame()).toContain("Reply from thread");
  });
});
