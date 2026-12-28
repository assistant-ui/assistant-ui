import type { AssistantStreamChunk } from "../../AssistantStreamChunk";
import { Counter } from "../Counter";

export type PartIndexReference = {
  value: number | undefined;
  promise: Promise<number>;
};

export class PathAppendEncoder extends TransformStream<
  AssistantStreamChunk,
  AssistantStreamChunk
> {
  constructor(idx: PartIndexReference) {
    super({
      transform(chunk, controller) {
        const append = (partIndex: number) =>
          controller.enqueue({
            ...chunk,
            path: [partIndex, ...chunk.path],
          });

        if (idx.value !== undefined) return append(idx.value);
        return idx.promise.then(append);
      },
    });
  }
}

export const createPathMergeMapper = (
  nextPartIndex: () => number,
): ((chunk: AssistantStreamChunk) => AssistantStreamChunk) => {
  const innerCounter = new Counter();
  const mapping = new Map<number, number>();

  return (chunk) => {
    if (chunk.type === "part-start" && chunk.path.length === 0) {
      mapping.set(innerCounter.up(), nextPartIndex());
    }

    const [idx, ...path] = chunk.path;
    if (idx === undefined) return chunk;

    const mappedIdx = mapping.get(idx);
    if (mappedIdx === undefined) throw new Error("Path not found");

    return {
      ...chunk,
      path: [mappedIdx, ...path],
    };
  };
};
