import type { ToolModelContentPart } from "../core/tool/tool-types";

const ENVELOPE_KEY = "__aui_modelContent";

export type ModelContentEnvelope<TResult = unknown> = {
  readonly [ENVELOPE_KEY]: readonly ToolModelContentPart[];
  readonly value: TResult;
};

const isModelContentPart = (part: unknown): part is ToolModelContentPart => {
  if (part == null || typeof part !== "object") return false;
  const { type, text, data, filename } = part as Record<string, unknown>;
  if (type === "text") return typeof text === "string";
  return (
    type === "file" &&
    typeof data === "string" &&
    (filename === undefined || typeof filename === "string")
  );
};

// The envelope key travels inside the result itself. Anything without its own
// `value` and a complete list of text and file parts is therefore an ordinary
// tool result.
function isModelContentEnvelope<TResult = unknown>(
  value: TResult | ModelContentEnvelope<TResult>,
): value is ModelContentEnvelope<TResult> {
  if (
    value == null ||
    typeof value !== "object" ||
    !(ENVELOPE_KEY in value) ||
    !Object.hasOwn(value, "value")
  )
    return false;
  const modelContent = (value as Record<string, unknown>)[ENVELOPE_KEY];
  return Array.isArray(modelContent) && modelContent.every(isModelContentPart);
}

export function wrapModelContentEnvelope<TResult>(
  result: TResult,
  modelContent: readonly ToolModelContentPart[],
): ModelContentEnvelope<TResult> {
  return { [ENVELOPE_KEY]: modelContent, value: result };
}

export function unwrapModelContentEnvelope<TResult>(
  output: TResult | ModelContentEnvelope<TResult>,
): {
  result: TResult;
  modelContent?: readonly ToolModelContentPart[];
} {
  if (isModelContentEnvelope(output)) {
    return {
      result: output.value,
      modelContent: output[ENVELOPE_KEY],
    };
  }
  return { result: output };
}
