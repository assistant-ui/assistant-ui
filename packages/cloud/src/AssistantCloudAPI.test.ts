import { describe, expect, it } from "vitest";
import { CloudAPIError } from "./AssistantCloudAPI";

class OtherCopyCloudAPIError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = "CloudAPIError";
  }
}

describe("CloudAPIError instanceof", () => {
  it("matches its own errors", () => {
    expect(new CloudAPIError("Refused", 404)).toBeInstanceOf(CloudAPIError);
  });

  it("matches a CloudAPIError from another assistant-cloud copy", () => {
    expect(new OtherCopyCloudAPIError("Refused", 404)).toBeInstanceOf(
      CloudAPIError,
    );
  });

  it.each([
    ["a plain Error", new Error("Refused")],
    [
      "an error named CloudAPIError without a status",
      Object.assign(new Error("Refused"), { name: "CloudAPIError" }),
    ],
    [
      "an error with a status and another name",
      Object.assign(new TypeError("Refused"), { status: 404 }),
    ],
    [
      "a plain object shaped like one",
      { name: "CloudAPIError", status: 404, message: "Refused" },
    ],
    ["null", null],
  ])("does not match %s", (_label, value) => {
    expect(value instanceof CloudAPIError).toBe(false);
  });
});
