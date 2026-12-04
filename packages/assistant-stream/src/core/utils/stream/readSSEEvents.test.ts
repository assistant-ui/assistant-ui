import { describe, expect, it, vi } from "vitest";
import { readSSEEvents } from "./readSSEEvents";

describe("readSSEEvents", () => {
  it("cancels the body and releases the lock on early break", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode("data: first\n\ndata: second\n\n"),
        );
      },
      cancel,
    });

    for await (const event of readSSEEvents(body)) {
      expect(event).toEqual({ data: "first" });
      break;
    }
    expect(cancel).toHaveBeenCalledOnce();
    expect(body.locked).toBe(false);
  });

  it("propagates the read error and releases the lock", async () => {
    const failure = new Error("connection lost");
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(failure);
      },
    });

    await expect(readSSEEvents(body).next()).rejects.toBe(failure);
    expect(body.locked).toBe(false);
  });

  it.each([
    ["\uFEFF", ["🍊", "end"]],
    ["\uFEFF\uFEFF", ["end"]],
  ] as const)(
    "strips one leading BOM and decodes byte-split UTF-8 (%j)",
    async (prefix, expected) => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          for (const byte of new TextEncoder().encode(
            `${prefix}data: 🍊\n\ndata: end\n\n`,
          )) {
            controller.enqueue(Uint8Array.of(byte));
          }
          controller.close();
        },
      });

      const data = [];
      for await (const event of readSSEEvents(body)) data.push(event.data);
      expect(data).toEqual(expected);
      expect(body.locked).toBe(false);
    },
  );
});
