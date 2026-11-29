import { z } from "zod";
import { openai } from "@ai-sdk/openai";
import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type TextStreamPart,
  type ToolSet,
  type UIMessage,
} from "ai";
import data from "../../chat/data.json";
import { scriptedReply } from "../../../lib/scripted-model";

const SYSTEM = `You are a helpful assistant in a chat app.

- Answer in plain sentences and short lists. No headings, tables, bold or code blocks.
- Keep replies short unless the person asks for detail.
- If the person sends "Continue" after a reply was stopped, carry on from where that reply ended.`;

const MODELS = new Set(data.models.map((model) => model.id));

const bodySchema = z.object({
  messages: z.array(
    z.looseObject({ role: z.string(), parts: z.array(z.unknown()) }),
  ),
  system: z.string().max(8000).optional(),
  model: z.string().optional(),
});

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => undefined));
  if (!body.success) {
    return new Response("The request body is not a chat request.", {
      status: 400,
    });
  }
  const messages = body.data.messages as unknown as UIMessage[];
  const scripted = () =>
    createUIMessageStreamResponse({ stream: scriptedReply(messages) });

  // Any route file under app/ is a public endpoint on the site that serves it, so the model is used only when switched on.
  if (
    process.env["BLOCKS_LIVE_API"] !== "true" ||
    !process.env["OPENAI_API_KEY"]
  ) {
    return scripted();
  }

  const model =
    body.data.model && MODELS.has(body.data.model)
      ? body.data.model
      : data.models[0]!.id;
  const { system } = body.data;
  const result = streamText({
    abortSignal: req.signal,
    model: openai(model),
    system: system ? `${SYSTEM}\n\n${system}` : SYSTEM,
    messages: await convertToModelMessages(messages),
    providerOptions: { openai: { reasoningSummary: "auto" } },
    maxRetries: 0,
  });

  const stream = await unlessKeyRefused(result.stream);
  if (!stream) return scripted();

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream,
      onError: (error) =>
        error instanceof Error ? error.message : "The model could not answer.",
    }),
  });
}

/** A key OpenAI turns away, for a bad key or no credits, counts as no key. */
function isKeyRefused(error: unknown): boolean {
  if (!APICallError.isInstance(error)) return false;
  return (
    error.statusCode === 401 ||
    /insufficient_quota/.test(error.responseBody ?? "")
  );
}

/**
 * Waits for the model's first output. Returns the stream from the start, or
 * null when the first thing back is a refused key.
 */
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
