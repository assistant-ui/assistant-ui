import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import {
  createAssistantStream,
  createAssistantStreamController,
} from "./assistant-stream";
import type { TextStreamController } from "./text";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TextStreamController", () => {
  it("does not require internal truncation on the public interface", () => {
    expectTypeOf<
      Pick<TextStreamController, "append" | "close">
    >().toExtend<TextStreamController>();
  });

  it("throws when appending after close", async () => {
    const [stream, controller] = createAssistantStreamController();
    const part = controller.addTextPart();
    part.close();
    expect(() => part.append("late")).toThrow(TypeError);
    controller.close();
    await stream.pipeTo(new WritableStream());
  });

  it("drops appends after close with strict: false", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const [stream, controller] = createAssistantStreamController({
      strict: false,
    });
    const part = controller.addTextPart();
    part.close();
    expect(() => part.append("late")).not.toThrow();
    part.append("later");
    controller.close();
    const reader = stream.getReader();
    expect((await reader.read()).value?.type).toBe("part-start");
    expect((await reader.read()).value?.type).toBe("part-finish");
    expect((await reader.read()).done).toBe(true);
    expect(error).toHaveBeenCalledOnce();
  });
});

describe("TextStreamController after consumer cancel", () => {
  it.each([true, false])(
    "silently drops appends and allows close with strict: %s",
    async (strict) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const [stream, controller] = createAssistantStreamController({ strict });
      const part = controller.addTextPart();
      await stream.cancel();
      expect(() => part.append("late")).not.toThrow();
      expect(() => part.close()).not.toThrow();
      expect(error).not.toHaveBeenCalled();
      controller.close();
    },
  );

  it("drops appends on a text part silently after the reader cancels", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    let part!: TextStreamController;
    const stream = createAssistantStream((controller) => {
      part = controller.addTextPart();
      part.append("hello");
    });
    const reader = stream.getReader();
    await reader.read();
    await reader.cancel("consumer stopped");
    expect(() => part.append("late")).not.toThrow();
    expect(error).not.toHaveBeenCalled();
  });

  it("closes a text part without throwing after the reader cancels", async () => {
    let part!: TextStreamController;
    const stream = createAssistantStream((controller) => {
      part = controller.addTextPart();
      part.append("hello");
    });
    const reader = stream.getReader();
    await reader.read();
    await reader.cancel("consumer stopped");
    expect(() => part.close()).not.toThrow();
  });
});
