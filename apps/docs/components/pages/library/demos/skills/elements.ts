import type { SkillPrompt } from "./skill-demo";

export const elements: readonly SkillPrompt[] = [
  {
    prompt: "Add a chat and thread list",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest add thread thread-list",
      },
      {
        title: "app/page.tsx",
        language: "tsx",
        code: `const runtime = useChatRuntime();
return (
  <AssistantRuntimeProvider runtime={runtime}>
    <div className="flex h-dvh">
      <ThreadList />
      <Thread />
    </div>
  </AssistantRuntimeProvider>
);`,
      },
    ],
    reply:
      "Thread and ThreadList are copied into components/assistant-ui/elements/ for you to edit. Both read the nearest AssistantRuntimeProvider.",
  },
  {
    prompt: "Add a floating chat button",
    reads: "references/aui-elements.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest add assistant-modal",
      },
      {
        title: "app/layout.tsx",
        language: "tsx",
        code: `const runtime = useChatRuntime();
return (
  <AssistantRuntimeProvider runtime={runtime}>
    {children}
    <AssistantModal />
  </AssistantRuntimeProvider>
);`,
      },
    ],
    reply:
      "AssistantModal opens the thread in a popover from a floating button and expands once the first message sends. It needs only a runtime provider.",
  },
  {
    prompt: "Show a tool call card",
    reads: "references/standalone-elements.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest add elements-tool-call",
      },
      {
        title: "components/search-result.tsx",
        language: "tsx",
        code: `<ToolCall
  label="Ran search"
  activeLabel="Searching..."
  query="assistant-ui elements"
  request='{"query":"assistant-ui elements"}'
  result="12 matches"
  running={false}
  open={open}
  onOpenChange={setOpen}
/>;`,
      },
    ],
    reply:
      "ToolCall shows the request and result behind a disclosure. It takes plain props and reads no runtime state, so it works in a tool render too.",
  },
];
