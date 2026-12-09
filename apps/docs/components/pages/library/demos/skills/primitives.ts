import type { SkillPrompt } from "./skill-demo";

export const primitives: readonly SkillPrompt[] = [
  {
    prompt: "Show a stop button mid-run",
    reads: "SKILL.md",
    steps: [
      {
        title: "components/thread.tsx",
        language: "tsx",
        code: `<AuiIf condition={(s) => s.thread.isEmpty}>
  <WelcomeScreen />
</AuiIf>

<AuiIf condition={(s) => s.thread.isRunning}>
  <ComposerPrimitive.Cancel>Stop</ComposerPrimitive.Cancel>
</AuiIf>`,
      },
    ],
    reply:
      "The welcome screen shows only on an empty thread and Stop only while a run is going. AuiIf replaces the deprecated .If parts.",
  },
  {
    prompt: "Add copy and retry buttons",
    reads: "references/action-bar.md",
    steps: [
      {
        title: "components/assistant-message.tsx",
        language: "tsx",
        code: `<ActionBarPrimitive.Root
  hideWhenRunning
  autohide="not-last"
  autohideFloat="single-branch"
>
  <ActionBarPrimitive.Copy>Copy</ActionBarPrimitive.Copy>
  <ActionBarPrimitive.Reload>
    Regenerate
  </ActionBarPrimitive.Reload>
</ActionBarPrimitive.Root>`,
      },
    ],
    reply:
      "Copy and Regenerate now sit under assistant messages, hidden while running. The bar must render inside MessagePrimitive.Root.",
  },
  {
    prompt: "Add starter prompts",
    reads: "references/suggestions.md",
    steps: [
      {
        title: "app/runtime-provider.tsx",
        language: "tsx",
        code: `const runtime = useChatRuntime();
const config = AuiConfig({
  suggestions: Suggestions([
    "Summarize this document",
  ]),
});

return (
  <AssistantRuntimeProvider runtime={runtime} config={config}>
    {children}
  </AssistantRuntimeProvider>
);`,
      },
    ],
    reply:
      "An empty thread now offers the starter prompt. Static suggestions take precedence over runtime ones in the suggestions scope.",
  },
];
