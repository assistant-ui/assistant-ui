import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { frontendTools, type FrontendTools } from "assistant-stream/ai-sdk";
import { z } from "zod";
import { EFFORTS, findModel, isEffort } from "../../../lib/models";
import { lookupModel } from "../../../lib/modelpedia";
import {
  hasAnyKey,
  languageModel,
  unlessKeyRefused,
} from "../../../lib/providers";
import { scriptedReply } from "../../../lib/scripted/engine";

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
  provider: z.string().optional(),
  effort: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  systemPrompt: z.string().max(8000).optional(),
  /** The tools the person made, as JSON Schema, sent by the runtime. */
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
  const model =
    (await lookupModel(body.data.model, body.data.provider)) ??
    findModel(body.data.model);
  const effort = isEffort(body.data.effort) ? body.data.effort : "medium";
  const scripted = () =>
    createUIMessageStreamResponse({
      stream: scriptedReply(messages, {
        model: model.id,
        reasoning: model.reasoning,
        effort,
        signal: req.signal,
        customTools: body.data.tools ?? {},
      }),
    });

  // Any route file under app/ is a public endpoint on the site that serves it, so the model is used only when switched on.
  if (process.env["BLOCKS_LIVE_API"] !== "true" || !hasAnyKey())
    return scripted();

  const picked = await languageModel(model);
  if ("problem" in picked) {
    return createUIMessageStreamResponse({
      stream: createUIMessageStream({
        execute: ({ writer }) => {
          writer.write({ type: "error", errorText: picked.problem });
        },
      }),
    });
  }

  const custom = body.data.systemPrompt?.trim();
  const budget = EFFORTS.find((level) => level.key === effort)?.budget ?? 8000;
  const result = streamText({
    abortSignal: req.signal,
    model: picked.model,
    system: custom ? `${SYSTEM}\n\n${custom}` : SYSTEM,
    messages: await convertToModelMessages(messages.map(withQuote)),
    ...(model.tools
      ? {
          tools: madeTools(body.data.tools),
          stopWhen: isStepCount(6),
        }
      : {}),
    ...(model.reasoning
      ? {
          // Each provider reads only its own entry.
          providerOptions: {
            openai: { reasoningSummary: "auto", reasoningEffort: effort },
            anthropic: { thinking: { type: "enabled", budgetTokens: budget } },
            google: {
              thinkingConfig: { includeThoughts: true, thinkingBudget: budget },
            },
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

/** The tools the person made, for the model; they run in the browser, so the model only gets their schemas. */
function madeTools(tools: Record<string, unknown> | undefined) {
  if (!tools) return {};
  try {
    return frontendTools(tools as FrontendTools);
  } catch {
    // A malformed tool from the browser is left out rather than failing the reply.
    return {};
  }
}
