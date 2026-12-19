import { createTreeStreamResponse } from "@assistant-ui/tree-transport/ai-sdk";
import { convertToModelMessages, type UIMessage } from "ai";
import { chat, runs } from "@/lib/run";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { id, messages }: { id: string; messages: UIMessage[] } =
    await req.json();
  // The same route as with `createUIMessageStreamResponse`; only the response changes.
  return createTreeStreamResponse({
    stream: chat(await convertToModelMessages(messages), messages),
    originalMessages: messages,
    store: runs,
    id,
  });
}
