import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  safeValidateUIMessages,
} from "ai";
import { z } from "zod";

// Refuses cross-origin browser requests so another origin cannot spend this app's model key or drive its tools. This is not authentication: add your own before you deploy the app publicly.
function isAllowedRequestContext(req: Request) {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite !== null) {
    return fetchSite === "same-origin" || fetchSite === "none";
  }

  const origin = req.headers.get("origin");
  if (origin === null) return true;

  try {
    return new URL(origin).origin === new URL(req.url).origin;
  } catch {
    return false;
  }
}

const memoriesSchema = z.array(z.string().max(200)).max(50);

export const maxDuration = 30;

const instructions = (memories: string[]) => `You are a friendly assistant.

What you remember about the user from earlier conversations:
${memories.length > 0 ? memories.map((fact) => `- ${fact}`).join("\n") : "(nothing yet)"}

Rules:
- Use what you remember when it matters for the answer, without listing it.
- Before you answer, call remember if the user's newest message states a lasting fact about them (a preference, their work, a goal) that is not in the list above. Never call it for a question, a one-off request or something you concluded yourself.
- Keep answers short: two or three sentences, or a list of at most three items.`;

export async function POST(req: Request) {
  if (!isAllowedRequestContext(req)) {
    return Response.json(
      { error: "Cross-origin requests are not allowed." },
      { status: 403 },
    );
  }

  const body = await req.json().catch(() => null);
  const messages = await safeValidateUIMessages({ messages: body?.messages });
  if (!messages.success) {
    return Response.json({ error: "Invalid messages." }, { status: 400 });
  }
  const memories = memoriesSchema.safeParse(body?.memories);
  if (!memories.success) {
    return Response.json(
      { error: "memories must be a list of short texts." },
      { status: 400 },
    );
  }

  const result = streamText({
    abortSignal: req.signal,
    // A plain model string: the AI SDK's default provider resolves it (the
    // Vercel AI Gateway, or Alto's AI when the docs run the app).
    model: "openai/gpt-6-luna",
    instructions: instructions(memories.data),
    messages: await convertToModelMessages(messages.data),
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
