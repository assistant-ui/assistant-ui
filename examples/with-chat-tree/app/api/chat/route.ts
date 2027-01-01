import { fromUIMessageStream } from "@assistant-ui/chat-tree/server";
import { streamText } from "ai";
import { conversations, histories, model, stopWhen, tools } from "@/lib/chat";

export const maxDuration = 30;

/** The conversation so far, and the rest of a run that is going. */
export function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  return conversations.get(id).response();
}

/** The user's message: the answer streams back as the conversation's tree. */
export async function POST(req: Request) {
  const { id, message }: { id: string; message: { id: string; text: string } } =
    await req.json();
  const conversation = conversations.get(id);
  const history = histories.get(id) ?? [];
  histories.set(id, history);
  return conversation.run(message, async (builder, changed) => {
    history.push({ role: "user", content: message.text });
    const result = streamText({
      model: model(),
      messages: history,
      tools,
      stopWhen,
    });
    await fromUIMessageStream(result.toUIMessageStream())(builder, changed);
    history.push(...(await result.response).messages);
  });
}
