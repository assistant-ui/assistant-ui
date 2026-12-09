import type { SkillPrompt } from "./skill-demo";

export const update: readonly SkillPrompt[] = [
  {
    prompt: "Update assistant-ui",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: `# Update every installed @assistant-ui/* package.
npx assistant-ui@latest update`,
      },
      {
        title: "Terminal",
        language: "sh",
        code: "npx assistant-ui@latest upgrade -d -p",
      },
    ],
    reply:
      "Every @assistant-ui/* package is on latest and the codemods are previewed. ai and @ai-sdk/react are not covered; update them separately.",
  },
  {
    prompt: "Move to AI SDK v7",
    reads: "references/ai-sdk.md",
    steps: [
      {
        title: "app/api/chat/route.ts",
        language: "ts",
        code: `return createUIMessageStreamResponse({
  stream: toUIMessageStream({ stream: result.stream }),
});`,
      },
    ],
    reply:
      "The route builds its response with createUIMessageStreamResponse instead of toUIMessageStreamResponse. Import useChatRuntime from @assistant-ui/ai-sdk.",
  },
  {
    prompt: "Move tools to a toolkit",
    reads: "references/assistant-ui.md",
    steps: [
      {
        title: "app/toolkit.ts",
        language: "ts",
        code: `"use generative";

import { defineToolkit } from "@assistant-ui/react";

export default defineToolkit({
  weather: {
    execute: async () => {
      "use client";
      return { forecast: "sunny" };
    },
  },
});`,
      },
    ],
    reply:
      "The tool now lives in a defineToolkit entry instead of makeAssistantTool. Register it once with AuiConfig({ tools: Tools({ toolkit }) }).",
  },
];
