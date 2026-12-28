import { MockLanguageModelV4 } from "ai/test";

/** A long answer, as a model writes one: headings, lists, a table, and code. */
export const LONG_ANSWER = `## Paris this week

It's **sunny and 22 °C** in Paris right now, so here is a plan that makes the most of it.

### Mornings

1. Start at the *Jardin du Luxembourg* before the crowds.
2. Walk down to Saint-Germain for coffee.
3. Cross the Pont des Arts and take the river path east.

### Afternoons

- The Musée d'Orsay is quieter after 3 pm.
- Montmartre is best at golden hour; the stairs are steep but the view pays.
- Keep an umbrella anyway: the forecast changes fast in spring.

| Day | High | Low | Rain |
| --- | ---: | ---: | :---: |
| Monday | 22 °C | 13 °C | 0% |
| Tuesday | 21 °C | 12 °C | 10% |
| Wednesday | 19 °C | 11 °C | 40% |

> Locals say the best café is the one with no queue.

### Checking the forecast yourself

If you want to fetch it in code, this is all it takes:

\`\`\`ts
type Forecast = { day: string; high: number; low: number; rain: number };

export async function forecast(city: string): Promise<Forecast[]> {
  const response = await fetch(\`https://weather.example/v1/\${encodeURIComponent(city)}\`);
  if (!response.ok) throw new Error(\`weather: \${response.status}\`);
  const { days } = (await response.json()) as { days: Forecast[] };
  return days.filter((d) => d.rain < 50);
}
\`\`\`

And in a shell:

\`\`\`bash
curl -s "https://weather.example/v1/paris" | jq '.days[] | select(.rain < 50) | .day'
\`\`\`

That's it. Have a good trip, and see [the city's guide](https://www.parisinfo.com) for opening hours.
`;

const usage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

/** `text` in pieces of about `size` characters, as a model streams tokens. */
export const pieces = (text: string, size = 4): string[] => {
  if (!Number.isInteger(size) || size < 1)
    throw new RangeError(
      `pieces: size must be a positive integer, not ${size}`,
    );
  const out: string[] = [];
  for (let i = 0; i < text.length; i += size) out.push(text.slice(i, i + size));
  return out;
};

/**
 * A model that first thinks and calls `get_weather`, then, once it has the
 * result, streams `answer` a few characters at a time, `delayMs` apart.
 */
export function weatherModel({
  answer = LONG_ANSWER,
  delayMs = 0,
}: { answer?: string; delayMs?: number } = {}) {
  return new MockLanguageModelV4({
    doStream: async ({ prompt }) => {
      const answered = prompt.some((m) => m.role === "tool");
      const parts: unknown[] = [{ type: "stream-start", warnings: [] }];
      if (!answered) {
        parts.push({ type: "reasoning-start", id: "r" });
        for (const delta of pieces(
          "The user wants the weather. I'll look it up for **Paris** first.",
        ))
          parts.push({ type: "reasoning-delta", id: "r", delta });
        parts.push({ type: "reasoning-end", id: "r" });
        const input = JSON.stringify({ city: "Paris", unit: "celsius" });
        parts.push({
          type: "tool-input-start",
          id: "call-1",
          toolName: "get_weather",
        });
        for (const delta of pieces(input, 6))
          parts.push({ type: "tool-input-delta", id: "call-1", delta });
        parts.push(
          { type: "tool-input-end", id: "call-1" },
          {
            type: "tool-call",
            toolCallId: "call-1",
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
        for (const delta of pieces(answer))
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
            if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
            controller.enqueue(parts[i++]);
          },
        }),
      } as never;
    },
  });
}
