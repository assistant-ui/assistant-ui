import { describe, expect, it, vi } from "vitest";
import { expectMarkdownHeaders } from "@/test/markdown-response";
import "@/test/mock-content";

vi.mock("@/lib/source", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/source")>();
  const collection = (title: string) => ({
    getPages: () => [
      {
        url: `/${title}`,
        data: { title, load: async () => ({ body: () => title }) },
      },
    ],
  });

  return {
    ...actual,
    design: collection("design"),
    elementsDocs: collection("elementsDocs"),
    examples: collection("examples"),
    source: collection("source"),
  };
});

import { GET } from "./route";

describe("GET", () => {
  it("includes each documentation collection in the plain text response", async () => {
    const response = await GET();

    const body = await response.text();
    for (const title of ["source", "examples", "design", "elementsDocs"]) {
      expect(body).toContain(`# ${title}\nURL: /${title}`);
    }
    expectMarkdownHeaders(response, "text/plain");
  });
});
