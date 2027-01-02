import { afterEach, describe, expect, it, vi } from "vitest";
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
  afterEach(() => {
    vi.unstubAllGlobals();
  });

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

  it.each([
    [
      "Hindi",
      "मुझे अपनी टीम के लिए साप्ताहिक बैठक का एजेंडा तैयार करने में मदद चाहिए",
      "मुझे अपनी टीम के लिए साप्ताहिक बैठक का एजेंडा ...",
    ],
    [
      "Bengali",
      "আমাদের দোকানের মাসিক খরচের হিসাব রাখার জন্য একটি তালিকা বানাতে সাহায্য করো",
      "আমাদের দোকানের মাসিক খরচের হিসাব রাখার জন্য এক...",
    ],
  ])(
    "drops a %s letter whole when the cut would strip its vowel sign",
    async (_language, message, expected) => {
      expect(await title(message)).toBe(expected);
    },
  );

  it.each([
    [
      "Hindi",
      "मुझे अपनी टीम के लिए साप्ताहिक बैठक का एजेंडा तैयार करने में मदद चाहिए",
      "मुझे अपनी टीम के लिए साप्ताहिक बैठक का एजेंडा ...",
    ],
    [
      "Bengali",
      "আমাদের দোকানের মাসিক খরচের হিসাব রাখার জন্য একটি তালিকা বানাতে সাহায্য করো",
      "আমাদের দোকানের মাসিক খরচের হিসাব রাখার জন্য এক...",
    ],
    ["joined Hindi", `${"a".repeat(45)}क्षमा करें`, `${"a".repeat(45)}...`],
    [
      "Hindi before a space",
      `${"a".repeat(45)}क् abcdef`,
      `${"a".repeat(45)}क्...`,
    ],
    [
      "Hindi with a joiner",
      `${"a".repeat(44)}क्\u200dषabcdef`,
      `${"a".repeat(44)}...`,
    ],
    [
      "Bengali with a joiner",
      `${"a".repeat(44)}ক্\u200dষabcdef`,
      `${"a".repeat(44)}...`,
    ],
    ["Tamil", `${"a".repeat(46)}கொடு உதவி`, `${"a".repeat(46)}...`],
    ["accented", `${"a".repeat(46)}e\u0301tude ici`, `${"a".repeat(46)}...`],
  ])(
    "keeps %s letters whole without Intl.Segmenter",
    async (_language, message, expected) => {
      vi.stubGlobal("Intl", {});
      expect(await title(message)).toBe(expected);
    },
  );

  it.each([
    ["Intl.Segmenter", {}],
    ["Intl", undefined],
  ])("still keeps surrogate pairs whole without %s", async (_name, intl) => {
    vi.stubGlobal("Intl", intl);
    expect(await title(`${"a".repeat(46)}😀${"b".repeat(10)}`)).toBe(
      `${"a".repeat(46)}...`,
    );
  });

  it("falls back to New Thread without a user message", async () => {
    expect(await createSimpleTitleAdapter().generateTitle([])).toBe(
      "New Thread",
    );
  });
});
