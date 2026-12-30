import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Text } from "react-native";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  defineToolkit,
  MessageByIndexProvider,
  MessagePrimitive,
  Tools,
  useAuiState,
  useExternalStoreRuntime,
  type ExternalStoreAdapter,
  type ThreadMessage,
  type ThreadMessageLike,
} from "@assistant-ui/react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fanOut,
  nestedAssistant,
  nestedUser,
  settled,
  task,
  waitingTranscript,
} from "../../../../__tests__/task-messages";

vi.mock("uniwind", async (importOriginal) => ({
  ...(await importOriginal<typeof import("uniwind")>()),
  withUniwind: (Component: unknown) => Component,
}));

vi.mock("./markdown-text", () => ({
  MarkdownText: ({ text }: { text: string }) => <Text>{text}</Text>,
}));

import { isTaskPart, TaskGroup } from "./task-card.aui";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

type ToolHandlers = Pick<
  ExternalStoreAdapter<ThreadMessageLike>,
  "onResumeToolCall" | "onRespondToToolApproval"
>;

const GroupHarness = ({
  messages,
  handlers,
  config,
}: {
  messages: ThreadMessageLike[];
  handlers: ToolHandlers;
  config?: ReturnType<typeof AuiConfig>;
}) => {
  const runtime = useExternalStoreRuntime({
    messages,
    convertMessage: (message) => message,
    isRunning: false,
    onNew: async () => {},
    onAddToolResult: () => {},
    ...handlers,
  });

  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <MessageByIndexProvider index={1}>
        <MessagePrimitive.GroupedParts
          indicator="never"
          groupBy={(part) =>
            part.type === "tool-call" && part.messages !== undefined
              ? ["group-chainOfThought", "group-task"]
              : []
          }
        >
          {({ part, children }) => {
            if (part.type === "group-task") return <TaskGroup group={part} />;
            if (part.type.startsWith("group-")) return children;
            return null;
          }}
        </MessagePrimitive.GroupedParts>
      </MessageByIndexProvider>
    </AssistantRuntimeProvider>
  );
};

const click = (element: Element) => {
  element.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true }),
  );
};

describe("TaskGroup", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  const render = async (
    messages: ThreadMessageLike[],
    handlers: ToolHandlers = {},
    config?: ReturnType<typeof AuiConfig>,
  ) => {
    await act(async () => {
      root.render(
        <GroupHarness
          messages={messages}
          handlers={handlers}
          config={config}
        />,
      );
    });
  };

  const cardHeaders = () =>
    [
      ...container.querySelectorAll<HTMLElement>('[role="button"][aria-label]'),
    ].filter((element) =>
      /, (working|waiting|done|failed|cancelled)$/.test(
        element.getAttribute("aria-label") ?? "",
      ),
    );

  const button = (label: string) =>
    [...container.querySelectorAll<HTMLElement>('[role="button"]')].find(
      (element) => element.textContent === label,
    ) as HTMLElement;

  it("summarizes and pages delegated task cards", async () => {
    await render(fanOut());

    expect(container.textContent).toContain("5 tasks · 1 running · 1 failed");
    expect(cardHeaders()).toHaveLength(4);
    expect(container.textContent).not.toContain("Ping the owner");

    await act(async () => {
      click(button("Show 1 more"));
    });

    expect(cardHeaders()).toHaveLength(5);
    expect(container.textContent).toContain("Ping the owner");
    expect(button("Show 1 more")).toBeUndefined();
  });

  it("mounts a nested transcript and nested task only while a card is open", async () => {
    await render(fanOut());

    const header = container.querySelector(
      '[aria-label="Summarize findings, done"]',
    ) as HTMLElement;
    expect(container.textContent).not.toContain("Found it");

    await act(async () => {
      click(header);
    });

    expect(container.textContent).toContain("instruction");
    expect(container.textContent).toContain("agent");
    expect(container.textContent).toContain("Found it");
    const transcript = container.textContent ?? "";
    expect(transcript.indexOf("instruction")).toBeLessThan(
      transcript.indexOf("Go"),
    );
    expect(transcript.indexOf("Go")).toBeLessThan(transcript.indexOf("agent"));
    expect(transcript.indexOf("agent")).toBeLessThan(
      transcript.indexOf("Found it"),
    );
    const nestedHeader = container.querySelector(
      '[aria-label="Check the docs, done"]',
    ) as HTMLElement;
    expect(nestedHeader).not.toBeNull();

    await act(async () => {
      click(nestedHeader);
    });
    const expanded = container.textContent ?? "";
    expect(expanded).toContain("Found it");
    expect(expanded).toContain("Docs agree");
    expect(expanded.indexOf("Found it")).toBeLessThan(
      expanded.indexOf("Docs agree"),
    );

    await act(async () => {
      click(header);
    });
    expect(container.textContent).not.toContain("Found it");
    expect(
      container.querySelector('[aria-label="Check the docs, done"]'),
    ).toBeNull();
  });

  it("renders string results once and object results as indented JSON", async () => {
    await render([
      { role: "user", content: "Look into it" },
      {
        role: "assistant",
        content: [
          task("string", "String result", {
            messages: settled("string", "Done"),
            result: "A single result",
          }),
          task("object", "Object result", {
            messages: settled("object", "Done"),
            result: { answer: 42 },
          }),
        ],
      },
    ]);

    expect(container.textContent?.match(/A single result/g)).toHaveLength(1);
    expect(container.textContent).toContain('{\n  "answer": 42\n}');
  });

  it("renders failed task errors", async () => {
    await render([
      { role: "user", content: "Look into it" },
      {
        role: "assistant",
        status: { type: "incomplete", reason: "error", error: "boom" },
        content: [
          task("broken", "Run the suite", {
            messages: settled("broken", "Crashed"),
          }),
        ],
      },
    ]);

    expect(container.textContent).toContain("Error:");
    expect(container.textContent).toContain("boom");
  });

  it("renders cancelled task reasons", async () => {
    await render([
      { role: "user", content: "Try again" },
      {
        role: "assistant",
        status: {
          type: "incomplete",
          reason: "cancelled",
          error: "Stopped by the operator",
        },
        content: [
          task("stopped", "Ping the owner", {
            messages: settled("stopped", "Stopped"),
          }),
        ],
      },
    ]);

    expect(container.textContent).toContain("Cancelled reason:");
    expect(container.textContent).toContain("Stopped by the operator");
  });

  it("renders one delegation without a summary", async () => {
    await render([
      { role: "user", content: "Look into it" },
      {
        role: "assistant",
        content: [
          task("solo", "Explore the runtime", {
            messages: settled("solo", "Done"),
            result: "ok",
          }),
        ],
      },
    ]);

    expect(cardHeaders()).toHaveLength(1);
    expect(container.textContent).not.toMatch(/1 tasks?/);
  });

  it("answers a waiting task through the runtime", async () => {
    const onResumeToolCall = vi.fn();
    const onRespondToToolApproval = vi.fn();
    await render(
      [
        { role: "user", content: "Look into it" },
        {
          role: "assistant",
          status: { type: "requires-action", reason: "interrupt" },
          content: [
            task("paused", "Ship the release", {
              messages: settled("paused", "Ready to ship"),
              interrupt: { type: "human", payload: {} },
            }),
            task("gated", "Tag the release", {
              messages: settled("gated", "Ready to tag"),
              approval: { id: "tag-approval" },
            }),
          ],
        },
      ],
      { onResumeToolCall, onRespondToToolApproval },
    );

    const allows = [
      ...container.querySelectorAll<HTMLElement>(
        '[role="button"][aria-label="Allow"]',
      ),
    ];
    expect(allows).toHaveLength(2);
    expect(container.textContent).toContain(
      JSON.stringify({
        description: "Tag the release",
        subagent_type: "researcher",
      }),
    );
    await act(async () => {
      click(allows[0]!);
    });
    expect(onResumeToolCall).toHaveBeenCalledOnce();
    expect(onRespondToToolApproval).not.toHaveBeenCalled();

    await act(async () => {
      click(allows[1]!);
    });

    expect(onResumeToolCall).toHaveBeenCalledExactlyOnceWith({
      toolCallId: "paused",
      payload: { approved: true },
    });
    expect(onRespondToToolApproval).toHaveBeenCalledExactlyOnceWith({
      approvalId: "tag-approval",
      approved: true,
    });
  });

  it("answers a waiting task's questionnaire through the runtime", async () => {
    const onRespondToToolApproval = vi.fn();
    await render(
      [
        { role: "user", content: "Look into it" },
        {
          role: "assistant",
          status: { type: "requires-action", reason: "interrupt" },
          content: [
            task("asking", "Plan the release", {
              messages: settled("asking", "Need a scope"),
              approval: {
                id: "scope-approval",
                display: "questions",
                questions: [
                  {
                    id: "scope",
                    prompt: "Which parts should ship?",
                    multiple: true,
                    options: [
                      { id: "src", label: "src" },
                      { id: "docs", label: "docs" },
                    ],
                  },
                ],
              },
            }),
          ],
        },
      ],
      { onRespondToToolApproval },
    );

    const byLabel = (label: string) =>
      container.querySelector<HTMLElement>(
        `[role="button"][aria-label="${label}"]`,
      )!;
    expect(byLabel("Allow")).toBeNull();
    await act(async () => {
      click(byLabel("src"));
    });
    await act(async () => {
      click(byLabel("docs"));
    });
    await act(async () => {
      click(byLabel("Send"));
    });

    expect(onRespondToToolApproval).toHaveBeenCalledExactlyOnceWith({
      approvalId: "scope-approval",
      approved: true,
      answers: { scope: { optionIds: ["src", "docs"] } },
    });
  });

  it("renders a call waiting inside a transcript with its prompt and without controls", async () => {
    await render(waitingTranscript());

    await act(async () => {
      click(cardHeaders()[0]!);
    });

    const nested = container.querySelector<HTMLElement>(
      '[aria-label="Tag the release, waiting"]',
    );
    expect(nested).not.toBeNull();
    expect(nested?.nextElementSibling?.textContent).toBe("Tag v1.2.0?");
    expect(container.textContent).toContain("Deploy to production?");
    expect(container.textContent).toContain("Waiting on lookup");
    expect(container.textContent).toContain("Waiting on confirm");
    expect(
      container.querySelectorAll(
        '[role="button"][aria-label="Allow"], [role="button"][aria-label="Deny"]',
      ),
    ).toHaveLength(0);
  });

  it("tells a tool UI inside the transcript that the thread cannot answer", async () => {
    const CanAnswer = () => (
      <Text>{`can answer: ${useAuiState((s) => s.thread.capabilities.answerToolCall)}`}</Text>
    );
    const config = AuiConfig({
      tools: Tools({
        toolkit: defineToolkit({
          lookup: { type: "backend", render: CanAnswer },
        }),
      }),
    });

    await render(
      [
        { role: "user", content: "Look into it" },
        {
          role: "assistant",
          content: [
            task("outer", "Coordinate the release", {
              messages: [
                nestedUser("outer-user", "Go"),
                nestedAssistant(
                  "outer-assistant",
                  [
                    {
                      type: "tool-call",
                      toolCallId: "inner-lookup",
                      toolName: "lookup",
                      args: {},
                      argsText: "{}",
                      result: "found",
                    },
                  ],
                  { type: "complete", reason: "stop" },
                ),
              ],
              result: "handed back",
            }),
          ],
        },
      ],
      {},
      config,
    );

    await act(async () => {
      click(cardHeaders()[0]!);
    });

    expect(container.textContent).toContain("can answer: false");
  });

  it("keeps an open transcript rendering while it grows", async () => {
    const withTurns = (turns: readonly ThreadMessage[]) => [
      { role: "user" as const, content: "Look into it" },
      {
        role: "assistant" as const,
        content: [task("live", "Explore the runtime", { messages: turns })],
      },
    ];
    const first = nestedUser("live-user", "Go");
    await render(withTurns([first]));
    await act(async () => {
      click(cardHeaders()[0]!);
    });
    expect(container.textContent).toContain("Go");

    await render(
      withTurns([
        first,
        nestedAssistant("live-assistant", [{ type: "text", text: "Reading" }], {
          type: "running",
        }),
      ]),
    );

    expect(container.textContent).toContain("Reading");
  });
});

describe("isTaskPart", () => {
  it("recognizes only tool calls that carry nested messages", () => {
    expect(isTaskPart({ type: "tool-call", messages: [] })).toBe(true);
    expect(isTaskPart({ type: "tool-call" })).toBe(false);
    expect(isTaskPart({ type: "text", messages: [] })).toBe(false);
  });
});
