// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { provideExtras, renderHookValue } from "./__tests__/hookTestUtils";
import { useOpenCodeSession } from "./hooks";

describe("useOpenCodeSession", () => {
  it("reads the session from the runtime extras", () => {
    const session = { id: "s1" };
    provideExtras({ session });

    expect(renderHookValue(() => useOpenCodeSession())).toBe(session);
  });

  it("falls back when no OpenCode runtime is active", () => {
    expect(renderHookValue(() => useOpenCodeSession())).toBeNull();
  });
});
