import { describe, expect, it } from "vitest";
import { isSupersededException, SUPERSEDED, supersede } from "./superseded";

describe("superseded searches", () => {
  it("aborts with a named reason", () => {
    const controller = new AbortController();
    supersede(controller);
    expect(controller.signal.reason).toBeInstanceOf(DOMException);
    expect(controller.signal.reason.name).toBe("AbortError");
    expect(controller.signal.reason.message).toBe(SUPERSEDED);
  });

  it("recognizes only its own exception", () => {
    expect(
      isSupersededException({
        $exception_list: [
          { type: "DOMException", value: `AbortError: ${SUPERSEDED}` },
        ],
      }),
    ).toBe(true);
    expect(
      isSupersededException({
        $exception_list: [
          { type: "AbortError", value: "signal is aborted without reason" },
        ],
      }),
    ).toBe(false);
    expect(
      isSupersededException({
        $exception_list: [
          { type: "Error", value: `Request failed: ${SUPERSEDED}` },
        ],
      }),
    ).toBe(false);
    expect(
      isSupersededException({
        $exception_list: [
          { type: "TypeError", value: "Failed to fetch" },
          { type: "DOMException", value: `AbortError: ${SUPERSEDED}` },
        ],
      }),
    ).toBe(false);
    expect(
      isSupersededException({
        $exception_list: [{ type: "Error", value: SUPERSEDED }],
      }),
    ).toBe(false);
    expect(
      isSupersededException({
        $exception_list: [
          { type: "Error", value: `AbortError: ${SUPERSEDED}` },
        ],
      }),
    ).toBe(false);
    expect(isSupersededException({})).toBe(false);
    expect(isSupersededException(undefined)).toBe(false);
  });
});
