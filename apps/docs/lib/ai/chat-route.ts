import { injectQuoteContext } from "@assistant-ui/ai-sdk";
import {
  convertToModelMessages,
  pruneMessages,
  streamText,
  type ModelMessage,
  type TextStreamPart,
  type ToolSet,
  type UIMessage,
} from "ai";
import { callsForbiddenTools } from "@/lib/model";
import { getDistinctId } from "@/lib/posthog-server";
import type { resolveChatModel } from "./provider";
import { posthogTelemetry } from "./telemetry";

export async function prepareChatMessages(
  messages: UIMessage[],
  tools: ToolSet,
) {
  return pruneMessages({
    messages: await convertToModelMessages(messages, { tools }),
    reasoning: "none",
  });
}

export async function prepareDemoChatMessages(
  messages: UIMessage[],
  tools: ToolSet,
) {
  return pruneMessages({
    messages: await convertToModelMessages(messages, { tools }),
    toolCalls: "before-last-2-messages",
    reasoning: "none",
    emptyMessages: "remove",
  });
}

export async function prepareDocChatMessages(
  messages: readonly UIMessage[],
  tools: ToolSet,
) {
  return pruneMessages({
    messages: await convertToModelMessages(injectQuoteContext([...messages]), {
      tools,
    }),
    toolCalls: "before-last-2-messages",
    reasoning: "none",
    emptyMessages: "remove",
  });
}

type ChatStreamOptions = Omit<
  Parameters<typeof streamText>[0],
  | "abortSignal"
  | "model"
  | "providerOptions"
  | "runtimeContext"
  | "telemetry"
  | "prompt"
> & { messages: ModelMessage[] };

const LAST_STEP_NOTE =
  "You have no tool calls left in this reply. Answer now from what you already have, and say what you could not confirm.";

/**
 * The settings of a turn's last step, which has to answer. A model that calls
 * forbidden tools gets none; the others keep them, because Anthropic refuses a
 * conversation with tool calls in it when no tools are sent. The note is also
 * the newest message: with it only in the instructions, DeepSeek and GLM carry
 * on the pattern of the earlier calls and write the next one out as text.
 */
export const lastStepSettings = (
  system: string,
  modelId: string,
  messages: ModelMessage[],
) => ({
  ...(callsForbiddenTools(modelId) ? { activeTools: [] } : {}),
  toolChoice: "none" as const,
  instructions: [system, LAST_STEP_NOTE].filter(Boolean).join("\n\n"),
  messages: [...messages, { role: "user" as const, content: LAST_STEP_NOTE }],
});

function messageMetadata({ part }: { part: TextStreamPart<ToolSet> }) {
  if (part.type === "finish-step") return { modelId: part.response.modelId };
  if (part.type === "finish") return { usage: part.totalUsage };
  return undefined;
}

export function streamDocsChat(
  req: Request,
  modelConfig: ReturnType<typeof resolveChatModel>,
  telemetry: {
    distinctId?: string;
    spanName: string;
    source: string;
    properties?: Record<string, string>;
  },
  options: ChatStreamOptions,
) {
  const result = streamText({
    ...options,
    abortSignal: req.signal,
    model: modelConfig.model,
    ...(modelConfig.providerOptions
      ? { providerOptions: modelConfig.providerOptions }
      : {}),
    ...posthogTelemetry({
      ...telemetry,
      distinctId: telemetry.distinctId ?? getDistinctId(req),
    }),
    onError: options.onError ?? (({ error }) => console.error(error)),
  });
  return { result, messageMetadata };
}
