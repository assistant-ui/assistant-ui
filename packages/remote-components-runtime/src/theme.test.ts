// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { ThemeSnapshot } from "@assistant-ui/remote-components-protocol";
import { ThemeApplier } from "./theme.js";

const theme = (inherited: Record<string, string>): ThemeSnapshot => ({
  inherited,
  vars: {},
  fonts: [],
  lang: "",
  rootFontSize: "",
});

describe("ThemeApplier", () => {
  it("mirrors the tunnelled direction on <html dir>, so :dir() and [dir] selectors match", () => {
    const applier = new ThemeApplier(document);
    applier.apply(theme({ direction: "rtl" }));
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");
    expect(document.documentElement.style.getPropertyValue("direction")).toBe(
      "rtl",
    );
    applier.apply(theme({ direction: "ltr" }));
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");
    applier.apply(theme({}));
    expect(document.documentElement.hasAttribute("dir")).toBe(false);
  });

  describe("fonts", () => {
    // The font CSS the applier wrote, and the rules a CSS parser reads in it.
    const applyFont = (src: string) => {
      document.querySelector("style[data-rc-fonts]")?.remove();
      new ThemeApplier(document).apply({
        ...theme({}),
        fonts: [{ family: "Inter", src }],
      });
      const style = document.querySelector<HTMLStyleElement>(
        "style[data-rc-fonts]",
      );
      return {
        css: style?.textContent ?? "",
        rules: Array.from(style?.sheet?.cssRules ?? [], (r) => r.cssText),
      };
    };
    // Closes `url(` and `@font-face` once a CSS parser has ended the string.
    const escape = ") } button { color: red } x { y: url(";

    it("writes a quoted src list into one @font-face rule", () => {
      const { css, rules } = applyFont(
        'url("https://fonts.example/a.woff2") format("woff2") tech(variations),\r\n\tlocal("Inter, \\"Display\\"")',
      );
      expect(css).toBe(
        '@font-face { font-family: "Inter"; src: url("https://fonts.example/a.woff2") format("woff2") tech(variations), local("Inter, \\"Display\\""); }',
      );
      expect(rules).toHaveLength(1);
    });

    it("keeps `)` and `}` inside a quoted URL part of the URL", () => {
      const { css, rules } = applyFont(
        `url("https://fonts.example/a.woff2${escape}")`,
      );
      expect(css).not.toBe("");
      expect(rules).toHaveLength(1);
    });

    it.each([
      ["LF", "\n"],
      ["CR", "\r"],
      ["FF", "\f"],
      ["CR LF", "\r\n"],
      ["an escaped CR LF", "\\\r\n"],
    ])("rejects a src with %s inside a quoted URL", (_name, newline) => {
      const { css, rules } = applyFont(
        `url("https://fonts.example/a.woff2${newline}${escape}")`,
      );
      expect(css).toBe("");
      expect(rules).toEqual([]);
    });

    it.each([
      ["NBSP", "\u00a0"],
      ["VT", "\v"],
      ["U+2028", "\u2028"],
      ["U+FEFF", "\ufeff"],
    ])(
      "rejects a src with %s, which is not CSS whitespace, before the quote",
      (_name, space) => {
        const { css, rules } = applyFont(
          `url(${space}"https://fonts.example/a.woff2${escape}")`,
        );
        expect(css).toBe("");
        expect(rules).toEqual([]);
      },
    );
  });
});
