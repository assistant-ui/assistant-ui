// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { provideExtras, renderHookValue } from "./__tests__/hookTestUtils";
import { useOpenCodeQuestions } from "./hooks";

describe("useOpenCodeQuestions", () => {
  it("projects pending questions to an array", () => {
    const question = { id: "q1" };
    provideExtras({ questions: { q1: question } });

    expect(renderHookValue(() => useOpenCodeQuestions())).toEqual([question]);
  });

  it("falls back when no OpenCode runtime is active", () => {
    expect(renderHookValue(() => useOpenCodeQuestions())).toEqual([]);
  });
});
