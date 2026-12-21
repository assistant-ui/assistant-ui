import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { getXuluxHostedTemplatesCatalog } from "./templates-catalog";

it("ships a local thumbnail alongside each live playground demo", () => {
  const { templates } = getXuluxHostedTemplatesCatalog();
  for (const slug of [
    "base",
    "chatgpt",
    "claude",
    "grok",
    "gemini",
    "perplexity",
  ]) {
    const demo = templates.find(({ id }) => id === slug);
    const screenshotUrl = `/screenshot/playground/${slug}.webp`;
    expect(demo).toMatchObject({ previewUrl: `/demos/${slug}`, screenshotUrl });
    expect(
      existsSync(new URL(`../../public${screenshotUrl}`, import.meta.url)),
    ).toBe(true);
  }
});
