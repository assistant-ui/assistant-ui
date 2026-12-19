import type { RunAgentInput } from "@ag-ui/core";
import {
  createAgUiTreeStreamResponse,
  fromUIMessageChunks,
} from "@assistant-ui/tree-transport/ag-ui";
import type { ModelMessage } from "ai";
import { chat } from "@/lib/run";

const text = (content: unknown) =>
  typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content.map((p) => (p?.type === "text" ? p.text : "")).join("")
      : "";

/** An AG-UI endpoint served by an AI SDK agent: its events, answered as the tree stream. */
export async function POST(req: Request) {
  const input = (await req.json()) as RunAgentInput;
  const messages: ModelMessage[] = input.messages.flatMap((m): ModelMessage[] =>
    m.role === "user" || m.role === "assistant"
      ? [{ role: m.role, content: text(m.content) }]
      : [],
  );
  const events = fromUIMessageChunks(chat(messages), {
    threadId: input.threadId,
    runId: input.runId,
  });
  return createAgUiTreeStreamResponse({ events, input });
}
