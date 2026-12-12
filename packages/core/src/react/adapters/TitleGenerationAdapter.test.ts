import { describe, expect, it } from "vitest";
import type { ThreadMessage } from "../../types/message";
import { createSimpleTitleAdapter } from "./TitleGenerationAdapter";

const userMessage = (text: string): ThreadMessage => ({
  id: "m1",
  role: "user",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  content: [{ type: "text", text }],
  attachments: [],
  metadata: { custom: {} },
});

const title = (text: string) =>
  createSimpleTitleAdapter().generateTitle([userMessage(text)]);

const LONE_SURROGATE =
  /(?:[\uD800-\uDBFF](?![\uDC00-\uDFFF]))|(?:(?<![\uD800-\uDBFF])[\uDC00-\uDFFF])/;

describe("createSimpleTitleAdapter", () => {
  it("returns a short message unchanged", async () => {
    expect(await title("Fix the build")).toBe("Fix the build");
  });

  it("trims before deciding whether to truncate", async () => {
    expect(await title(`  ${"a".repeat(60)}  `)).toBe(`${"a".repeat(47)}...`);
  });

  it("truncates a long message to the 47-unit prefix", async () => {
    expect(await title("a".repeat(60))).toBe(`${"a".repeat(47)}...`);
  });

  it("keeps a surrogate pair whole when the cut lands inside it", async () => {
    // 46 units of "a" put the emoji's high surrogate at index 46, exactly where the cut lands.
    const generated = await title(`${"a".repeat(46)}😀${"b".repeat(10)}`);
    expect(generated).toBe(`${"a".repeat(46)}...`);
    expect(LONE_SURROGATE.test(generated)).toBe(false);
  });

  it("falls back to New Thread without a user message", async () => {
    expect(await createSimpleTitleAdapter().generateTitle([])).toBe(
      "New Thread",
    );
  });
});
