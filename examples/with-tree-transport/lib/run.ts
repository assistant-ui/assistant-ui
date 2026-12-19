import { openai } from "@ai-sdk/openai";
import { TreeRunStore } from "@assistant-ui/tree-transport";
import {
  type ModelMessage,
  stepCountIs,
  streamText,
  tool,
  toUIMessageStream,
  type UIMessage,
  zodSchema,
} from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";

/** Runs by chat id, so a client that loses its stream can reconnect to the tree so far. */
export const runs = new TreeRunStore();

const tools = {
  get_current_weather: tool({
    description: "Get the current weather",
    inputSchema: zodSchema(z.object({ city: z.string() })),
    execute: async ({ city }) => `The weather in ${city} is sunny`,
  }),
};

/** Without OPENAI_API_KEY the example streams a canned answer, so it runs offline. */
const offline = () =>
  new MockLanguageModelV4({
    doStream: async () => {
      const text =
        "No `OPENAI_API_KEY` is set, so this is a canned answer streamed **token by token** through the tree transport.";
      const parts: unknown[] = [
        { type: "stream-start", warnings: [] },
        { type: "text-start", id: "t" },
      ];
      for (let i = 0; i < text.length; i += 4)
        parts.push({
          type: "text-delta",
          id: "t",
          delta: text.slice(i, i + 4),
        });
      parts.push(
        { type: "text-end", id: "t" },
        {
          type: "finish",
          finishReason: { unified: "stop", raw: undefined },
          usage: {
            inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 0, text: 0, reasoning: 0 },
          },
        },
      );
      let i = 0;
      return {
        stream: new ReadableStream({
          async pull(controller) {
            if (i === parts.length) return controller.close();
            await new Promise((r) => setTimeout(r, 30));
            controller.enqueue(parts[i++]);
          },
        }),
      } as never;
    },
  });

/** One streamText run, as the AI SDK's UI message stream. */
export function chat(messages: ModelMessage[], originalMessages?: UIMessage[]) {
  const result = streamText({
    model: process.env["OPENAI_API_KEY"] ? openai("gpt-6-luna") : offline(),
    messages,
    tools,
    stopWhen: stepCountIs(10),
  });
  return toUIMessageStream({
    stream: result.stream,
    ...(originalMessages && { originalMessages }),
  });
}
