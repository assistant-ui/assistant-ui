import type { SkillPrompt } from "./skill-demo";

export const ink: readonly SkillPrompt[] = [
  {
    prompt: "Start a terminal chat app",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: `npx assistant-ui@latest create --ink my-app
cd my-app`,
      },
      {
        title: "src/app.tsx",
        language: "tsx",
        code: `const CHAT_API_URL = "http://localhost:3000/api/chat";

const runtime = useChatRuntime({
  transport: new AssistantChatTransport({
    api: CHAT_API_URL,
  }),
});`,
      },
    ],
    reply:
      "The terminal app now sends chats to your route. The URL must be absolute, and the route runs in a separate backend project.",
  },
  {
    prompt: "Keep threads after exit",
    reads: "references/adapters.md",
    steps: [
      {
        title: "src/runtime.ts",
        language: "ts",
        code: `const threadListAdapter = createFileStorageAdapter({
  dir: join(homedir(), ".my-terminal-app", "threads"),
});

export function useAppRuntime() {
  return useRemoteThreadListRuntime({
    runtimeHook: () => useLocalRuntime(chatAdapter),
    adapter: threadListAdapter,
  });
}`,
      },
    ],
    reply:
      "Threads and messages are now saved as JSON files and survive a restart. The adapter is for one process and is not lock safe across two.",
  },
  {
    prompt: "Ring the bell when done",
    reads: "references/hooks.md",
    steps: [
      {
        title: "src/notifications.tsx",
        language: "tsx",
        code: `import { useNotification } from "@assistant-ui/react-ink";

export function Notifications() {
  useNotification({
    onTaskComplete: { osc: "osc99" },
    onTaskIncomplete: false,
  });
  return null;
}`,
      },
    ],
    reply:
      "The terminal bell now rings when a task completes. OSC notification support depends on the user's terminal emulator.",
  },
];
