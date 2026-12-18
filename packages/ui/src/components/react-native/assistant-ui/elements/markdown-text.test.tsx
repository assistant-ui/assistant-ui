/// <reference types="node" />

import { act, Activity, version } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";
import { MarkedLexer } from "react-native-marked";
import { MarkdownText, TaskListTokenizer } from "./markdown-text";

const onReact18 = version.startsWith("18.");

const h = vi.hoisted(() => ({
  openURL: vi.fn((_url: string) => Promise.resolve()),
  setClipboardString: vi.fn(),
  cssVariables: {
    "--color-border": "#e4e4e7",
    "--color-foreground": "#18181b",
    "--color-muted": "#f4f4f5",
    "--color-muted-foreground": "#71717a",
    "--color-primary": "#18181b",
  },
  lastOptions: undefined as
    | {
        tokenizer?: unknown;
        styles?: {
          text?: { fontSize?: number; lineHeight?: number };
          li?: { fontSize?: number; lineHeight?: number };
        };
        theme?: { colors?: { text?: string } };
      }
    | undefined,
}));

vi.mock("react-native-marked", async () => {
  const React = await import("react");
  const { Text } = await import("react-native");
  let keys = 0;
  class Renderer {
    getKey() {
      keys += 1;
      return `marked-${keys}`;
    }
    code(_text: string, _language?: string): unknown {
      return null;
    }
    image(uri: string): unknown {
      return React.createElement(Text, { key: this.getKey() }, `image ${uri}`);
    }
    linkImage(href: string, imageUrl: string): unknown {
      return React.createElement(
        Text,
        { key: this.getKey() },
        `linked image ${imageUrl} -> ${href}`,
      );
    }
  }
  const { createRequire } = await import("node:module");
  const markedRequire = createRequire(
    createRequire(import.meta.url).resolve("react-native-marked/package.json"),
  );
  const { Lexer, Tokenizer } = markedRequire("marked") as {
    Lexer: new (options: { gfm: boolean; tokenizer?: unknown }) => {
      lex(text: string): unknown[];
    };
    Tokenizer: unknown;
  };
  const MarkedLexer = (
    text: string,
    options: { gfm: boolean; tokenizer?: unknown },
  ) => new Lexer(options).lex(text);
  const useMarkdown = (
    raw: string,
    options: { renderer: Renderer } & NonNullable<typeof h.lastOptions>,
  ) => {
    h.lastOptions = options;
    const imageLink = /^\[!\[\]\(([^)]*)\)\]\(([^)]*)\)$/.exec(raw.trim());
    if (imageLink)
      return [
        (
          options.renderer as unknown as {
            linkImage(href: string, imageUrl: string): unknown;
          }
        ).linkImage(imageLink[2] ?? "", imageLink[1] ?? ""),
      ];
    const image = /^!\[([^\]]*)\]\(([^)]*)\)$/.exec(raw.trim());
    if (image)
      return [
        (
          options.renderer as unknown as {
            image(uri: string, alt?: string): unknown;
          }
        ).image(image[2] ?? "", image[1] || undefined),
      ];
    const link = /^\[([^\]]*)\]\(([^)]*)\)$/.exec(raw.trim());
    if (link)
      return [
        (
          options.renderer as unknown as {
            link(children: string, href: string): unknown;
          }
        ).link(link[1] ?? "", link[2] ?? ""),
      ];
    const fences = [...raw.matchAll(/```([^\n]*)\n([\s\S]*?)\n\s*```/g)];
    if (fences.length > 0)
      return [
        ...fences.map((fence) =>
          options.renderer.code(fence[2] ?? "", fence[1]?.trim() || undefined),
        ),
        ...(raw.replace(/```[^\n]*\n[\s\S]*?\n\s*```/g, "").trim()
          ? [
              React.createElement(
                Text,
                { key: options.renderer.getKey() },
                raw.replace(/```[^\n]*\n[\s\S]*?\n\s*```/g, "").trim(),
              ),
            ]
          : []),
      ];
    return [React.createElement(Text, { key: options.renderer.getKey() }, raw)];
  };
  return { MarkedLexer, MarkedTokenizer: Tokenizer, Renderer, useMarkdown };
});

vi.mock("react-native", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-native")>()),
  Linking: { openURL: h.openURL },
}));

vi.mock("uniwind", () => ({
  withUniwind: (Component: unknown) => Component,
  useCSSVariable: (names: string | string[]) =>
    Array.isArray(names)
      ? names.map((name) => h.cssVariables[name as keyof typeof h.cssVariables])
      : h.cssVariables[names as keyof typeof h.cssVariables],
  useUniwind: () => ({ theme: "light" }),
}));

vi.mock("lucide-react-native", async () => {
  const React = await import("react");
  const { View } = await import("react-native");
  const icon = (name: string) => () =>
    React.createElement(View, { testID: name });

  return { CheckIcon: icon("CheckIcon"), CopyIcon: icon("CopyIcon") };
});

vi.mock("expo-clipboard", () => ({ setStringAsync: h.setClipboardString }));

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const click = (element: Element) => {
  element.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true }),
  );
};

describe("MarkdownText", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    h.lastOptions = undefined;
    h.setClipboardString.mockReset();
    h.openURL.mockClear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    vi.useRealTimers();
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  const render = async (text: string, variant?: "muted") => {
    await act(async () => {
      root.render(
        <MarkdownText
          text={text}
          type="text"
          status={{ type: "complete" }}
          {...(variant === undefined ? {} : { variant })}
        />,
      );
    });
  };

  const renderCodeIn = async (mode: "visible" | "hidden") => {
    await act(async () => {
      root.render(
        <Activity mode={mode}>
          <MarkdownText
            text={"```js\nconsole.log(1);\n```\n"}
            type="text"
            status={{ type: "complete" }}
          />
        </Activity>,
      );
    });
  };

  type LexedToken = {
    type: string;
    text?: string;
    task?: boolean;
    tokens?: LexedToken[];
    items?: LexedToken[];
  };
  const lex = (markdown: string) =>
    MarkedLexer(markdown, {
      gfm: true,
      tokenizer: new TaskListTokenizer(),
    }) as unknown as LexedToken[];
  const itemTexts = (markdown: string) => {
    const texts: string[] = [];
    const visit = (tokens: LexedToken[]) => {
      for (const token of tokens) {
        for (const item of token.items ?? []) {
          const first = item.tokens?.find(
            (child) => child.type === "text" || child.type === "paragraph",
          );
          if (first?.tokens) {
            texts.push(
              first.tokens.map((inline) => inline.text ?? "").join(""),
            );
          }
          visit(item.tokens ?? []);
        }
        if (!token.items) visit(token.tokens ?? []);
      }
    };
    visit(lex(markdown));
    return texts;
  };

  it.each([
    "https://example.com/a",
    "http://example.com/b",
    "mailto:someone@example.com",
  ])("opens a %s link", async (href) => {
    await render(`[go](${href})`);
    const link = container.querySelector('[role="link"]');
    expect(link?.textContent).toBe("go");
    await act(async () => click(link!));
    expect(h.openURL).toHaveBeenCalledWith(href);
  });

  it.each([
    "tel:5551234",
    "sms:5551234",
    "intent://scan#Intent;end",
    "myapp://settings",
    "data:text/html,hi",
    "/relative/path",
  ])("renders a %s link as plain text", async (href) => {
    await render(`[go](${href})`);
    expect(container.querySelector('[role="link"]')).toBeNull();
    const text = [...container.querySelectorAll("*")].find(
      (element) => element.textContent === "go",
    );
    expect(text).toBeTruthy();
    await act(async () => click(text!));
    expect(h.openURL).not.toHaveBeenCalled();
  });

  it("drops the link around an image whose target is not openable", async () => {
    await render("[![](https://example.com/i.png)](tel:5551234)");
    expect(container.textContent).toBe("image https://example.com/i.png");
  });

  it("keeps the link around an image with an openable target", async () => {
    await render("[![](https://example.com/i.png)](https://example.com)");
    expect(container.textContent).toBe(
      "linked image https://example.com/i.png -> https://example.com",
    );
  });

  it.each([
    "https://example.com/chart.svg",
    "https://example.com/chart.SVG?v=1#top",
    "data:image/svg+xml,%3Csvg%3E%3Crect%20ref=%22x%22/%3E.svg",
  ])("renders the %s image as its alt text", async (uri) => {
    await render(`![chart](${uri})`);
    expect(container.textContent).toBe("chart");
  });

  it("renders an SVG image without alt text as an empty element", async () => {
    await render("![](https://example.com/chart.svg)");
    expect(container.textContent).toBe("");
    expect(container.firstElementChild?.childElementCount).toBe(1);
  });

  it("leaves an image that is not an SVG to the base renderer", async () => {
    await render("![chart](https://example.com/chart.svg.png)");
    expect(container.textContent).toBe(
      "image https://example.com/chart.svg.png",
    );
  });

  it("keeps an SVG image away from the base renderer when its link is dropped", async () => {
    await render("[![](https://example.com/i.svg)](tel:5551234)");
    expect(container.textContent).toBe("");
  });

  it("folds an unchecked box into the item text", () => {
    expect(itemTexts("- [ ] buy milk")).toEqual(["☐ buy milk"]);
  });

  it("folds checked boxes", () => {
    expect(itemTexts("* [x] buy milk\n+ [X] buy eggs")).toEqual([
      "☑ buy milk",
      "☑ buy eggs",
    ]);
  });

  it("folds every task item of one list", () => {
    expect(itemTexts("- [ ] a\n- [x] b\n- [ ] ab")).toEqual([
      "☐ a",
      "☑ b",
      "☐ ab",
    ]);
  });

  it("folds ordered and nested task items", () => {
    expect(itemTexts("1) [ ] buy milk")).toEqual(["☐ buy milk"]);
    expect(itemTexts("- groceries\n    - [ ] buy milk")).toEqual([
      "groceries",
      "☐ buy milk",
    ]);
  });

  it("folds loose task items", () => {
    expect(itemTexts("- [ ] a\n\n  para\n\n- [x] b")).toEqual(["☐ a", "☑ b"]);
  });

  it("folds task items inside a block quote", () => {
    expect(itemTexts("> - [ ] q")).toEqual(["☐ q"]);
  });

  it("leaves a code sample alone when the same task line follows it", () => {
    const tokens = lex("```\n- [ ] a\n```\n\n- [ ] a");

    expect(tokens[0]).toMatchObject({ type: "code", text: "- [ ] a" });
    expect(itemTexts("```\n- [ ] a\n```\n\n- [ ] a")).toEqual(["☐ a"]);
  });

  it("leaves a marker that does not start the item alone", () => {
    expect(itemTexts("- buy [ ] milk")).toEqual(["buy [ ] milk"]);
    expect(lex("    - [ ] buy milk")[0]?.type).toBe("code");
  });

  it("hands the task list tokenizer to the block renderer", async () => {
    await render("- [ ] buy milk");

    expect(h.lastOptions?.tokenizer).toBeInstanceOf(TaskListTokenizer);
  });

  it("uses muted text tokens and metrics for reasoning", async () => {
    await render("reasoning", "muted");

    expect(h.lastOptions).toMatchObject({
      styles: {
        text: { fontSize: 14, lineHeight: 24 },
        li: { fontSize: 14, lineHeight: 24 },
      },
      theme: { colors: { text: "#71717a" } },
    });
  });

  it("renders each top-level block and a code block with its language", async () => {
    await render(
      "# Title\n\nSome **bold** text.\n\n- first\n- second\n\n```ts\nconst answer = 42;\n```\n",
    );

    expect(container.textContent).toContain("# Title");
    expect(container.textContent).toContain("Some **bold** text.");
    expect(container.textContent).toContain("- first\n- second");
    expect(container.textContent).toContain("ts");
    expect(container.textContent).toContain("const answer = 42;");
    expect(container.querySelectorAll('[aria-label="Copy code"]')).toHaveLength(
      1,
    );
  });

  it("copies a code block", async () => {
    await render("```js\nconsole.log(1);\n```\n");

    const button = container.querySelector('[aria-label="Copy code"]');
    expect(button).not.toBeNull();
    await act(async () => {
      click(button as Element);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(h.setClipboardString).toHaveBeenCalledWith("console.log(1);");
    expect(container.querySelector('[data-testid="CheckIcon"]')).not.toBeNull();
  });

  // Activity is React 19 only.
  it.skipIf(onReact18)(
    "returns a copied code block to idle when hidden and shown by Activity",
    async () => {
      vi.useFakeTimers();

      await renderCodeIn("visible");
      await act(async () => {
        click(container.querySelector('[aria-label="Copy code"]') as Element);
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(
        container.querySelector('[data-testid="CheckIcon"]'),
      ).not.toBeNull();

      await renderCodeIn("hidden");
      await act(async () => {
        vi.advanceTimersByTime(5000);
      });
      await renderCodeIn("visible");

      expect(container.querySelector('[data-testid="CheckIcon"]')).toBeNull();
    },
  );

  // Activity is React 19 only.
  it.skipIf(onReact18)(
    "starts no confirmation for a copy that settles while hidden by Activity",
    async () => {
      vi.useFakeTimers();
      let settle!: () => void;
      h.setClipboardString.mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            settle = resolve;
          }),
      );

      await renderCodeIn("visible");
      await act(async () => {
        click(container.querySelector('[aria-label="Copy code"]') as Element);
      });
      await renderCodeIn("hidden");
      await act(async () => {
        settle();
        await Promise.resolve();
        await Promise.resolve();
      });
      await renderCodeIn("visible");

      expect(container.querySelector('[data-testid="CheckIcon"]')).toBeNull();
    },
  );

  it("keys sibling code blocks apart and keeps their state across re-parses", async () => {
    vi.useFakeTimers();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => errors.mockRestore());
    const block =
      "1. build it:\n   ```sh\n   pnpm build\n   ```\n   then run it:\n   ```sh\n   pnpm start\n   ```";

    await render(block);
    const buttons = container.querySelectorAll('[aria-label="Copy code"]');
    expect(buttons).toHaveLength(2);
    await act(async () => {
      click(buttons[0] as Element);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.querySelector('[data-testid="CheckIcon"]')).not.toBeNull();

    await render(`${block}\n   done`);
    await act(async () => {
      vi.advanceTimersByTime(60);
    });

    expect(container.textContent).toContain("done");
    expect(container.querySelectorAll('[aria-label="Copy code"]')).toHaveLength(
      2,
    );
    expect(container.querySelector('[data-testid="CheckIcon"]')).not.toBeNull();
    expect(container.textContent).toContain("pnpm start");
    expect(
      errors.mock.calls.some((call) => String(call[0]).includes("same key")),
    ).toBe(false);
  });

  it("throttles streamed text and renders the completed blocks", async () => {
    vi.useFakeTimers();
    await render("Hello **wor");
    expect(container.textContent).toContain("Hello");

    await render("Hello **world**\n\nSecond paragraph");
    expect(container.textContent).not.toContain("Second paragraph");

    await act(async () => {
      vi.advanceTimersByTime(60);
    });

    expect(container.textContent).toContain("world");
    expect(container.textContent).toContain("Second paragraph");
  });
});
