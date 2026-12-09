import type { SkillPrompt } from "./skill-demo";

export const observability: readonly SkillPrompt[] = [
  {
    prompt: "Trace my chat in Langfuse",
    reads: "references/langfuse.md",
    steps: [
      {
        title: "instrumentation.ts",
        language: "ts",
        code: `export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const sdk = new NodeSDK({
    spanProcessors: [langfuseSpanProcessor],
  });
  sdk.start();
}`,
      },
      {
        title: "app/api/chat/route.ts",
        language: "ts",
        code: `const result = await propagateAttributes(
  { traceName: "chat-completion", userId, sessionId },
  async () =>
    streamText({
      model: openai("gpt-5.6-luna"),
      messages: await convertToModelMessages(messages),
      experimental_telemetry: { isEnabled: true },
    }),
);`,
      },
    ],
    reply:
      "Each chat call now sends OpenTelemetry spans to Langfuse. On serverless, await langfuseSpanProcessor.forceFlush() before the function exits.",
  },
  {
    prompt: "Log requests with Helicone",
    reads: "references/helicone.md",
    steps: [
      {
        title: "app/api/chat/route.ts",
        language: "ts",
        code: `const openai = createOpenAI({
  baseURL: "https://oai.helicone.ai/v1",
  headers: {
    "Helicone-Auth": \`Bearer \${process.env.HELICONE_API_KEY}\`,
  },
});`,
      },
    ],
    reply:
      "Model requests now go through oai.helicone.ai with a Helicone-Auth header. Keep both keys on the server, never in a client component.",
  },
  {
    prompt: "Show a trace tree in my app",
    reads: "references/react-o11y.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npm install @assistant-ui/react-o11y",
      },
      {
        title: "components/trace-view.tsx",
        language: "tsx",
        code: `const config = AuiConfig({ span: SpanResource({ spans }) });

return (
  <AuiProvider extends={null} config={config}>
    <SpanPrimitive.Children components={{ Span: SpanRow }} />
  </AuiProvider>
);`,
      },
    ],
    reply:
      "Your SpanData[] now renders as a collapsible trace tree. react-o11y is experimental and does not collect telemetry, so supply spans yourself.",
  },
];
