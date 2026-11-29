import { openai } from "@ai-sdk/openai";
import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type TextStreamPart,
  type ToolSet,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { findModel, isEffort } from "../../../lib/models";
import { scriptedReply } from "../../../lib/scripted/engine";
import { LIVE_TOOLS } from "../../../lib/tools";

export const maxDuration = 60;

const SYSTEM = `You are a helpful assistant in a chat app.

- Write plain sentences and short lists that start with "• ". No markdown headings, tables, bold or code fences; wrap code and names in single backticks.
- When content is better shown than told (a chart, a table, a plan, a comparison, a timeline, a choice for the person), call the matching tool instead of describing it.
- Only call a tool with content you actually know. Never invent search results, files or measurements.
- If the person sends "Continue" after a reply was stopped, carry on from where that reply ended.`;

const bodySchema = z.object({
  messages: z.array(
    z.looseObject({ role: z.string(), parts: z.array(z.unknown()) }),
  ),
  model: z.string().optional(),
  effort: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  systemPrompt: z.string().max(8000).optional(),
});

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => undefined));
  if (!body.success) {
    return new Response("The request body is not a chat request.", {
      status: 400,
    });
  }
  const messages = body.data.messages as unknown as UIMessage[];
  const model = findModel(body.data.model);
  const effort = isEffort(body.data.effort) ? body.data.effort : "medium";
  const scripted = () =>
    createUIMessageStreamResponse({
      stream: scriptedReply(messages, {
        model: model.id,
        effort,
        signal: req.signal,
      }),
    });

  // Any route file under app/ is a public endpoint on the site that serves it, so the model is used only when switched on.
  if (
    process.env["BLOCKS_LIVE_API"] !== "true" ||
    !process.env["OPENAI_API_KEY"]
  )
    return scripted();

  const custom = body.data.systemPrompt?.trim();
  const result = streamText({
    abortSignal: req.signal,
    model: openai(model.id),
    system: custom ? `${SYSTEM}\n\n${custom}` : SYSTEM,
    messages: await convertToModelMessages(messages.map(withQuote)),
    tools: LIVE_TOOLS,
    stopWhen: isStepCount(6),
    ...(model.reasoning
      ? {
          providerOptions: {
            openai: { reasoningSummary: "auto", reasoningEffort: effort },
          },
        }
      : { temperature: body.data.temperature ?? 0.7 }),
    maxRetries: 0,
  });

  const stream = await unlessKeyRefused(result.stream);
  if (!stream) return scripted();

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream,
      tools: LIVE_TOOLS,
      messageMetadata: ({ part }) => {
        if (part.type === "start") return { model: model.id };
        if (part.type === "finish")
          return {
            model: model.id,
            usage: {
              inputTokens: part.totalUsage.inputTokens ?? 0,
              outputTokens: part.totalUsage.outputTokens ?? 0,
              reasoning:
                part.totalUsage.outputTokenDetails?.reasoningTokens ?? 0,
            },
          };
        return undefined;
      },
      onError: (error) =>
        error instanceof Error ? error.message : "The model could not answer.",
    }),
  });
}

/** A quoted passage rides in the message metadata; the model reads it as text. */
function withQuote(message: UIMessage): UIMessage {
  const meta = message.metadata as
    | { custom?: { quote?: { text?: string } } }
    | undefined;
  const quote = meta?.custom?.quote?.text;
  if (message.role !== "user" || !quote) return message;
  return {
    ...message,
    parts: [
      {
        type: "text",
        text: `Replying to this part of your answer: “${quote}”`,
      },
      ...message.parts,
    ],
  };
}

/** A key OpenAI turns away, for a bad key or no credits, counts as no key. */
function isKeyRefused(error: unknown): boolean {
  if (!APICallError.isInstance(error)) return false;
  return (
    error.statusCode === 401 ||
    /insufficient_quota/.test(error.responseBody ?? "")
  );
}

/** Waits for the model's first output, and returns null when that is a refused key. */
async function unlessKeyRefused<TOOLS extends ToolSet>(
  stream: ReadableStream<TextStreamPart<TOOLS>>,
) {
  const reader = stream.getReader();
  const head: TextStreamPart<TOOLS>[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value.type === "error" && isKeyRefused(value.error)) {
      await reader.cancel();
      return null;
    }
    head.push(value);
    if (value.type !== "start" && value.type !== "start-step") break;
  }
  return new ReadableStream<TextStreamPart<TOOLS>>({
    start(controller) {
      for (const part of head) controller.enqueue(part);
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}
