import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { z } from "zod";

export const maxDuration = 30;

const instructions = (memories: string[]) => `You are a friendly assistant.

What you remember about the user from earlier conversations:
${memories.length > 0 ? memories.map((fact) => `- ${fact}`).join("\n") : "(nothing yet)"}

Rules:
- Use what you remember when it matters for the answer, without listing it.
- Before you answer, call remember if the user's newest message states a lasting fact about them (a preference, their work, a goal) that is not in the list above. Never call it for a question, a one-off request or something you concluded yourself.
- Keep answers short: two or three sentences, or a list of at most three items.`;

export async function POST(req: Request) {
  const { messages, memories }: { messages: UIMessage[]; memories: string[] } =
    await req.json();
  const result = streamText({
    abortSignal: req.signal,
    // A plain model string: the AI SDK's default provider resolves it (the
    // Vercel AI Gateway, or Alto's AI when the docs run the app).
    model: "openai/gpt-6-luna",
    instructions: instructions(memories),
    messages: await convertToModelMessages(messages),
    stopWhen: isStepCount(2),
    tools: {
      remember: tool({
        description: "Save lasting facts about the user for later threads.",
        inputSchema: z.object({
          facts: z
            .array(z.string())
            .describe('One short fact each, such as "Is vegetarian".'),
        }),
        // The page saves the facts once the reply is done (lib/memory.ts).
        execute: () => "Saved.",
      }),
    },
  });
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
