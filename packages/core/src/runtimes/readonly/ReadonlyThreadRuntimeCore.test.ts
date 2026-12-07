import { describe, expect, it } from "vitest";
import { ReadonlyThreadRuntimeCore } from "./ReadonlyThreadRuntimeCore";

describe("ReadonlyThreadRuntimeCore", () => {
  it("keeps message-scoped speech stops inert", () => {
    const thread = new ReadonlyThreadRuntimeCore();

    expect(() => thread.stopSpeaking("message-id")).not.toThrow();
  });
});
