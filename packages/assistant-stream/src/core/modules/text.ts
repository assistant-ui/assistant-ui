import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import type { PartProviderMetadata } from "../utils/types";
import { closeIfOpen, enqueueIfOpen } from "../utils/stream/controller-guards";
import { createControllerStreamPair } from "../utils/stream/createControllerStream";

export type TextStreamController = {
  append(textDelta: string, providerMetadata?: PartProviderMetadata): void;
  close(providerMetadata?: PartProviderMetadata): void; // TODO reason? error?
};

type TextStreamOptions = {
  strict?: boolean | undefined;
};

type ChunkSink = {
  enqueue(chunk: AssistantStreamChunk): void;
  close(): void;
};

export class TextStreamControllerImpl implements TextStreamController {
  private _controller: ChunkSink;
  private _strict: boolean;
  private _isClosed = false;
  private _ignoreAppends = false;
  private _warnedDropped = false;

  constructor(controller: ChunkSink, options: TextStreamOptions = {}) {
    this._controller = controller;
    this._strict = options.strict ?? true;
  }

  append(textDelta: string, providerMetadata?: PartProviderMetadata) {
    if (this._ignoreAppends) return this;
    const chunk: AssistantStreamChunk = {
      type: "text-delta",
      path: [],
      textDelta,
      ...(providerMetadata != null && { providerMetadata }),
    };
    if (this._isClosed) {
      if (this._strict) {
        throw new TypeError("Cannot append to a closed TextStreamController");
      }
      enqueueIfOpen(this._controller, chunk, this._warnDroppedAfterClose);
      return this;
    }
    enqueueIfOpen(this._controller, chunk);
    return this;
  }

  private _warnDroppedAfterClose = (error: TypeError) => {
    if (this._warnedDropped) return;
    this._warnedDropped = true;
    console.error(`Dropped text delta for closed stream: ${String(error)}`);
  };

  close(providerMetadata?: PartProviderMetadata) {
    if (this._isClosed) return;
    this._isClosed = true;
    enqueueIfOpen(this._controller, {
      type: "part-finish",
      path: [],
      ...(providerMetadata != null && { providerMetadata }),
    });
    closeIfOpen(this._controller);
  }

  __internal_close() {
    if (this._isClosed) return;
    this._ignoreAppends = true;
    this.close();
  }

  __internal_truncate() {
    if (this._isClosed) return;
    this._ignoreAppends = true;
    this._isClosed = true;
    closeIfOpen(this._controller);
  }
}

export const createTextStreamController = (options: TextStreamOptions = {}) => {
  return createControllerStreamPair<
    AssistantStreamChunk,
    TextStreamControllerImpl
  >((controller) => new TextStreamControllerImpl(controller, options));
};

/**
 * Discards a text part without emitting `part-finish`. The truncation stays
 * off the public controller type, so internal callers reach it through this.
 */
export const truncateTextPart = (controller: TextStreamController): void => {
  (controller as TextStreamControllerImpl).__internal_truncate();
};
