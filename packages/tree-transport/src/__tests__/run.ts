// A recorded-shape AI SDK run for tests and measurements: streamText with a mock
// model (reasoning, text, a streamed tool call the server executes, then a long
// markdown answer), so no key and no network.
import {
  stepCountIs,
  streamText,
  tool,
  toUIMessageStream,
  zodSchema,
  type UIMessage,
  type UIMessageChunk,
} from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";

/** Splits text the way a model streams it: a token is about four characters. */
export const tokens = (text: string, size = 4): string[] => {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
};

const REASONING =
  "The user wants the weather in Tokyo and a plan for the weekend. I should call get_weather for Tokyo first, then use the forecast to suggest indoor or outdoor activities. I'll keep it short and use a table for the forecast.";
const INTRO = "Let me check the current weather in Tokyo for you.";
export const ANSWER = `Here's the weather in **Tokyo** right now: 18°C and partly cloudy, with a light breeze from the east.

### Weekend forecast

| Day | High | Low | Conditions |
| --- | --- | --- | --- |
| Saturday | 21°C | 14°C | Sunny |
| Sunday | 17°C | 12°C | Light rain in the afternoon |

### Suggestions

1. **Saturday** is the better day to be outside: walk through *Shinjuku Gyoen* in the morning, then head to Yoyogi Park for the afternoon.
2. **Sunday** looks wet after lunch, so plan the morning outdoors and keep the afternoon for museums:
   - the Mori Art Museum in Roppongi Hills,
   - teamLab Planets in Toyosu,
   - or the Tokyo National Museum in Ueno.
3. Bring a light jacket for the evenings; it drops to around 12°C.

\`\`\`ts
const packing = ["jacket", "umbrella", "comfortable shoes"];
\`\`\`

Have a great weekend, and let me know if you want restaurant ideas near any of these.`;

const usage = {
  inputTokens: { total: 420, noCache: 420, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 380, text: 330, reasoning: 50 },
};

function model() {
  let call = 0;
  return new MockLanguageModelV4({
    doStream: async () => {
      const step = call++;
      const parts: unknown[] = [{ type: "stream-start", warnings: [] }];
      if (step === 0) {
        parts.push({ type: "reasoning-start", id: "r1" });
        for (const delta of tokens(REASONING))
          parts.push({ type: "reasoning-delta", id: "r1", delta });
        parts.push({ type: "reasoning-end", id: "r1" });
        parts.push({ type: "text-start", id: "t1" });
        for (const delta of tokens(INTRO))
          parts.push({ type: "text-delta", id: "t1", delta });
        parts.push({ type: "text-end", id: "t1" });
        const input = JSON.stringify({ city: "Tokyo", days: 2 });
        parts.push({
          type: "tool-input-start",
          id: "call-1",
          toolName: "get_weather",
        });
        for (const delta of tokens(input, 6))
          parts.push({ type: "tool-input-delta", id: "call-1", delta });
        parts.push({ type: "tool-input-end", id: "call-1" });
        parts.push({
          type: "tool-call",
          toolCallId: "call-1",
          toolName: "get_weather",
          input,
        });
        parts.push({
          type: "finish",
          usage,
          finishReason: { unified: "tool-calls", raw: undefined },
        });
      } else {
        parts.push({ type: "text-start", id: "t2" });
        for (const delta of tokens(ANSWER))
          parts.push({ type: "text-delta", id: "t2", delta });
        parts.push({ type: "text-end", id: "t2" });
        parts.push({
          type: "finish",
          usage,
          finishReason: { unified: "stop", raw: undefined },
        });
      }
      return {
        stream: new ReadableStream({
          start(controller) {
            for (const part of parts) controller.enqueue(part);
            controller.close();
          },
        }),
      } as never;
    },
  });
}

export const tools = {
  get_weather: tool({
    description: "Get the weather and the forecast for a city",
    inputSchema: zodSchema(z.object({ city: z.string(), days: z.number() })),
    execute: async ({ city, days }) => ({
      city,
      now: { tempC: 18, conditions: "partly cloudy", wind: "E 9 km/h" },
      forecast: [
        { day: "Saturday", highC: 21, lowC: 14, conditions: "sunny" },
        { day: "Sunday", highC: 17, lowC: 12, conditions: "light rain pm" },
      ].slice(0, days),
    }),
  }),
};

export const userMessage: UIMessage = {
  id: "user-1",
  role: "user",
  parts: [
    {
      type: "text",
      text: "What's the weather in Tokyo, and what should I do this weekend?",
    },
  ],
};

/** A real streamText run (mock model, real tool loop) as the AI SDK's UI message stream. */
export function aiSdkRun(): ReadableStream<UIMessageChunk> {
  const result = streamText({
    model: model(),
    messages: [
      {
        role: "user",
        content:
          "What's the weather in Tokyo, and what should I do this weekend?",
      },
    ],
    tools,
    stopWhen: stepCountIs(3),
  });
  return toUIMessageStream({
    stream: result.stream,
    originalMessages: [userMessage],
    generateMessageId: () => "assistant-1",
  }) as ReadableStream<UIMessageChunk>;
}

export async function collect<T>(stream: ReadableStream<T>): Promise<T[]> {
  const out: T[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out;
    out.push(value);
  }
}

export const streamOf = <T>(items: readonly T[]): ReadableStream<T> =>
  new ReadableStream({
    start(controller) {
      for (const item of items) controller.enqueue(item);
      controller.close();
    },
  });
