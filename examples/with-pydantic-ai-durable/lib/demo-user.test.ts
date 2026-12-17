// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { demoUserHeaders } from "./demo-user";

afterEach(() => {
  window.localStorage.clear();
});

describe("demoUserHeaders", () => {
  it("creates and reuses a persistent X-User-Id header", () => {
    const first = demoUserHeaders();
    const second = demoUserHeaders();

    expect(first["X-User-Id"]).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
    expect(second).toEqual(first);
  });
});
