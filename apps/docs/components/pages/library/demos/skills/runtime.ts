import type { SkillPrompt } from "./skill-demo";

export const runtime: readonly SkillPrompt[] = [
  {
    prompt: "Connect my own model API",
    reads: "references/local-runtime.md",
    steps: [
      {
        title: "app/MyRuntimeProvider.tsx",
        language: "tsx",
        code: `const MyModelAdapter: ChatModelAdapter = {
  async run({ messages, abortSignal }) {
    const result = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
      signal: abortSignal,
    });
    const data = await result.json();
    return { content: [{ type: "text", text: data.text }] };
  },
};`,
      },
      {
        title: "app/MyRuntimeProvider.tsx",
        language: "tsx",
        code: "const runtime = useLocalRuntime(MyModelAdapter);",
      },
    ],
    reply:
      "The runtime now owns the messages, so branching, editing and regeneration work with no extra code.",
  },
  {
    prompt: "Use my own message store",
    reads: "references/external-store.md",
    steps: [
      {
        title: "app/MyRuntimeProvider.tsx",
        language: "tsx",
        code: `const convertMessage = (
  message: MyMessage,
): ThreadMessageLike => ({
  role: message.role,
  content: [{ type: "text", text: message.content }],
});`,
      },
      {
        title: "app/MyRuntimeProvider.tsx",
        language: "tsx",
        code: `const runtime = useExternalStoreRuntime({
  isRunning,
  messages,
  convertMessage,
  onNew,
});`,
      },
    ],
    reply:
      "Your store now drives the thread. Each handler you add turns on one feature, such as onEdit for editing or onCancel for stopping.",
  },
  {
    prompt: "Stop a running reply",
    reads: "SKILL.md",
    steps: [
      {
        title: "app/StopButton.tsx",
        language: "tsx",
        code: `const isRunning = useAuiState((s) => s.thread.isRunning);

const aui = useAui();
aui.thread.cancelRun();`,
      },
    ],
    reply:
      "isRunning now tracks the active run, and cancelRun stops it. Keep each selector to a primitive; a new object literal re-renders on every update.",
  },
];
