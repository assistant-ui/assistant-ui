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
import { LIVE_TOOLS } from "../../../lib/tools";
import { pictureTool } from "../../../lib/tools/make-picture";

export const maxDuration = 300;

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
  memories: z.array(z.string().max(500)).max(200).optional(),
  disabledTools: z.array(z.string().max(100)).max(100).optional(),
  /** The tools the person made and turned on, as JSON Schema, sent by the runtime's toolkit. */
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
  const made = Object.fromEntries(
    Object.entries(body.data.tools ?? {}).filter(
      ([name]) => !Object.hasOwn(LIVE_TOOLS, name),
    ),
  );
  const scripted = () =>
    createUIMessageStreamResponse({
      stream: scriptedReply(messages, {
        model: model.id,
        reasoning: model.reasoning,
        effort,
        signal: req.signal,
        madeTools: made,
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
  const remembered = body.data.memories ?? [];
  const system = [
    SYSTEM,
    ...(remembered.length > 0
      ? [
          `What you remember about the person:\n${remembered.map((fact) => `• ${fact}`).join("\n")}`,
        ]
      : []),
    ...(custom ? [custom] : []),
  ].join("\n\n");
  const off = new Set(body.data.disabledTools);
  const tools = {
    ...madeTools(made),
    ...Object.fromEntries(
      Object.entries({
        ...LIVE_TOOLS,
        generate_image: pictureTool(messages),
      }).filter(([name]) => !off.has(name)),
    ),
  };
  const budget = EFFORTS.find((level) => level.key === effort)?.budget ?? 8000;
  const result = streamText({
    abortSignal: req.signal,
    model: picked.model,
    system,
    messages: await convertToModelMessages(messages.map(withQuote), { tools }),
    ...(model.tools ? { tools, stopWhen: isStepCount(6) } : {}),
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
      tools,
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
function madeTools(tools: Record<string, unknown>) {
  try {
    return frontendTools(tools as FrontendTools);
  } catch {
    // A malformed tool from the browser is left out rather than failing the reply.
    return {};
  }
}
