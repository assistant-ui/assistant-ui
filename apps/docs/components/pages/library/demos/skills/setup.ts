import type { SkillPrompt } from "./skill-demo";

export const setup: readonly SkillPrompt[] = [
  {
    prompt: "Start a new chat app",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest create my-app",
      },
    ],
    reply:
      "my-app is scaffolded from the default template on the AI SDK and useChatRuntime. In a non-interactive shell, pass -t or -e explicitly.",
  },
  {
    prompt: "Connect my own chat API",
    reads: "references/custom-backend.md",
    steps: [
      {
        title: "app/assistant.tsx",
        language: "tsx",
        code: `function Chat() {
  const runtime = useLocalRuntime(modelAdapter);
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread />
    </AssistantRuntimeProvider>
  );
}`,
      },
    ],
    reply:
      "useLocalRuntime drives the thread through your ChatModelAdapter's run function. Each yielded result is a full snapshot of content, not a delta.",
  },
  {
    prompt: "Add assistant-ui to my app",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest init",
      },
    ],
    reply:
      "init added the default components and configured TypeScript paths. In CI or an agent shell, pass -y so it skips its confirmation prompt.",
  },
];
