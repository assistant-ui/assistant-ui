import type { RegistryItem } from "../schema";

export const blocks: RegistryItem[] = [
  {
    name: "chat",
    type: "registry:block",
    title: "Chat",
    description:
      "A general chat with a sidebar of chats, replies that think in steps and stream in, versions to page through, and a message box with files, models and dictation.",
    dependencies: [
      "@assistant-ui/react",
      "@assistant-ui/ai-sdk",
      "@base-ui/react",
      "@ai-sdk/openai",
      "ai",
      "lucide-react",
      "zod",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/elements-thread-list.json",
      "https://r.assistant-ui.com/elements-empty-state.json",
      "https://r.assistant-ui.com/elements-edit-message.json",
      "https://r.assistant-ui.com/elements-thinking-indicator.json",
      "https://r.assistant-ui.com/elements-reasoning-panel.json",
      "https://r.assistant-ui.com/elements-streaming-text.json",
      "https://r.assistant-ui.com/elements-message-actions.json",
      "https://r.assistant-ui.com/elements-message-branches.json",
      "https://r.assistant-ui.com/elements-error-state.json",
      "https://r.assistant-ui.com/elements-stopped-run.json",
      "https://r.assistant-ui.com/elements-composer.json",
      "use-mobile",
    ],
    files: [
      {
        path: "blocks/chat/app/chat/page.tsx",
        type: "registry:page",
        target: "app/chat/page.tsx",
      },
      {
        path: "blocks/chat/app/chat/data.json",
        type: "registry:file",
        target: "app/chat/data.json",
      },
      {
        path: "blocks/chat/app/api/chat/route.ts",
        type: "registry:page",
        target: "app/api/chat/route.ts",
      },
      {
        path: "blocks/chat/components/chat.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/chat/components/chat-sidebar.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/chat/components/chat-thread.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/chat/components/chat-message.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/chat/components/chat-composer.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/chat/components/menu.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/chat/components/nav-user.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/chat/components/chat-ui.ts",
        type: "registry:component",
      },
      {
        path: "blocks/chat/lib/chat-times.ts",
        type: "registry:lib",
      },
      {
        path: "blocks/chat/lib/model-choice.ts",
        type: "registry:lib",
      },
      {
        path: "blocks/chat/lib/scripted-model.ts",
        type: "registry:lib",
      },
    ],
  },
  {
    name: "memory",
    type: "registry:block",
    title: "Memory",
    description:
      "A chat that remembers you across chats, showing what each reply saved and letting you forget any of it.",
    dependencies: [
      "@assistant-ui/react",
      "@assistant-ui/ai-sdk",
      "@assistant-ui/react-lexical",
      "@lexical/history",
      "@lexical/plain-text",
      "@lexical/react",
      "@lexical/utils",
      "lexical",
      "@ai-sdk/openai",
      "ai",
      "lucide-react",
      "zod",
    ],
    registryDependencies: [
      "https://r.assistant-ui.com/elements-memory-chips.json",
      "https://r.assistant-ui.com/elements-empty-state.json",
      "https://r.assistant-ui.com/elements-message-actions.json",
      "https://r.assistant-ui.com/elements-streaming-text.json",
      "https://r.assistant-ui.com/elements-composer.json",
      "use-mobile",
    ],
    files: [
      {
        path: "blocks/memory/app/memory/page.tsx",
        type: "registry:page",
        target: "app/memory/page.tsx",
      },
      {
        path: "blocks/memory/app/memory/data.json",
        type: "registry:file",
        target: "app/memory/data.json",
      },
      {
        path: "blocks/memory/app/api/chat/route.ts",
        type: "registry:page",
        target: "app/api/chat/route.ts",
      },
      {
        path: "blocks/memory/components/memory-chat.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/memory/components/memory-thread.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/memory/components/memory-composer.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/memory/components/memory-panel.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/memory/components/memory-tools.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/memory/components/reply-menu.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/memory/components/memory-ui.ts",
        type: "registry:component",
      },
      {
        path: "blocks/memory/components/memory-mention.tsx",
        type: "registry:component",
      },
      {
        path: "blocks/memory/lib/memory-store.ts",
        type: "registry:lib",
      },
      {
        path: "blocks/memory/lib/scripted-model.ts",
        type: "registry:lib",
      },
    ],
  },
];
