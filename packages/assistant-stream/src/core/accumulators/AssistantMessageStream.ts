import type { AssistantStream } from "../AssistantStream";
import type { AssistantStreamChunk } from "../AssistantStreamChunk";
import type { AssistantMessage } from "../utils/types";
import { asAsyncIterableStream } from "../../utils/AsyncIterableStream";
import { AssistantMessageAccumulator } from "./assistant-message-accumulator";

const offsetStreamPaths = (
  stream: AssistantStream,
  offset: number,
): AssistantStream => {
  if (offset === 0) return stream;
  return stream.pipeThrough(
    new TransformStream<AssistantStreamChunk, AssistantStreamChunk>({
      transform(chunk, controller) {
        if (chunk.path.length === 0) {
          controller.enqueue(chunk);
          return;
        }
        controller.enqueue({
          ...chunk,
          path: [chunk.path[0]! + offset, ...chunk.path.slice(1)],
        });
      },
    }),
  );
};

export class AssistantMessageStream {
  public readonly readable: ReadableStream<AssistantMessage>;

  constructor(readable: ReadableStream<AssistantMessage>) {
    this.readable = readable;
  }

  /**
   * Converts an assistant stream into messages. Seeded composition requires an
   * explicit path space: `relative` offsets fresh controller paths past the
   * seeded parts, while `absolute` preserves paths that already index them.
   */
  static fromAssistantStream(
    stream: AssistantStream,
    options:
      | { initialMessage?: undefined; pathSpace?: undefined }
      | {
          initialMessage: AssistantMessage;
          pathSpace: "relative" | "absolute";
        } = {},
  ) {
    if (options.initialMessage === undefined) {
      return new AssistantMessageStream(
        stream.pipeThrough(new AssistantMessageAccumulator()),
      );
    }

    const { initialMessage, pathSpace } = options;
    if (pathSpace !== "relative" && pathSpace !== "absolute") {
      throw new TypeError(
        "AssistantMessageStream.fromAssistantStream requires pathSpace when initialMessage is provided.",
      );
    }

    const initialOffset =
      pathSpace === "relative" ? initialMessage.parts.length : 0;
    return new AssistantMessageStream(
      offsetStreamPaths(stream, initialOffset).pipeThrough(
        new AssistantMessageAccumulator({ initialMessage }),
      ),
    );
  }

  /** @deprecated Experimental since 2025-01-14. Not scheduled for removal; the API may change in any release. */
  async unstable_result(): Promise<AssistantMessage> {
    let last: AssistantMessage | undefined;
    for await (const chunk of this) {
      last = chunk;
    }

    if (!last) {
      return {
        role: "assistant",
        status: { type: "complete", reason: "unknown" },
        parts: [],
        content: [],
        metadata: {
          unstable_state: null,
          unstable_data: [],
          unstable_annotations: [],
          steps: [],
          custom: {},
        },
      };
    }
    return last;
  }

  [Symbol.asyncIterator]() {
    return asAsyncIterableStream(this.readable)[Symbol.asyncIterator]();
  }

  tee(): [AssistantMessageStream, AssistantMessageStream] {
    const [readable1, readable2] = this.readable.tee();
    return [
      new AssistantMessageStream(readable1),
      new AssistantMessageStream(readable2),
    ];
  }
}
