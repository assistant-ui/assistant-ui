import sjson from "secure-json-parse";
import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import {
  type AssistantMetaStreamChunk,
  AssistantMetaTransformStream,
} from "../utils/stream/AssistantMetaTransformStream";
import { PipeableTransformStream } from "../utils/stream/PipeableTransformStream";
import { enqueueIfOpen } from "../utils/stream/controller-guards";
import type {
  ReadonlyJSONObject,
  ReadonlyJSONValue,
} from "../../utils/json/json-value";
import { ToolResponse } from "./ToolResponse";
import { withPromiseOrValue } from "../utils/withPromiseOrValue";
import { ToolCallReaderImpl } from "./ToolCallReader";
import type { ToolCallReader } from "./tool-types";
import type { InternalToolExecutionOptions } from "./internal-tool-execution-options";

const TOOL_EXECUTION_ID = Symbol.for("assistant-stream.tool-execution-id");

type ToolCallback = (toolCall: {
  toolCallId: string;
  toolName: string;
  args: ReadonlyJSONObject;
}) =>
  | Promise<ToolResponse<ReadonlyJSONValue>>
  | ToolResponse<ReadonlyJSONValue>
  | undefined;

type ToolStreamCallback = <
  TArgs extends ReadonlyJSONObject = ReadonlyJSONObject,
  TResult extends ReadonlyJSONValue = ReadonlyJSONValue,
>(toolCall: {
  reader: ToolCallReader<TArgs, TResult>;
  toolCallId: string;
  toolName: string;
}) => void;

type ToolExecutionOptions = {
  execute: ToolCallback;
  streamCall: ToolStreamCallback;
  onExecutionStart?:
    | ((toolCallId: string, toolName: string) => void)
    | undefined;
  onExecutionEnd?: ((toolCallId: string, toolName: string) => void) | undefined;
};

const invokeExecutionCallback = (
  name: "onExecutionStart" | "onExecutionEnd",
  callback:
    | ((
        toolCallId: string,
        toolName: string,
        executionId: symbol,
        resultEnqueued: boolean,
      ) => void)
    | undefined,
  toolCallId: string,
  toolName: string,
  executionId: symbol,
  resultEnqueued?: boolean,
) => {
  try {
    const result: unknown = callback?.(
      toolCallId,
      toolName,
      executionId,
      resultEnqueued as boolean,
    );
    void Promise.resolve(result).catch((error) => {
      console.error(
        `[assistant-stream] ${name} callback threw an error`,
        error,
      );
    });
  } catch (error) {
    console.error(`[assistant-stream] ${name} callback threw an error`, error);
  }
};

const pathKey = (path: readonly number[]) => path.join(",");

const withExecutionId = <T extends object>(
  chunk: T,
  executionId: symbol,
): T => {
  const result = { ...chunk };
  Object.defineProperty(result, TOOL_EXECUTION_ID, {
    value: executionId,
    enumerable: true,
  });
  return result;
};

export class ToolExecutionStream extends PipeableTransformStream<
  AssistantStreamChunk,
  AssistantStreamChunk
> {
  constructor(options: ToolExecutionOptions) {
    const internalOptions: InternalToolExecutionOptions = options;
    const toolCallPromises = new Map<symbol, PromiseLike<void>>();
    const toolCallControllers = new Map<
      symbol,
      ToolCallReaderImpl<ReadonlyJSONObject, ReadonlyJSONValue>
    >();
    const toolCallIdsWithBackendResult = new Set<symbol>();
    const toolCallIdsWithApproval = new Set<symbol>();
    // Calls the backend runs and answers itself. Their frontend `execute`
    // never runs, whether or not the backend's result arrives in this stream.
    const providerExecutedIds = new Set<symbol>();
    const executionIdsByPath = new Map<string, symbol>();
    // Calls whose part ended without a response. A backend can end a call before
    // its result is ready, and send the result later. Only the resolver is kept:
    // it holds a reader in memory only while a `streamCall` awaits the response.
    const unansweredCalls = new Map<
      string,
      (response: ToolResponse<ReadonlyJSONValue>) => void
    >();
    const pendingExecutions = new Map<symbol, () => void>();
    const heldPartFinishes = new Map<
      symbol,
      AssistantMetaStreamChunk & { type: "part-finish" }
    >();
    // Steps of merged streams overlap, and a step boundary carries nothing
    // that names its step, so calls stay held for as long as any step is open.
    let openStepCount = 0;
    // Calls that were open when the response failed or was aborted. A call the
    // provider starts afterwards is a retry and runs as usual.
    const failedExecutionIds = new Set<symbol>();
    let nextPartIndex = 0;
    let stepStartIndex = 0;
    const currentStepExecutions = new Map<symbol, string>();

    const forgetExecution = (executionId: symbol, path: string) => {
      toolCallPromises.delete(executionId);
      toolCallControllers.delete(executionId);
      toolCallIdsWithBackendResult.delete(executionId);
      toolCallIdsWithApproval.delete(executionId);
      providerExecutedIds.delete(executionId);
      failedExecutionIds.delete(executionId);
      executionIdsByPath.delete(path);
      currentStepExecutions.delete(executionId);
    };

    const finishPart = (
      chunk: AssistantMetaStreamChunk & { type: "part-finish" },
      executionId: symbol | undefined,
      controller: TransformStreamDefaultController<AssistantStreamChunk>,
    ) => {
      const toolCallPromise = executionId
        ? toolCallPromises.get(executionId)
        : undefined;
      const cleanup = () => {
        if (!executionId) return;
        const path = pathKey(chunk.path);
        const reader = toolCallControllers.get(executionId);
        if (reader && !reader.hasResponse)
          unansweredCalls.set(path, reader.resolve);
        forgetExecution(executionId, path);
      };
      if (toolCallPromise) {
        toolCallPromise.then(() => {
          if (!toolCallControllers.has(executionId!)) return;
          cleanup();
          enqueueIfOpen(controller, chunk);
        });
      } else {
        cleanup();
        controller.enqueue(chunk);
      }
    };

    // A provider can gate a call it streamed until the step that carries it
    // ends, so execution waits for that boundary and is dropped once the call
    // has an approval or a backend result.
    const runPendingExecutions = (
      controller: TransformStreamDefaultController<AssistantStreamChunk>,
    ) => {
      for (const [executionId, execute] of [...pendingExecutions]) {
        pendingExecutions.delete(executionId);
        if (
          !toolCallIdsWithApproval.has(executionId) &&
          !toolCallIdsWithBackendResult.has(executionId)
        ) {
          execute();
        }
        const partFinish = heldPartFinishes.get(executionId);
        if (partFinish) {
          heldPartFinishes.delete(executionId);
          finishPart(partFinish, executionId, controller);
        }
      }
    };

    // A failed or aborted response closes every open step before the provider
    // could gate or answer its calls. Held calls are dropped rather than run,
    // and so is an open call whose args end later.
    const failOpenSteps = (
      controller: TransformStreamDefaultController<AssistantStreamChunk>,
    ) => {
      openStepCount = 0;
      for (const executionId of toolCallControllers.keys()) {
        failedExecutionIds.add(executionId);
      }
      pendingExecutions.clear();
      for (const [executionId, partFinish] of heldPartFinishes) {
        finishPart(partFinish, executionId, controller);
      }
      heldPartFinishes.clear();
    };

    super((readable) => {
      const transform = new TransformStream<
        AssistantMetaStreamChunk,
        AssistantStreamChunk
      >({
        async transform(chunk, controller) {
          const executionId = executionIdsByPath.get(pathKey(chunk.path));

          if (chunk.type === "step-start") {
            openStepCount += 1;
            currentStepExecutions.clear();
            stepStartIndex = nextPartIndex;
          }
          // An error of severity warning or info leaves the message running. A
          // message finishing as `other` is a server abort. A step finishing as
          // `other` is not a failure: decoders report every finish reason they
          // do not recognize that way.
          const isFailure =
            (chunk.type === "error" &&
              chunk.severity !== "warning" &&
              chunk.severity !== "info") ||
            ((chunk.type === "step-finish" ||
              chunk.type === "message-finish") &&
              chunk.finishReason === "error") ||
            (chunk.type === "message-finish" && chunk.finishReason === "other");
          // Held calls are released only when the last open step finishes: a
          // merged stream's `message-finish` can arrive while a step of another
          // stream is still open. Calls of a step that never finishes are
          // released by `flush`.
          if (isFailure) {
            failOpenSteps(controller);
          } else if (chunk.type === "step-finish" && openStepCount > 0) {
            openStepCount -= 1;
            if (openStepCount === 0) runPendingExecutions(controller);
          }

          // forward everything
          if (chunk.type !== "part-finish" || chunk.meta.type !== "tool-call") {
            controller.enqueue(
              executionId ? withExecutionId(chunk, executionId) : chunk,
            );
          }

          const type = chunk.type;

          switch (type) {
            case "part-start": {
              const partIndex = nextPartIndex;
              nextPartIndex += 1;
              if (chunk.part.type === "tool-call") {
                const reader = new ToolCallReaderImpl<
                  ReadonlyJSONObject,
                  ReadonlyJSONValue
                >();
                const executionId = Symbol();
                executionIdsByPath.set(String(partIndex), executionId);
                currentStepExecutions.set(executionId, String(partIndex));
                toolCallControllers.set(executionId, reader);
                if (chunk.part.providerExecuted)
                  providerExecutedIds.add(executionId);

                const streamCallResult = internalOptions.streamCall({
                  reader,
                  toolCallId: chunk.part.toolCallId,
                  toolName: chunk.part.toolName,
                  executionId,
                });
                if (streamCallResult) {
                  void Promise.resolve(streamCallResult).catch((error) => {
                    console.error(
                      "[assistant-stream] streamCall callback threw an error",
                      error,
                    );
                  });
                }
              }
              break;
            }
            case "text-delta": {
              if (chunk.meta.type === "tool-call") {
                const executionId = executionIdsByPath.get(pathKey(chunk.path));

                const controller = executionId
                  ? toolCallControllers.get(executionId)
                  : undefined;
                if (!controller)
                  throw new Error("No controller found for tool call");
                // Awaited so the writer lock is released (and argsText updated)
                // before the next chunk acquires the writer.
                await controller.appendArgsTextDelta(chunk.textDelta);
              }
              break;
            }
            case "result": {
              if (chunk.meta.type !== "tool-call") break;

              if (executionId) toolCallIdsWithBackendResult.add(executionId);
              if (chunk.isPreliminary) break;
              const response = new ToolResponse({
                result: chunk.result,
                artifact: chunk.artifact,
                isError: chunk.isError,
                modelContent: chunk.modelContent,
                messages: chunk.messages,
              });
              if (executionId) {
                toolCallControllers.get(executionId)?.setResponse(response);
              } else {
                // The part ended. If the call already had a response, only the
                // message takes this one, which was forwarded above.
                const path = pathKey(chunk.path);
                unansweredCalls.get(path)?.(response);
                unansweredCalls.delete(path);
              }
              break;
            }
            case "tool-call-args-text-finish": {
              if (chunk.meta.type !== "tool-call") break;

              const { toolCallId, toolName } = chunk.meta;
              const executionId = executionIdsByPath.get(pathKey(chunk.path));
              const streamController = executionId
                ? toolCallControllers.get(executionId)
                : undefined;
              if (!streamController)
                throw new Error("No controller found for tool call");

              // Args fully streamed: close the reader so awaited absent fields
              // resolve. Awaited so the close settles before the writer is reused.
              await streamController.finishArgsText();

              // A backend result is authoritative. Closing the args stream still
              // emits this finish chunk, but must not parse stale/incomplete args,
              // execute the frontend tool, or enqueue a second result.
              if (toolCallIdsWithBackendResult.has(executionId!)) break;
              if (toolCallIdsWithApproval.has(executionId!)) break;
              if (providerExecutedIds.has(executionId!)) break;
              if (failedExecutionIds.has(executionId!)) break;

              const execute = () => {
                let isExecuting = false;
                const promise = withPromiseOrValue(
                  () => {
                    let args: ReadonlyJSONObject;
                    try {
                      args = sjson.parse(
                        streamController.getArgsText(),
                      ) as ReadonlyJSONObject;
                    } catch (e) {
                      throw new Error(
                        `Function parameter parsing failed. ${JSON.stringify((e as Error).message)}`,
                      );
                    }

                    const executeResult = internalOptions.execute({
                      toolCallId,
                      toolName,
                      args,
                      executionId: executionId!,
                    });

                    // Only mark as executing if the tool has frontend execution
                    if (executeResult !== undefined) {
                      isExecuting = true;
                      invokeExecutionCallback(
                        "onExecutionStart",
                        internalOptions.onExecutionStart,
                        toolCallId,
                        toolName,
                        executionId!,
                      );
                    }

                    return executeResult;
                  },
                  (c) => {
                    let resultEnqueued = false;
                    try {
                      if (
                        toolCallControllers.has(executionId!) &&
                        c !== undefined
                      ) {
                        const result = new ToolResponse({
                          artifact: c.artifact,
                          result: c.result,
                          isError: c.isError,
                          messages: c.messages,
                          modelContent: c.modelContent,
                        });
                        streamController.setResponse(result);
                        resultEnqueued = enqueueIfOpen(
                          controller,
                          withExecutionId(
                            {
                              type: "result",
                              path: chunk.path,
                              ...result,
                            },
                            executionId!,
                          ),
                        );
                      }
                    } finally {
                      if (isExecuting) {
                        invokeExecutionCallback(
                          "onExecutionEnd",
                          internalOptions.onExecutionEnd,
                          toolCallId,
                          toolName,
                          executionId!,
                          resultEnqueued,
                        );
                      }
                    }
                  },
                  (e) => {
                    let resultEnqueued = false;
                    try {
                      if (toolCallControllers.has(executionId!)) {
                        const result = new ToolResponse({
                          result: String(e),
                          isError: true,
                        });

                        streamController.setResponse(result);
                        resultEnqueued = enqueueIfOpen(
                          controller,
                          withExecutionId(
                            {
                              type: "result",
                              path: chunk.path,
                              ...result,
                            },
                            executionId!,
                          ),
                        );
                      }
                    } finally {
                      if (isExecuting) {
                        invokeExecutionCallback(
                          "onExecutionEnd",
                          internalOptions.onExecutionEnd,
                          toolCallId,
                          toolName,
                          executionId!,
                          resultEnqueued,
                        );
                      }
                    }
                  },
                );
                if (promise) {
                  toolCallPromises.set(executionId!, promise);
                }
              };
              if (openStepCount > 0)
                pendingExecutions.set(executionId!, execute);
              else execute();
              break;
            }

            case "tool-call-approval": {
              if (chunk.meta.type !== "tool-call" || !executionId) break;
              toolCallIdsWithApproval.add(executionId);
              break;
            }

            case "step-reset": {
              for (const [executionId, path] of currentStepExecutions) {
                pendingExecutions.delete(executionId);
                heldPartFinishes.delete(executionId);
                forgetExecution(executionId, path);
              }
              while (stepStartIndex < nextPartIndex)
                unansweredCalls.delete(String(stepStartIndex++));
              break;
            }

            case "part-finish": {
              if (chunk.meta.type !== "tool-call") break;

              if (executionId && pendingExecutions.has(executionId)) {
                heldPartFinishes.set(executionId, chunk);
                break;
              }
              finishPart(chunk, executionId, controller);
            }
          }
        },
        async flush(controller) {
          runPendingExecutions(controller);
          await Promise.all(toolCallPromises.values());
        },
      });

      return readable
        .pipeThrough(new AssistantMetaTransformStream())
        .pipeThrough(transform);
    });
  }
}
