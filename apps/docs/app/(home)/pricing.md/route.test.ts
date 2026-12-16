import { describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET", () => {
  it("returns pricing markdown", async () => {
    const response = await GET();
    const body = await response.text();
    expect(body).toContain("## The library");
    expect(body).toMatch(/## assistant-cloud[\s\S]+Price: .+[\s\S]+URL: .+/);

    expect(response.headers.get("Content-Type")).toBe(
      "text/markdown; charset=utf-8",
    );
  });
});
