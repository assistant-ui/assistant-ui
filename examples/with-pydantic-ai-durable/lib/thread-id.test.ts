import { describe, expect, it, vi } from "vitest";
import { createThreadId } from "./thread-id";

const fillBytes = (values: Uint8Array) => {
  values.set(Array.from({ length: 16 }, (_, index) => index));
  return values;
};

describe("createThreadId", () => {
  it("uses randomUUID when it is available", () => {
    const getRandomValues = vi.fn(fillBytes);

    expect(
      createThreadId({ randomUUID: () => "native-id", getRandomValues }),
    ).toBe("native-id");
    expect(getRandomValues).not.toHaveBeenCalled();
  });

  it("creates a version 4 UUID when randomUUID is unavailable", () => {
    expect(createThreadId({ getRandomValues: fillBytes })).toBe(
      "00010203-0405-4607-8809-0a0b0c0d0e0f",
    );
  });

  it("falls back when randomUUID throws outside a secure context", () => {
    expect(
      createThreadId({
        randomUUID: () => {
          throw new Error("randomUUID requires a secure context");
        },
        getRandomValues: fillBytes,
      }),
    ).toBe("00010203-0405-4607-8809-0a0b0c0d0e0f");
  });
});
