import { isRecord } from "@assistant-ui/core/internal";
import type { AdkEvent, AdkStructuredEvent } from "./types";
import { isFinalResponse, normalizeAdkEvent } from "./AdkEventAccumulator";

/**
 * Converts a raw `AdkEvent` into an array of structured, typed events.
 * Useful for building custom event renderers.
 */
export function toAdkStructuredEvents(event: AdkEvent): AdkStructuredEvent[] {
  if (!isRecord(event)) return [];
  const normalized = normalizeAdkEvent(event);
  const result: AdkStructuredEvent[] = [];

  if (normalized.errorCode || normalized.errorMessage) {
    const err: AdkStructuredEvent & { type: "error" } = { type: "error" };
    if (normalized.errorCode != null) err.errorCode = normalized.errorCode;
    if (normalized.errorMessage != null)
      err.errorMessage = normalized.errorMessage;
    result.push(err);
  }

  const parts = normalized.content?.parts;
  if (Array.isArray(parts)) {
    for (const part of parts) {
      if (!isRecord(part)) continue;
      if (part.text != null) {
        if (part.thought) {
          result.push({ type: "thought", content: part.text });
        } else {
          result.push({ type: "content", content: part.text });
        }
      }
      if (isRecord(part.functionCall)) {
        const call: AdkStructuredEvent & { type: "tool_call" } = {
          type: "tool_call",
          call: {
            name: part.functionCall.name,
            args: isRecord(part.functionCall.args)
              ? part.functionCall.args
              : {},
          },
        };
        if (part.functionCall.id != null) call.call.id = part.functionCall.id;
        result.push(call);
      }
      if (isRecord(part.functionResponse)) {
        const tr: AdkStructuredEvent & { type: "tool_result" } = {
          type: "tool_result",
          result: {
            name: part.functionResponse.name,
            response: part.functionResponse.response,
          },
        };
        if (part.functionResponse.id != null)
          tr.result.id = part.functionResponse.id;
        result.push(tr);
      }
      if (isRecord(part.executableCode)) {
        const ce: AdkStructuredEvent & { type: "call_code" } = {
          type: "call_code",
          code: { code: part.executableCode.code },
        };
        if (part.executableCode.language != null)
          ce.code.language = part.executableCode.language;
        result.push(ce);
      }
      if (isRecord(part.codeExecutionResult)) {
        const cr: AdkStructuredEvent & { type: "code_result" } = {
          type: "code_result",
          result: { output: part.codeExecutionResult.output },
        };
        if (part.codeExecutionResult.outcome != null)
          cr.result.outcome = part.codeExecutionResult.outcome;
        result.push(cr);
      }
    }
  }

  if (normalized.actions?.requestedToolConfirmations) {
    result.push({
      type: "tool_confirmation",
      confirmations: normalized.actions.requestedToolConfirmations,
    });
  }

  if (isFinalResponse(normalized) && result.length === 0) {
    result.push({ type: "finished" });
  }

  return result;
}
