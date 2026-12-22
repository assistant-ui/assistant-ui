import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import type { AssistantMessage } from "../utils/types";
import { GorpStreamAccumulator } from "../gorp/GorpStreamAccumulator";
import type { ReadonlyJSONValue } from "../../utils";
import { TimingTracker } from "./TimingTracker";
import {
  handlePartStart,
  createPartUpdater,
  withParts,
  type WarnOnce,
} from "./message-parts";
import { handleStepFinish, createStepTracker } from "./message-steps";
import {
  handleAnnotations,
  handleData,
  handleUpdateState,
  handleMessageFinish,
  handleErrorChunk,
  computeTiming,
} from "./message-metadata";

export const createInitialMessage = ({
  unstable_state = null,
}: {
  /** @deprecated Experimental since 2025-05-20. Not scheduled for removal; the API may change in any release. */
  unstable_state?: ReadonlyJSONValue;
} = {}): AssistantMessage =>
  withParts(
    {
      role: "assistant",
      status: { type: "running" },
      metadata: {
        unstable_state,
        unstable_data: [],
        unstable_annotations: [],
        steps: [],
        custom: {},
      },
    },
    [],
  );

const MAX_WARNED_KEYS = 16;

const throttleCallback = (callback: () => void) => {
  let hasScheduled = false;
  return () => {
    if (hasScheduled) return;
    hasScheduled = true;
    queueMicrotask(() => {
      hasScheduled = false;
      callback();
    });
  };
};

export class AssistantMessageAccumulator extends TransformStream<
  AssistantStreamChunk,
  AssistantMessage
> {
  constructor({
    initialMessage,
    throttle,
    onError,
    strict = true,
  }: {
    initialMessage?: AssistantMessage;
    throttle?: boolean;
    onError?: (error: string) => void;
    strict?: boolean | undefined;
  } = {}) {
    let message = initialMessage ?? createInitialMessage();
    const steps = createStepTracker(message.parts.length);
    let stateAccumulator: GorpStreamAccumulator | undefined;
    let finalOutputTokens: number | undefined;
    const tracker = new TimingTracker();
    // computeTiming walks every part, so it runs on the chunk that ends the
    // message and once on flush when chunks came after, never per chunk.
    let isTimingStale = false;
    const withTiming = (message: AssistantMessage): AssistantMessage => ({
      ...message,
      metadata: {
        ...message.metadata,
        timing: computeTiming(tracker, message, finalOutputTokens),
      },
    });
    const warnedKeys = new Set<string>();
    const warnOnce: WarnOnce = (key, warning) => {
      if (warnedKeys.has(key) || warnedKeys.size >= MAX_WARNED_KEYS) return;
      warnedKeys.add(key);
      console.warn(warning);
    };
    const updatePart = createPartUpdater(warnOnce);
    let controller:
      | TransformStreamDefaultController<AssistantMessage>
      | undefined;
    const emitChunk = throttle
      ? throttleCallback(() => {
          controller?.enqueue(message);
        })
      : () => {
          controller?.enqueue(message);
        };
    super({
      start(c) {
        controller = c;
      },
      transform(chunk) {
        tracker.recordChunk();
        if (chunk.path.length > 0 && chunk.type !== "part-start") {
          const partIndex = chunk.path[0]!;
          const mappedIndex = steps.mapPartIndex(partIndex);
          if (mappedIndex === undefined) return;
          if (mappedIndex !== partIndex) {
            chunk = { ...chunk, path: [mappedIndex, ...chunk.path.slice(1)] };
          }
        }
        const wasRunning = message.status.type === "running";
        const type = chunk.type;
        switch (type) {
          case "part-start":
            steps.recordPartStart();
            message = handlePartStart(message, chunk, warnOnce);
            if (chunk.part.type === "tool-call") {
              tracker.recordToolCallStart(chunk.part.toolCallId);
            }
            break;

          case "tool-call-args-text-finish":
          case "tool-call-approval":
          case "part-finish":
          case "result":
          case "text-delta": {
            const next = updatePart(message, chunk);
            if (type === "text-delta" && next !== message)
              tracker.recordFirstToken();
            message = next;
            break;
          }
          case "message-finish":
            finalOutputTokens = chunk.usage?.outputTokens;
            message = handleMessageFinish(message, chunk);
            break;
          case "annotations":
            message = handleAnnotations(message, chunk);
            break;
          case "data":
            message = handleData(message, chunk);
            break;
          case "step-start":
            message = steps.start(message, chunk);
            break;
          case "step-finish":
            message = handleStepFinish(message, chunk);
            break;
          case "step-reset":
            message = steps.reset(message);
            break;
          case "error":
            message = handleErrorChunk(message, chunk);
            onError?.(chunk.error);
            break;
          case "update-state":
            stateAccumulator ??= new GorpStreamAccumulator(
              message.metadata.unstable_state,
              { strict, streamed: true },
            );
            message = handleUpdateState(message, chunk, stateAccumulator);
            break;
          default: {
            const unhandledType: never = type;
            throw new Error(`Unsupported chunk type: ${unhandledType}`);
          }
        }

        if (message.status.type !== "running") {
          if (wasRunning) {
            message = withTiming(message);
          } else {
            isTimingStale = true;
          }
        }

        emitChunk();
      },
      flush(controller) {
        if (message.status?.type === "running") {
          const requiresAction =
            message.parts?.some(
              (part) =>
                part.type === "tool-call" &&
                (part.state === "call" || part.state === "partial-call") &&
                (part.result === undefined || part.isPreliminary),
            ) ?? false;
          message = handleMessageFinish(message, {
            type: "message-finish",
            path: [],
            finishReason: requiresAction ? "tool-calls" : "unknown",
            usage: {
              inputTokens: 0,
              outputTokens: 0,
            },
          });
          isTimingStale = true;
        }

        if (isTimingStale) {
          message = withTiming(message);
          controller.enqueue(message);
        }
      },
    });
  }
}
