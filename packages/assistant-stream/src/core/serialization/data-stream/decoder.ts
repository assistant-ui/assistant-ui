import { framePreview } from "../../../utils/json/parse-frame-json";
import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import { AssistantTransformStream } from "../../utils/stream/AssistantTransformStream";
import { LineDecoderStream } from "../../utils/stream/LineDecoderStream";
import { PipeableTransformStream } from "../../utils/stream/PipeableTransformStream";
import { createToolCallPartRegistry } from "../tool-call-part-registry";
import {
  type DataStreamChunk,
  DataStreamStreamChunkType,
  STEP_RESET_MARKER,
} from "./chunk-types";
import { DataStreamChunkDecoder } from "./serialization";
import { VALUE_RULES, readErrorValue, readFinishFields } from "./value-rules";

export type DataStreamOptions = {
  strict?: boolean | undefined;
  /** Maximum UTF-16 code units accepted in one protocol line. */
  maxLineLength?: number | undefined;
};

const isStepResetMarker = (value: readonly unknown[]) => {
  if (value.length !== 1) return false;
  const [entry] = value;
  return (
    typeof entry === "object" &&
    entry !== null &&
    Object.keys(entry).length === 1 &&
    (entry as { type?: unknown }).type === STEP_RESET_MARKER.type
  );
};

export class DataStreamDecoder extends PipeableTransformStream<
  Uint8Array<ArrayBuffer>,
  AssistantStreamChunk
> {
  constructor(options: DataStreamOptions = {}) {
    const strict = options.strict ?? true;
    super((readable) => {
      const toolCallPartRegistry = createToolCallPartRegistry();
      const stepToolCallIds = new Set<string>();
      const discardedToolCallIds = new Set<string>();
      const warnedDroppedArgs = new Set<string>();
      const loggedDrops = new Set<string>();
      const logDropped = (key: string, message: string) => {
        if (loggedDrops.has(key) || loggedDrops.size >= 20) return;
        loggedDrops.add(key);
        console.error(message);
      };
      const closeOpenToolCallArgs = () => {
        toolCallPartRegistry.closeOpenArgsText();
      };
      const transform = new AssistantTransformStream<DataStreamChunk>({
        strict,
        transform(chunk, controller) {
          const { type, value } = chunk;

          const rule = Object.prototype.hasOwnProperty.call(VALUE_RULES, type)
            ? VALUE_RULES[type]
            : undefined;
          if (rule && !rule(value)) {
            const preview = framePreview(JSON.stringify(value) ?? "undefined");
            if (strict)
              throw new Error(
                `Invalid value for data-stream chunk type "${type}": ${preview}`,
              );
            logDropped(
              `value:${type}`,
              `Dropped data-stream chunk with invalid value for type "${type}": ${preview}`,
            );
            return;
          }

          switch (type) {
            case DataStreamStreamChunkType.ReasoningDelta:
              controller.appendReasoning(value);
              break;

            case DataStreamStreamChunkType.TextDelta:
              controller.appendText(value);
              break;

            case DataStreamStreamChunkType.AuiTextDelta:
              controller
                .withParentId(value.parentId)
                .appendText(value.textDelta);
              break;

            case DataStreamStreamChunkType.AuiReasoningPartStart: {
              const target = value.parentId
                ? controller.withParentId(value.parentId)
                : controller;
              // Opening through appendReasoning registers the part as the
              // current reasoning append target, so the deltas that follow
              // extend it instead of opening a second part.
              const unstable_summary = value.unstable_summary ?? undefined;
              target.appendReasoning("", {
                ...(unstable_summary !== undefined ? { unstable_summary } : {}),
              });
              break;
            }

            case DataStreamStreamChunkType.AuiReasoningDelta:
              controller
                .withParentId(value.parentId)
                .appendReasoning(value.reasoningDelta);
              break;

            case DataStreamStreamChunkType.StartToolCall: {
              const { toolCallId, toolName, providerExecuted, parentId } =
                value;
              const ctrl = parentId
                ? controller.withParentId(parentId)
                : controller;

              if (toolCallPartRegistry.tryGet(toolCallId)) {
                if (strict)
                  throw new Error(
                    `Encountered duplicate tool call id: ${toolCallId}`,
                  );
                logDropped(
                  `duplicate:${toolCallId}`,
                  `Dropped duplicate tool call start: ${toolCallId}`,
                );
                break;
              }

              toolCallPartRegistry.start(toolCallId, () =>
                ctrl.addToolCallPart({
                  toolCallId,
                  toolName,
                  ...(providerExecuted && { providerExecuted: true }),
                }),
              );
              stepToolCallIds.add(toolCallId);
              discardedToolCallIds.delete(toolCallId);
              break;
            }

            case DataStreamStreamChunkType.ToolCallArgsTextDelta: {
              const { toolCallId, argsTextDelta, isFinal } = value;
              const toolCallController =
                toolCallPartRegistry.tryGet(toolCallId);
              if (!toolCallController) {
                if (discardedToolCallIds.has(toolCallId)) break;
                if (strict)
                  throw new Error(
                    `Encountered tool call with unknown id: ${toolCallId}`,
                  );
                logDropped(
                  `args:${toolCallId}`,
                  `Dropped args delta for unknown tool call: ${toolCallId}`,
                );
                break;
              }
              if (toolCallPartRegistry.isArgsTextClosed(toolCallController)) {
                if (!warnedDroppedArgs.has(toolCallId)) {
                  warnedDroppedArgs.add(toolCallId);
                  console.warn(
                    `Dropped tool-call args delta for closed args stream: ${toolCallId}`,
                  );
                }
                break;
              }
              if (argsTextDelta.length > 0) {
                toolCallPartRegistry.appendArgsText(
                  toolCallController,
                  argsTextDelta,
                );
              }
              if (isFinal === true) {
                toolCallPartRegistry.closeArgsText(toolCallController);
              }
              break;
            }

            case DataStreamStreamChunkType.ToolCallResult: {
              const {
                toolCallId,
                artifact,
                result,
                isError,
                isPreliminary,
                modelContent,
                messages,
              } = value;
              const toolCallController =
                toolCallPartRegistry.tryGet(toolCallId);
              if (!toolCallController) {
                if (discardedToolCallIds.has(toolCallId)) break;
                if (strict)
                  throw new Error(
                    `Encountered tool call result with unknown id: ${toolCallId}`,
                  );
                logDropped(
                  `result:${toolCallId}`,
                  `Dropped result for unknown tool call: ${toolCallId}`,
                );
                break;
              }
              toolCallPartRegistry.setResponse(toolCallController, {
                artifact,
                result,
                isError,
                ...(isPreliminary ? { isPreliminary: true } : {}),
                ...(modelContent != null ? { modelContent } : {}),
                ...(messages !== undefined ? { messages } : {}),
              });
              break;
            }

            case DataStreamStreamChunkType.AuiToolCallApproval: {
              const { toolCallId, approval } = value;
              const toolCallController =
                toolCallPartRegistry.tryGet(toolCallId);
              if (!toolCallController) {
                if (discardedToolCallIds.has(toolCallId)) break;
                if (strict)
                  throw new Error(
                    `Encountered tool call approval with unknown id: ${toolCallId}`,
                  );
                logDropped(
                  `approval:${toolCallId}`,
                  `Dropped approval for unknown tool call: ${toolCallId}`,
                );
                break;
              }
              toolCallController.setApproval(approval);
              break;
            }

            case DataStreamStreamChunkType.ToolCall: {
              const { toolCallId, toolName } = value;
              const args = value.args ?? undefined;
              const existing = toolCallPartRegistry.tryGet(toolCallId);
              const toolCallController =
                existing ??
                toolCallPartRegistry.start(toolCallId, () =>
                  controller.addToolCallPart({
                    toolCallId,
                    toolName,
                  }),
                );
              if (!existing) {
                stepToolCallIds.add(toolCallId);
                discardedToolCallIds.delete(toolCallId);
              }

              if (
                args !== undefined &&
                !toolCallPartRegistry.hasArgsText(toolCallController) &&
                !toolCallPartRegistry.isArgsTextClosed(toolCallController)
              ) {
                toolCallPartRegistry.appendArgsText(
                  toolCallController,
                  JSON.stringify(args),
                );
              }
              toolCallPartRegistry.closeArgsText(toolCallController);
              break;
            }

            case DataStreamStreamChunkType.FinishMessage:
              closeOpenToolCallArgs();
              controller.enqueue({
                ...value,
                ...readFinishFields(value),
                type: "message-finish",
                path: [],
              });
              break;

            case DataStreamStreamChunkType.StartStep:
              stepToolCallIds.clear();
              controller.enqueue({
                ...value,
                type: "step-start",
                path: [],
              });
              break;

            case DataStreamStreamChunkType.FinishStep:
              closeOpenToolCallArgs();
              controller.enqueue({
                ...value,
                ...readFinishFields(value),
                isContinued: value.isContinued ?? false,
                type: "step-finish",
                path: [],
              });
              break;
            case DataStreamStreamChunkType.Data:
              if (isStepResetMarker(value)) {
                for (const toolCallId of stepToolCallIds) {
                  toolCallPartRegistry.discard(toolCallId);
                  discardedToolCallIds.add(toolCallId);
                }
                stepToolCallIds.clear();
                controller.enqueue({ type: "step-reset", path: [] });
                break;
              }
              controller.enqueue({
                type: "data",
                path: [],
                data: value,
              });
              break;

            case DataStreamStreamChunkType.Annotation:
              controller.enqueue({
                type: "annotations",
                path: [],
                annotations: value,
              });
              break;

            case DataStreamStreamChunkType.Source: {
              const { parentId, ...sourceData } = value;
              const ctrl = parentId
                ? controller.withParentId(parentId)
                : controller;
              ctrl.appendSource({
                ...sourceData,
                type: "source",
              });
              break;
            }

            case DataStreamStreamChunkType.Error: {
              // An error frame cannot say whether it ends the message, since
              // older encoders send no severity. A producer that ends one
              // closes its open args streams with a final args frame ahead of
              // the error, and the step, message and stream ends close
              // whatever is left.
              controller.enqueue(readErrorValue(value));
              break;
            }

            case DataStreamStreamChunkType.File: {
              const { parentId, ...fileData } = value;
              const ctrl = parentId
                ? controller.withParentId(parentId)
                : controller;
              ctrl.appendFile({
                ...fileData,
                type: "file",
              });
              break;
            }

            case DataStreamStreamChunkType.AuiDataPart:
              controller.appendData({
                ...value,
                type: "data",
              });
              break;

            case DataStreamStreamChunkType.AuiUpdateStateOperations:
              controller.enqueue({
                type: "update-state",
                path: [],
                operations: value,
              });
              break;

            case DataStreamStreamChunkType.ReasoningSignature:
            case DataStreamStreamChunkType.RedactedReasoning:
              // ignore these for now
              break;

            default: {
              const exhaustiveCheck: never = type;
              if (strict)
                throw new Error(`unsupported chunk type: ${exhaustiveCheck}`);
              logDropped(
                `type:${exhaustiveCheck as string}`,
                `Dropped unsupported chunk type: ${exhaustiveCheck as string}`,
              );
            }
          }
        },
        flush() {
          closeOpenToolCallArgs();
          toolCallPartRegistry.closeAll();
        },
      });

      return readable
        .pipeThrough(new TextDecoderStream())
        .pipeThrough(
          new LineDecoderStream({ maxLineLength: options.maxLineLength }),
        )
        .pipeThrough(new DataStreamChunkDecoder())
        .pipeThrough(transform);
    });
  }
}
