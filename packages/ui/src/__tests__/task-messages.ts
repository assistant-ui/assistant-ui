import type {
  ThreadMessage,
  ThreadMessageLike,
  ThreadAssistantMessage,
  ToolCallMessagePart,
} from "@assistant-ui/core";

export const nestedUser = (id: string, text: string): ThreadMessage => ({
  id,
  role: "user",
  content: [{ type: "text", text }],
  createdAt: new Date(0),
  attachments: [],
  metadata: { custom: {} },
});

export const nestedAssistant = (
  id: string,
  content: Exclude<ThreadMessageLike["content"], string>,
  status: ThreadAssistantMessage["status"],
): ThreadMessage => ({
  id,
  role: "assistant",
  content: content as ThreadAssistantMessage["content"],
  createdAt: new Date(0),
  status,
  metadata: {
    unstable_state: null,
    unstable_annotations: [],
    unstable_data: [],
    steps: [],
    custom: {},
  },
});

export const task = (
  id: string,
  description: string,
  options: Pick<ToolCallMessagePart, "interrupt" | "approval" | "isError"> & {
    messages: readonly ThreadMessage[];
    result?: unknown;
  },
) => ({
  type: "tool-call" as const,
  toolCallId: id,
  toolName: "task",
  args: { description, subagent_type: "researcher" },
  ...options,
});

export const settled = (id: string, text: string) => [
  nestedUser(`${id}-user`, "Go"),
  nestedAssistant(`${id}-assistant`, [{ type: "text", text }], {
    type: "complete",
    reason: "stop",
  }),
];

export const fanOut = (): ThreadMessageLike[] => [
  { role: "user", content: "Look into it" },
  {
    role: "assistant",
    content: [
      task("t1", "Explore the runtime", {
        messages: [
          nestedUser("t1-user", "Go"),
          nestedAssistant("t1-assistant", [{ type: "text", text: "Reading" }], {
            type: "running",
          }),
        ],
      }),
      task("t2", "Summarize findings", {
        messages: [
          nestedUser("t2-user", "Go"),
          nestedAssistant(
            "t2-assistant",
            [
              { type: "text", text: "Found it" },
              task("t2-nested", "Check the docs", {
                messages: settled("t2-nested", "Docs agree"),
                result: "agreed",
              }),
            ],
            { type: "complete", reason: "stop" },
          ),
        ],
        result: "Found the runtime in packages/core",
      }),
      task("t3", "Run the suite", {
        messages: settled("t3", "Failed"),
        result: "boom",
        isError: true,
      }),
      task("t4", "Update the docs", {
        messages: settled("t4", "Updated"),
        result: "ok",
      }),
      task("t5", "Ping the owner", {
        messages: settled("t5", "Pinged"),
        result: "ok",
      }),
    ],
  },
];

export const waitingTranscript = (
  gated: { argsText?: string } = {},
): ThreadMessageLike[] => [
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
                ...task("gated", "Tag the release", {
                  messages: [],
                  approval: {
                    id: "nested-approval",
                    prompt: "Tag v1.2.0?",
                  },
                }),
                ...gated,
              },
              {
                type: "tool-call",
                toolCallId: "deploy",
                toolName: "deploy",
                args: {},
                argsText: "{}",
                approval: {
                  id: "deploy-approval",
                  prompt: "Deploy to production?",
                },
              },
              {
                type: "tool-call",
                toolCallId: "lookup",
                toolName: "lookup",
                args: {},
                argsText: "{}",
              },
              {
                type: "tool-call",
                toolCallId: "confirm",
                toolName: "confirm",
                args: {},
                argsText: "{}",
                interrupt: { type: "human", payload: {} },
              },
            ],
            { type: "requires-action", reason: "tool-calls" },
          ),
        ],
        result: "handed back",
      }),
    ],
  },
];
