import type { SkillPrompt } from "./skill-demo";

export const cloud: readonly SkillPrompt[] = [
  {
    prompt: "Save my chat threads",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npm install @assistant-ui/react @assistant-ui/ai-sdk",
      },
      {
        title: "app/page.tsx",
        language: "tsx",
        code: `const cloud = useMemo(
  () =>
    new AssistantCloud({
      baseUrl: process.env.NEXT_PUBLIC_ASSISTANT_BASE_URL!,
      anonymous: true,
    }),
  [],
);

const runtime = useChatRuntime({ cloud });`,
      },
    ],
    reply:
      "Threads and messages now persist through Assistant Cloud. anonymous: true is for demos; switch to an auth token before production.",
  },
  {
    prompt: "Sign users in with Clerk",
    reads: "references/authorization.md",
    steps: [
      {
        title: "components/chat.tsx",
        language: "tsx",
        code: `const { getToken } = useAuth();
const cloud = useMemo(
  () =>
    new AssistantCloud({
      baseUrl: process.env.NEXT_PUBLIC_ASSISTANT_BASE_URL!,
      authToken: () => getToken({ template: "assistant-ui" }),
    }),
  [getToken],
);`,
      },
    ],
    reply:
      'Cloud requests now carry a Clerk JWT from the assistant-ui template. Its aud claim must be "assistant-ui", with a matching Auth Rule in the dashboard.',
  },
  {
    prompt: "Mint tokens on my backend",
    reads: "references/authorization.md",
    steps: [
      {
        title: "app/api/assistant-ui-token/route.ts",
        language: "ts",
        code: `const workspaceId = orgId ? \`\${orgId}_\${userId}\` : userId;
const assistantCloud = new AssistantCloud({
  apiKey: process.env.ASSISTANT_API_KEY!,
  userId,
  workspaceId,
});

const { token } = await assistantCloud.auth.tokens.create();
return new Response(token);`,
      },
    ],
    reply:
      "The route mints a cloud token for each signed-in user, scoped to their workspace. Keep ASSISTANT_API_KEY on the server; never expose it to the client.",
  },
];
