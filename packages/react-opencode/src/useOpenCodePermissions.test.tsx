// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { provideExtras, renderHookValue } from "./__tests__/hookTestUtils";
import { useOpenCodePermissions } from "./hooks";

describe("useOpenCodePermissions", () => {
  it("projects pending permissions to an array", () => {
    const permission = { id: "p1" };
    provideExtras({ permissions: { p1: permission } });

    expect(renderHookValue(() => useOpenCodePermissions()).pending).toEqual([
      permission,
    ]);
  });

  it("falls back when no OpenCode runtime is active", () => {
    expect(renderHookValue(() => useOpenCodePermissions()).pending).toEqual([]);
  });
});
