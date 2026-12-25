import type { UIMessage } from "ai";
import type { MessageFormatAdapter } from "../FormattedCloudPersistence";
import {
  type AssistantCloudRunReportToolCall,
  createRunTelemetryToolCall,
  extractRunTelemetryModelId,
  normalizeRunTelemetryUsage,
  readReportCounts,
  type RunMessageTelemetry,
  type RunReportStepInit,
  type RunTelemetryUsage,
  type RunTelemetryUsageInit,
  truncateRunTelemetryText,
} from "../runTelemetry";

export type AISDKStorageFormat = Omit<UIMessage, "id">;

/** The stored form of an AI SDK message: the message without its id. */
export const aiSDKV6FormatAdapter: MessageFormatAdapter<
  UIMessage,
  AISDKStorageFormat
> = {
  format: "ai-sdk/v6",
  encode: ({ message: { id: _id, ...message } }) => message,
  decode: (stored) => ({
    parentId: stored.parent_id,
    message: { id: stored.id, ...stored.content } as UIMessage,
  }),
  getId: (message) => message.id,
};

/**
 * A message as an AI SDK integration holds it, or as the cloud stored it under
 * the ai-sdk/v6 format, which drops the id. Parts are typed by their `type`
 * alone, so this shape and the telemetry read from it need nothing from `ai`.
 */
export type AISDKMessageLike = {
  id?: string | undefined;
  role: string;
  parts: readonly { type: string; [key: string]: unknown }[];
  metadata?: unknown;
};

type Part = Record<string, unknown> & { type: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPart(value: unknown): value is Part {
  return isRecord(value) && typeof value.type === "string";
}

/**
 * The AI SDK's own tool part rules, kept here so the entry loads without the
 * `ai` runtime: a static tool part is `tool-<name>`, a dynamic one is
 * `dynamic-tool` with its name in `toolName`.
 */
function toolCallOf(part: Part): AssistantCloudRunReportToolCall | undefined {
  if (typeof part.toolCallId !== "string") return undefined;
  const isStatic = part.type.startsWith("tool-");
  if (!isStatic && part.type !== "dynamic-tool") return undefined;
  const toolName = isStatic
    ? part.type.slice("tool-".length)
    : typeof part.toolName === "string"
      ? part.toolName
      : undefined;
  if (!toolName) return undefined;
  return createRunTelemetryToolCall({
    toolName,
    toolCallId: part.toolCallId,
    args: part.input ?? part.args,
    result: part.output ?? part.result,
    toolSource: isStatic ? "frontend" : "mcp",
  });
}

function attachSamplingCalls(
  toolCalls: readonly AssistantCloudRunReportToolCall[],
  metadata: Record<string, unknown> | undefined,
): void {
  const samplingCalls = isRecord(metadata?.samplingCalls)
    ? metadata.samplingCalls
    : undefined;
  if (!samplingCalls) return;
  for (const toolCall of toolCalls) {
    const calls = samplingCalls[toolCall.tool_call_id];
    if (Array.isArray(calls) && calls.length > 0) {
      const samples = calls.filter(isRecord);
      if (samples.length > 0) toolCall.sampling_calls = samples;
    }
  }
}

function stepUsages(
  metadata: Record<string, unknown> | undefined,
): (RunTelemetryUsageInit | undefined)[] {
  const steps = metadata?.steps;
  if (!Array.isArray(steps)) return [];
  return steps.map((step) =>
    isRecord(step) && isRecord(step.usage)
      ? (step.usage as RunTelemetryUsageInit)
      : undefined,
  );
}

const countKeys = [
  "inputTokens",
  "outputTokens",
  "reasoningTokens",
  "cachedInputTokens",
] as const;

function addUsage(total: RunTelemetryUsage, usage: RunTelemetryUsage) {
  for (const key of countKeys) {
    const count = usage[key];
    if (count !== undefined) total[key] = (total[key] ?? 0) + count;
  }
}

function messageUsage(
  metadata: Record<string, unknown> | undefined,
  steps: readonly (RunTelemetryUsageInit | undefined)[],
  read: typeof normalizeRunTelemetryUsage,
): RunTelemetryUsage {
  const summed: RunTelemetryUsage = {};
  for (const step of steps) {
    const counts = step && read(step);
    if (counts) addUsage(summed, counts);
  }
  const total = isRecord(metadata?.usage)
    ? read(metadata.usage as RunTelemetryUsageInit)
    : undefined;
  return { ...summed, ...total };
}

function reportCandidates(usage: RunTelemetryUsageInit) {
  const local = normalizeRunTelemetryUsage(usage);
  if (!local) return undefined;
  // Keep a count without a fallback in the sum so a partial total cannot look valid.
  return { ...local, ...readReportCounts(usage) };
}

function runUsage(
  total: RunTelemetryUsage,
  candidates: RunTelemetryUsage,
): RunTelemetryUsageInit | undefined {
  const usage = normalizeRunTelemetryUsage(total);
  const fallback = readReportCounts(candidates);
  if (!fallback) return usage;
  const result: RunTelemetryUsageInit = { ...usage };
  if (
    fallback.inputTokens !== undefined &&
    fallback.inputTokens !== usage?.inputTokens
  )
    result.promptTokens = fallback.inputTokens;
  if (
    fallback.outputTokens !== undefined &&
    fallback.outputTokens !== usage?.outputTokens
  )
    result.completionTokens = fallback.outputTokens;
  if (
    fallback.reasoningTokens !== undefined &&
    fallback.reasoningTokens !== usage?.reasoningTokens
  )
    result.outputTokenDetails = { reasoningTokens: fallback.reasoningTokens };
  if (
    fallback.cachedInputTokens !== undefined &&
    fallback.cachedInputTokens !== usage?.cachedInputTokens
  )
    result.inputTokenDetails = { cacheReadTokens: fallback.cachedInputTokens };
  return result;
}

/**
 * Reads the run report fields out of the assistant messages of one run. A run
 * the AI SDK streamed as one message is one element; a run the cloud stored as
 * several assistant rows is aggregated, step by step, in order. Returns null
 * when no assistant message is present. Status reads completed when the run
 * produced text or tool calls, as a live finish with reason `tool-calls` does;
 * an integration that observed the finish event overrides it.
 */
export function extractAISDKRunTelemetry(
  messages: readonly AISDKMessageLike[],
): RunMessageTelemetry | null {
  const textParts: string[] = [];
  const toolCalls: AssistantCloudRunReportToolCall[] = [];
  const steps: RunReportStepInit[] = [];
  const total: RunTelemetryUsage = {};
  const candidates: RunTelemetryUsage = {};
  let assistant: AISDKMessageLike | undefined;

  for (const message of messages) {
    if (message.role !== "assistant") continue;
    assistant = message;
    const metadata = isRecord(message.metadata) ? message.metadata : undefined;
    const usagePerStep = stepUsages(metadata);
    const messageToolCalls: AssistantCloudRunReportToolCall[] = [];
    let step: RunReportStepInit | undefined;
    let stepIndex = -1;

    for (const part of message.parts) {
      if (!isPart(part)) continue;
      if (part.type === "step-start") {
        stepIndex += 1;
        const usage = usagePerStep[stepIndex];
        step = usage ? { usage } : {};
        steps.push(step);
        continue;
      }
      if (part.type === "text" && typeof part.text === "string" && part.text) {
        textParts.push(part.text);
        continue;
      }
      const toolCall = toolCallOf(part);
      if (!toolCall) continue;
      toolCalls.push(toolCall);
      messageToolCalls.push(toolCall);
      if (step) {
        step.toolCalls = [...(step.toolCalls ?? []), toolCall];
        step.finishReason = "tool-calls";
      }
    }

    attachSamplingCalls(messageToolCalls, metadata);
    const counts = messageUsage(
      metadata,
      usagePerStep,
      normalizeRunTelemetryUsage,
    );
    addUsage(total, counts);
    const report = readReportCounts(counts);
    const fallback = countKeys.some((key) => counts[key] !== report?.[key])
      ? messageUsage(metadata, usagePerStep, reportCandidates)
      : counts;
    addUsage(candidates, fallback);
  }

  if (!assistant) return null;

  const metadata = isRecord(assistant.metadata)
    ? assistant.metadata
    : undefined;

  const usage = runUsage(total, candidates);
  const modelId = extractRunTelemetryModelId(metadata);
  const completed = textParts.length > 0 || toolCalls.length > 0;
  return {
    ...(assistant.id !== undefined
      ? { assistantMessageId: assistant.id }
      : undefined),
    status: completed ? "completed" : "incomplete",
    ...(toolCalls.length > 0 ? { toolCalls } : undefined),
    ...(steps.length > 0 ? { steps, totalSteps: steps.length } : undefined),
    ...(textParts.length > 0
      ? { outputText: truncateRunTelemetryText(textParts.join("")) }
      : undefined),
    ...(usage ? { usage } : undefined),
    ...(modelId ? { modelId } : undefined),
    ...(metadata ? { metadata } : undefined),
  };
}
