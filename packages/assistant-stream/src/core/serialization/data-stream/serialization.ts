import {
  framePreview,
  parseFrameJson,
} from "../../../utils/json/parse-frame-json";
import { assertJsonDepth } from "../../../utils/json/json-depth";
import type { DataStreamChunk, DataStreamStreamChunkType } from "./chunk-types";

export class DataStreamChunkEncoder extends TransformStream<
  DataStreamChunk,
  string
> {
  constructor() {
    super({
      transform: (chunk, controller) => {
        controller.enqueue(`${chunk.type}:${JSON.stringify(chunk.value)}\n`);
      },
    });
  }
}

export class DataStreamChunkDecoder extends TransformStream<
  string,
  DataStreamChunk
> {
  constructor() {
    super({
      transform: (chunk, controller) => {
        const index = chunk.indexOf(":");
        if (index === -1) {
          // Blank lines are benign data-stream framing (keepalive newlines,
          // replay-buffer separators emitted on resume/reconnect).
          if (chunk.trim().length === 0) return;
          console.warn(
            `Dropped invalid data-stream chunk: ${framePreview(chunk)}`,
          );
          return;
        }
        let value;
        try {
          value = parseFrameJson(chunk.slice(index + 1));
        } catch {
          console.warn(
            `Dropped invalid data-stream chunk: ${framePreview(chunk)}`,
          );
          return;
        }
        assertJsonDepth(value);
        controller.enqueue({
          type: chunk.slice(0, index) as DataStreamStreamChunkType,
          value,
        });
      },
    });
  }
}
