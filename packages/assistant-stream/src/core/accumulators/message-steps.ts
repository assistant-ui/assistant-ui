import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import { generateId } from "../utils/generateId";
import type { AssistantMessage } from "../utils/types";
import { withParts } from "./message-parts";

export const handleStepFinish = (
  message: AssistantMessage,
  chunk: AssistantStreamChunk & { type: "step-finish" },
): AssistantMessage => {
  const steps = message.metadata.steps.slice();
  const lastIndex = steps.length - 1;

  if (steps.length > 0 && steps[lastIndex]?.state === "started") {
    steps[lastIndex] = {
      ...steps[lastIndex],
      state: "finished",
      finishReason: chunk.finishReason,
      usage: chunk.usage,
      isContinued: chunk.isContinued,
    };
  } else {
    steps.push({
      state: "finished",
      messageId: generateId(),
      finishReason: chunk.finishReason,
      usage: chunk.usage,
      isContinued: chunk.isContinued,
    });
  }

  return {
    ...message,
    metadata: {
      ...message.metadata,
      steps,
    },
  };
};

const discardStartedStep = (message: AssistantMessage): AssistantMessage => {
  const steps = message.metadata.steps.slice();
  if (steps.at(-1)?.state !== "started") return message;
  steps.pop();
  return {
    ...message,
    metadata: {
      ...message.metadata,
      steps,
    },
  };
};

export const createStepTracker = (initialOffset: number) => {
  // Chunk paths include the initial parts and keep their absolute indices across resets.
  let nextStreamPart = initialOffset;
  let stepStart = initialOffset;
  const discarded: { start: number; end: number }[] = [];
  const mapPartIndex = (partIndex: number): number | undefined => {
    let discardedBefore = 0;
    for (const { start, end } of discarded) {
      if (partIndex < start) break;
      if (partIndex < end) return undefined;
      discardedBefore += end - start;
    }
    return partIndex - discardedBefore;
  };

  return {
    mapPartIndex,
    recordPartStart() {
      nextStreamPart++;
    },
    start(
      message: AssistantMessage,
      chunk: AssistantStreamChunk & { type: "step-start" },
    ): AssistantMessage {
      stepStart = nextStreamPart;
      return {
        ...message,
        metadata: {
          ...message.metadata,
          steps: [
            ...message.metadata.steps,
            { state: "started", messageId: chunk.messageId },
          ],
        },
      };
    },
    reset(message: AssistantMessage): AssistantMessage {
      message = discardStartedStep(message);
      const keep = mapPartIndex(stepStart);
      if (nextStreamPart > stepStart) {
        const last = discarded.at(-1);
        if (last !== undefined && last.end === stepStart) {
          last.end = nextStreamPart;
        } else {
          discarded.push({ start: stepStart, end: nextStreamPart });
        }
      }
      if (keep !== undefined && keep < message.parts.length) {
        message = withParts(message, message.parts.slice(0, keep));
      }
      stepStart = nextStreamPart;
      return message;
    },
  };
};
