// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { provideExtras, renderHookValue } from "./__tests__/hookTestUtils";
import { EMPTY_OPENCODE_THREAD_STATE } from "./openCodeThreadState";
import { useOpenCodeThreadState } from "./hooks";

describe("useOpenCodeThreadState", () => {
  it("reads thread state from the runtime extras", () => {
    const state = { ...EMPTY_OPENCODE_THREAD_STATE, sessionId: "s1" };
    provideExtras({ state });

    expect(renderHookValue(() => useOpenCodeThreadState())).toBe(state);
    expect(
      renderHookValue(() => useOpenCodeThreadState((s) => s.sessionId)),
    ).toBe("s1");
  });

  it("falls back when no OpenCode runtime is active", () => {
    expect(renderHookValue(() => useOpenCodeThreadState())).toBe(
      EMPTY_OPENCODE_THREAD_STATE,
    );
  });
});
