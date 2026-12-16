import { describe, expect, it, vi } from "vitest";
import { expectMarkdownHeaders } from "@/test/markdown-response";
import "@/test/mock-content";

vi.mock("@/lib/source", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/source")>();

  return {
    ...actual,
    elementsDocs: {
      ...actual.elementsDocs,
      getPages: () => [],
    },
  };
});

import { GET } from "./route";

describe("GET", () => {
  it("lists the elements in markdown", async () => {
    const response = await GET(new Request("https://example.com"), {
      params: Promise.resolve({}),
    });

    expect(await response.text()).toMatch(/^# Elements\n/);
    expectMarkdownHeaders(response);
  });
});
