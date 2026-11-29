import { describe, expect, it } from "vitest";
import { expectedPageStatus, MISSING_PAGE } from "./production-routes.mts";

describe("expectedPageStatus", () => {
  it("expects a flagged page to be missing while its flag is off", () => {
    expect(expectedPageStatus("/learn", { "/learn": false })).toBe(404);
  });

  it("expects a flagged page to render while its flag is on", () => {
    expect(expectedPageStatus("/learn", { "/learn": true })).toBe(200);
  });

  it("expects the missing-page probe to be missing", () => {
    expect(expectedPageStatus(MISSING_PAGE, {})).toBe(404);
  });

  it("expects every other page to render", () => {
    expect(expectedPageStatus("/docs", { "/learn": false })).toBe(200);
  });
});
