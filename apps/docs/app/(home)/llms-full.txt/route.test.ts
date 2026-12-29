import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { getFarmDataCache } from "@farm.js/core/cache";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LLMS_FULL_FILE } from "@/lib/llms-full-file";
import { expectMarkdownHeaders } from "@/test/markdown-response";
import "@/test/mock-content";

const load = vi.hoisted(() => ({ active: 0, peak: 0 }));

vi.mock("@/lib/source", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/source")>();
  const collection = (title: string) => ({
    getPages: () =>
      Array.from({ length: 20 }, (_, index) => ({
        url: `/${title}/${index}`,
        data: {
          title,
          load: async () => {
            load.peak = Math.max(load.peak, ++load.active);
            await new Promise((resolve) => setTimeout(resolve, 1));
            load.active--;
            return { body: () => title };
          },
        },
      })),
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

let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "docs-llms-full-"));
  vi.spyOn(process, "cwd").mockReturnValue(root);
  getFarmDataCache().configure();
  load.peak = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(root, { recursive: true, force: true });
});

describe("GET", () => {
  it("includes each documentation collection in the plain text response", async () => {
    const response = await GET();

    const body = await response.text();
    for (const title of ["source", "examples", "design", "elementsDocs"]) {
      expect(body).toContain(`# ${title}\nURL: /${title}/0\n`);
    }
    expectMarkdownHeaders(response, "text/plain");
  });

  it("renders a bounded number of pages at once", async () => {
    await GET();

    expect(load.peak).toBeGreaterThan(0);
    expect(load.peak).toBeLessThanOrEqual(8);
  });

  it("serves the text the build shipped without rendering", async () => {
    const file = path.join(root, LLMS_FULL_FILE);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, "# Shipped by the build");

    const response = await GET();

    expect(await response.text()).toBe("# Shipped by the build");
    expectMarkdownHeaders(response, "text/plain");
    expect(load.peak).toBe(0);
  });
});
