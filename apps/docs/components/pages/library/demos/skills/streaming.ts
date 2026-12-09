import type { SkillPrompt } from "./skill-demo";

export const streaming: readonly SkillPrompt[] = [
  {
    prompt: "Stream from my own backend",
    reads: "SKILL.md",
    steps: [
      {
        title: "Terminal",
        language: "sh",
        code: "npm install assistant-stream",
      },
      {
        title: "app/api/chat/route.ts",
        language: "ts",
        code: `export async function POST(req: Request) {
  return createAssistantStreamResponse(async (controller) => {
    controller.appendText("Hello ");
    controller.appendText("world!");

    controller.close();
  });
}`,
      },
    ],
    reply:
      "The route now streams text parts as Data Stream. It is sent as text/plain, not text/event-stream, so check the Content-Type if the UI does not update.",
  },
  {
    prompt: "Read a Data Stream backend",
    reads: "references/data-stream.md",
    steps: [
      {
        title: "app/page.tsx",
        language: "tsx",
        code: `export default function ChatPage() {
  const runtime = useDataStreamRuntime({ api: "/api/chat" });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <Thread />
    </AssistantRuntimeProvider>
  );
}`,
      },
    ],
    reply:
      "The thread now reads your endpoint, detecting the protocol from response headers. Human-in-the-loop tools are not supported on this runtime.",
  },
  {
    prompt: "Resume streams after reload",
    reads: "references/resumable.md",
    steps: [
      {
        title: "app/api/chat/route.ts",
        language: "ts",
        code: `return createResumableAssistantStreamResponse({
  context: resumableContext,
  streamId,
  callback: (controller) => {
    /* same shape as createAssistantStreamResponse */
  },
});`,
      },
    ],
    reply:
      "Responses now persist by stream id so a reload can pick them up. The in-memory store does not survive a restart; use a Redis store in production.",
  },
];
