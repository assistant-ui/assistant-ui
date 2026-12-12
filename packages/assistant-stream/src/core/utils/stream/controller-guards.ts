import type { AssistantStreamChunk } from "../../AssistantStreamChunk";

// A controller throws TypeError once its stream is closed or cancelled; that
// is the only portable signal a producer gets that the consumer went away.
const isClosedControllerError = (error: unknown): error is TypeError =>
  error instanceof TypeError;

export const enqueueIfOpen = (
  controller: { enqueue(chunk: AssistantStreamChunk): void },
  chunk: AssistantStreamChunk,
  onDrop?: (error: TypeError) => void,
) => {
  try {
    controller.enqueue(chunk);
    return true;
  } catch (error) {
    if (!isClosedControllerError(error)) throw error;
    onDrop?.(error);
    return false;
  }
};

export const closeIfOpen = (controller: { close(): void }) => {
  try {
    controller.close();
  } catch (error) {
    if (!isClosedControllerError(error)) throw error;
  }
};
