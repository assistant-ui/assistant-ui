import { stepCountIs, streamText, tool, zodSchema } from "ai";
import { z } from "zod";
import { fromUIMessageStream } from "../server/ai-sdk.ts";
import {
  Conversation,
  type ConversationOptions,
} from "../server/conversation.ts";
import type { StatepatchOp } from "../wire.ts";
import { decodeFrames } from "../wire.ts";
import { weatherModel } from "./model.ts";

const tools = {
  get_weather: tool({
    description: "The weather in a city",
    inputSchema: zodSchema(z.object({ city: z.string(), unit: z.string() })),
    execute: async ({ city }) => ({ city, temperature: 22, sky: "sunny" }),
  }),
};

/** Asks a conversation about the weather and returns it, with the frames its answer streamed as: a frame per chunk unless `flushMs` says otherwise. */
export async function askWeather(
  options: ConversationOptions & { answer?: string; delayMs?: number } = {},
) {
  const conversation = new Conversation("c1", { flushMs: 0, ...options });
  const text = "What's the weather in Paris?";
  const result = streamText({
    model: weatherModel({
      ...(options.answer !== undefined && { answer: options.answer }),
      ...(options.delayMs !== undefined && { delayMs: options.delayMs }),
    }),
    prompt: text,
    tools,
    stopWhen: stepCountIs(3),
  });
  const response = conversation.run(
    { id: "question", text },
    fromUIMessageStream(result.toUIMessageStream()),
  );
  const frames = await readFrames(response);
  return { conversation, frames };
}

export async function readFrames(
  response: Response,
): Promise<StatepatchOp[][]> {
  const frames: StatepatchOp[][] = [];
  const reader = decodeFrames(response.body!).getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return frames;
    frames.push(value);
  }
}
