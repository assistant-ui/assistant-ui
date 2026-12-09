import type { SkillPrompt } from "./skill-demo";

export const tools: readonly SkillPrompt[] = [
  {
    prompt: "Expose my tools to the model",
    reads: "SKILL.md",
    steps: [
      {
        title: "next.config.ts",
        language: "ts",
        code: `import { withAui } from "@assistant-ui/next";

export default withAui({
  /* your Next config */
});`,
      },
      {
        title: "app/api/chat/route.ts",
        language: "ts",
        code: `const aiToolkit = new AISDKToolkit({ toolkit });

export async function POST(req: Request) {
  const { messages, system, tools } = await req.json();

  const result = streamText({
    model: openai("gpt-5.6-luna"),
    system,
    messages: await convertToModelMessages(messages),
    tools: await aiToolkit.tools({ frontend: tools }),
  });`,
      },
    ],
    reply:
      "The build plugin compiles your toolkit and the route registers its tools with the model. Without the plugin, humanTool() and stubTool() throw.",
  },
  {
    prompt: "Ask the user to pick a date",
    reads: "references/human-in-loop.md",
    steps: [
      {
        title: "app/toolkit.tsx",
        language: "tsx",
        code: `export default defineToolkit({
  select_date: {
    description: "Ask the user to select a date.",
    parameters: z.object({ prompt: z.string() }),
    execute: humanTool(),
    render: ({ args, result, addResult }) => {`,
      },
    ],
    reply:
      "select_date now pauses the run until the user picks a date. The renderer must call addResult exactly once to resume it.",
  },
  {
    prompt: "Connect an MCP server",
    reads: "references/mcp-server.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npm install @ai-sdk/mcp",
      },
      {
        title: "app/toolkit.tsx",
        language: "tsx",
        code: `export default defineToolkit({
  ...defineMcpToolkit({
    github: {
      type: "http",
      url: "https://mcp.example.com/mcp",
      connectionTimeout: 10_000,
    },
  }),
  // your own tools
});`,
      },
    ],
    reply:
      "The github server's tools now reach the model through AISDKToolkit. connectionTimeout bounds the connection so a bad URL cannot stall the route.",
  },
];
