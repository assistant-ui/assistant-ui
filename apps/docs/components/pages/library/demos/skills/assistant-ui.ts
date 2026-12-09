import type { SkillPrompt } from "./skill-demo";

export const assistantUi: readonly SkillPrompt[] = [
  {
    prompt: "Add a chat page",
    reads: "SKILL.md",
    steps: [
      {
        title: "app/page.tsx",
        language: "tsx",
        code: `export default function Chat() {
  const runtime = useChatRuntime();
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread />
    </AssistantRuntimeProvider>
  );
}`,
      },
    ],
    reply:
      "The page renders Thread on useChatRuntime, which posts to /api/chat. Pass new AssistantChatTransport({ api }) to change the endpoint.",
  },
  {
    prompt: "Read thread state in a hook",
    reads: "SKILL.md",
    steps: [
      {
        title: "components/chat-status.tsx",
        language: "tsx",
        code: `const messages = useAuiState((s) => s.thread.messages);
const isRunning = useAuiState((s) => s.thread.isRunning);`,
      },
    ],
    reply:
      "messages and isRunning now follow the thread. Each selector returns one primitive or stable reference.",
  },
  {
    prompt: "Start a new thread in code",
    reads: "references/architecture.md",
    steps: [
      {
        title: "components/chat-actions.tsx",
        language: "tsx",
        code: `aui.thread.message({ index: 0 }).reload();
aui.thread.composer().send();
aui.threads.switchToNewThread();`,
      },
    ],
    reply:
      "Scopes from useAui() are properties and their methods keep parentheses. aui.thread is always truthy, so check aui.thread.source before reading it.",
  },
];
