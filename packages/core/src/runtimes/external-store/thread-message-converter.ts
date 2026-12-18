import type { ThreadMessage } from "../../types/message";

export type ConverterCallback<TIn> = (
  cache: ThreadMessage | undefined,
  message: TIn,
  idx: number,
) => ThreadMessage;

// `WeakMap.set` throws when the key is a primitive.
export const isWeakKey = (value: unknown) =>
  (typeof value === "object" && value !== null) || typeof value === "function";

export class ThreadMessageConverter {
  private readonly cache = new WeakMap<WeakKey, ThreadMessage>();

  convertMessages<TIn extends WeakKey>(
    messages: readonly TIn[],
    converter: ConverterCallback<TIn>,
  ): ThreadMessage[] {
    return messages.map((m, idx) => {
      // `TIn extends WeakKey` binds the compiler, not the host's data. A
      // primitive message cannot be cached, so it is converted afresh each time.
      if (!isWeakKey(m)) return converter(undefined, m, idx);
      const cached = this.cache.get(m);
      const newMessage = converter(cached, m, idx);
      this.cache.set(m, newMessage);
      return newMessage;
    });
  }
}
