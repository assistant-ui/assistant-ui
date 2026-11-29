import { z } from "zod";
import { openai } from "@ai-sdk/openai";
import { frontendTools, type FrontendTools } from "@assistant-ui/ai-sdk";
import {
  APICallError,
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type TextStreamPart,
  type ToolSet,
  type UIMessage,
} from "ai";
import data from "../../memory/data.json";
import { scriptedReply } from "../../../lib/scripted-model";

const SYSTEM = `You are a helpful assistant with a memory of the user that lasts across chats. The saved memories are listed below; use them without being asked, and never say you cannot remember earlier chats.

- When the user shares something about themselves that will still matter later (name, work, diet, plans, preferences, constraints), call save_memory before you answer. Save short facts in the third person.
- If a fact changes an existing memory, pass that memory's id as replaces instead of adding a second one.
- If the user asks you to forget something, or a memory is no longer true, call forget_memory with its id.
- A message can point at a saved memory as :memory[text]{name=id}, with the memory's id. Treat it as that memory: answer about it, change it, or forget it as asked.
- Write plain sentences and short lists. No headings, tables or bold.
- Do not save small talk, one-off requests, or anything you already have.
- After a tool call, answer the user's message itself. Do not repeat what you saved; the saved facts are shown to the user.`;

const bodySchema = z.object({
  messages: z.array(
    z.looseObject({ role: z.string(), parts: z.array(z.unknown()) }),
  ),
  system: z.string().max(8000).optional(),
  tools: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(req: Request) {
  const body = bodySchema.safeParse(await req.json().catch(() => undefined));
  if (!body.success) {
    return new Response("The request body is not a chat request.", {
      status: 400,
    });
  }
  const messages = body.data.messages as unknown as UIMessage[];
  const { system } = body.data;
  const scripted = () =>
    createUIMessageStreamResponse({ stream: scriptedReply(messages, system) });

  // Any route file under app/ is a public endpoint on the site that serves it, so the model is used only when switched on.
  if (
    process.env["BLOCKS_LIVE_API"] !== "true" ||
    !process.env["OPENAI_API_KEY"]
  ) {
    return scripted();
  }

  const tools = frontendTools(
    (body.data.tools as FrontendTools | undefined) ?? {},
  );
  const result = streamText({
    abortSignal: req.signal,
    model: openai(data.model),
    system: system ? `${SYSTEM}\n\n${system}` : SYSTEM,
    messages: await convertToModelMessages(messages, { tools }),
    tools,
    stopWhen: stepCountIs(4),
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
