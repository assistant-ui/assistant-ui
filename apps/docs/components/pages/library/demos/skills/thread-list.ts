import type { SkillPrompt } from "./skill-demo";

export const threadList: readonly SkillPrompt[] = [
  {
    prompt: "Add a chat history sidebar",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest add thread-list",
      },
      {
        title: "app/chat.tsx",
        language: "tsx",
        code: `return (
  <AssistantRuntimeProvider runtime={runtime}>
    <div className="flex h-dvh">
      <aside className="w-72 border-e p-2">
        <ThreadList />
      </aside>
      <main className="min-w-0 flex-1">
        <Thread />
      </main>
    </div>
  </AssistantRuntimeProvider>
);`,
      },
    ],
    reply:
      "A thread list now sits beside the active thread. Without cloud or an adapter the runtime keeps one in-memory thread, so nothing persists.",
  },
  {
    prompt: "Archive and delete threads",
    reads: "references/management.md",
    steps: [
      {
        title: "components/thread-actions.tsx",
        language: "tsx",
        code: `const aui = useAui();
const item = aui.threads.item({ id: threadId });

return (
  <div>
    <button onClick={() => item.archive()}>Archive</button>
    <button onClick={() => item.unarchive()}>Restore</button>
    <button onClick={() => item.delete()}>Delete</button>
  </div>
);`,
      },
    ],
    reply:
      "A thread can now be archived, restored or deleted by its local id. The matching primitives disable themselves when the runtime cannot do that.",
  },
  {
    prompt: "Store threads in my backend",
    reads: "references/remote-adapter.md",
    steps: [
      {
        title: "app/runtime-provider.tsx",
        language: "tsx",
        code: `import { withKey } from "@assistant-ui/tap";

const config = AuiConfig({
  threads: RemoteThreadList({
    adapter,
    thread: (id) => withKey(id, MyThread({ threadId: id })),
    backgroundThreads: true,
  }),
});`,
      },
    ],
    reply:
      "Thread metadata now lives in your backend through the adapter. It does not store messages, so add a history adapter for those.",
  },
];
