import { describe, expect, it, vi } from "vitest";
import { createRandomId } from "./random-id";

const fillSequence = (values: Uint8Array) => {
  values.set(Array.from({ length: 16 }, (_, index) => index));
  return values;
};

describe("createRandomId", () => {
  it("uses randomUUID when it is available", () => {
    const getRandomValues = vi.fn(fillSequence);

    expect(
      createRandomId({ randomUUID: () => "native-id", getRandomValues }),
    ).toBe("native-id");
    expect(getRandomValues).not.toHaveBeenCalled();
  });

  it("creates an RFC 4122 version 4 UUID when randomUUID is unavailable", () => {
    expect(createRandomId({ getRandomValues: fillSequence })).toBe(
      "00010203-0405-4607-8809-0a0b0c0d0e0f",
    );
    expect(
      createRandomId({ getRandomValues: (values) => values.fill(0xff) }),
    ).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
  });

  it("falls back when randomUUID throws outside a secure context", () => {
    expect(
      createRandomId({
        randomUUID: () => {
          throw new Error("randomUUID requires a secure context");
        },
        getRandomValues: fillSequence,
      }),
    ).toBe("00010203-0405-4607-8809-0a0b0c0d0e0f");
  });
});
