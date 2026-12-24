import { createOpenAI } from "@ai-sdk/openai";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { OPENAI_API_KEY } from "$app/env/private";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request }) => {
  const { messages, system } = (await request.json()) as {
    messages: UIMessage[];
    system?: string;
  };

  const openai = createOpenAI({ apiKey: OPENAI_API_KEY });
  const result = streamText({
    abortSignal: request.signal,
    model: openai("gpt-6-luna"),
    messages: await convertToModelMessages(messages),
    instructions: system,
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: (error) =>
        error instanceof Error ? error.message : String(error),
    }),
  });
};
