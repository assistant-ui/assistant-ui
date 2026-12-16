import { describe, expect, it } from "vitest";
import { expectMarkdownHeaders } from "@/test/markdown-response";
import { createMarkdownResponse } from "./markdown-response";

describe("markdown response headers", () => {
  it("provides a validator for always-fresh markdown", async () => {
    const response = createMarkdownResponse("# Documentation");

    expect(await response.text()).toBe("# Documentation");
    expectMarkdownHeaders(response);
  });

  it("uses plain text without changing the cache policy", () => {
    const response = createMarkdownResponse(
      "# Documentation",
      "text/plain; charset=utf-8",
    );

    expectMarkdownHeaders(response, "text/plain");
  });

  it("changes the validator when the content changes", () => {
    const firstETag = createMarkdownResponse("first").headers.get("ETag");

    expect(firstETag).toBe(createMarkdownResponse("first").headers.get("ETag"));
    expect(firstETag).not.toBe(
      createMarkdownResponse("second").headers.get("ETag"),
    );
  });
});
