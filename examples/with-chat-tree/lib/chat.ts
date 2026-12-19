import { openai } from "@ai-sdk/openai";
import { ConversationStore } from "@assistant-ui/chat-tree/server";
import { stepCountIs, tool, zodSchema, type ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";

/** Conversations by id, in memory; the model's history beside each tree. */
export const conversations = new ConversationStore({ flushMs: 16 });
export const histories = new Map<string, ModelMessage[]>();

export const tools = {
  get_weather: tool({
    description: "Get the current weather in a city",
    inputSchema: zodSchema(z.object({ city: z.string() })),
    execute: async ({ city }) => {
      await new Promise((r) => setTimeout(r, 600));
      return { city, temperature: 22, unit: "°C", sky: "sunny" };
    },
  }),
};

export const stopWhen = stepCountIs(5);

const ANSWER = `## ${"Paris"} this week

It's **sunny and 22 °C** right now, so here is a plan that makes the most of it.

### Mornings

1. Start at the *Jardin du Luxembourg* before the crowds.
2. Walk down to Saint-Germain for coffee.
3. Cross the Pont des Arts and take the river path east.

### The next days

| Day | High | Low | Rain |
| --- | ---: | ---: | :---: |
| Monday | 22 °C | 13 °C | 0% |
| Tuesday | 21 °C | 12 °C | 10% |
| Wednesday | 19 °C | 11 °C | 40% |

> Locals say the best café is the one with no queue.

To check it yourself:

\`\`\`ts
export async function forecast(city: string) {
  const response = await fetch(\`https://weather.example/v1/\${city}\`);
  if (!response.ok) throw new Error(\`weather: \${response.status}\`);
  return (await response.json()) as { day: string; high: number }[];
}
\`\`\`

Have a good trip, and see [the city's guide](https://www.parisinfo.com) for opening hours.`;

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

const pieces = (text: string, size: number) =>
  Array.from({ length: Math.ceil(text.length / size) }, (_, i) =>
    text.slice(i * size, (i + 1) * size),
  );

/** Without OPENAI_API_KEY: a model that thinks, calls get_weather, then streams a long answer. */
const offline = () =>
  new MockLanguageModelV4({
    doStream: async ({ prompt }) => {
      const answered = prompt.at(-1)?.role === "tool";
      const parts: unknown[] = [{ type: "stream-start", warnings: [] }];
      if (!answered) {
        parts.push({ type: "reasoning-start", id: "r" });
        for (const delta of pieces(
          "The user wants to know the weather. I'll look it up for **Paris**, then suggest a plan.",
          4,
        ))
          parts.push({ type: "reasoning-delta", id: "r", delta });
        parts.push({ type: "reasoning-end", id: "r" });
        const input = JSON.stringify({ city: "Paris" });
        parts.push({
          type: "tool-input-start",
          id: "c",
          toolName: "get_weather",
        });
        for (const delta of pieces(input, 3))
          parts.push({ type: "tool-input-delta", id: "c", delta });
        parts.push(
          { type: "tool-input-end", id: "c" },
          {
            type: "tool-call",
            toolCallId: "c",
            toolName: "get_weather",
            input,
          },
          {
            type: "finish",
            finishReason: { unified: "tool-calls", raw: undefined },
            usage,
          },
        );
      } else {
        parts.push({ type: "text-start", id: "t" });
        for (const delta of pieces(ANSWER, 4))
          parts.push({ type: "text-delta", id: "t", delta });
        parts.push(
          { type: "text-end", id: "t" },
          {
            type: "finish",
            finishReason: { unified: "stop", raw: undefined },
            usage,
          },
        );
      }
      let i = 0;
      return {
        stream: new ReadableStream({
          async pull(controller) {
            if (i === parts.length) return controller.close();
            await new Promise((r) => setTimeout(r, 12));
            controller.enqueue(parts[i++]);
          },
        }),
      } as never;
    },
  });

export const model = () =>
  process.env["OPENAI_API_KEY"] ? openai("gpt-6-luna") : offline();
