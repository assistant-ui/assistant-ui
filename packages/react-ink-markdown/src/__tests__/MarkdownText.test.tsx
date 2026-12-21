import { afterEach, describe, it, expect, vi } from "vitest";
import { act } from "react";
import { createRenderCounter } from "@assistant-ui/x-performance";
import { cleanup, render } from "ink-testing-library";
import { MarkdownText } from "../MarkdownText";

afterEach(cleanup);

describe("MarkdownText", () => {
  it("removes supplied terminal controls from rendered markdown", () => {
    const highlighter = vi.fn((code: string) => code);
    const { lastFrame } = render(
      <MarkdownText
        text={"```text\nsafe\u009d\x07 label\n```"}
        highlighter={highlighter}
      />,
    );

    expect(highlighter).toHaveBeenCalledWith("safe label", "text");
    expect(lastFrame()).toContain("safe label");
    expect(lastFrame()).not.toContain("\u009d");
  });

  it("hyperlinks https URLs when every link is allowed", () => {
    // markdansi decodes the `&#x1b;` reference to U+FFFD, not ESC, and
    // `URL.href` percent-encodes U+FFFD as %EF%BF%BD.
    const { lastFrame } = render(
      <MarkdownText
        text={"[two](https://example.com/&#x1b;x)"}
        hyperlinks
        color
      />,
    );
    expect(lastFrame()).toContain(
      "\u001b]8;;https://example.com/%EF%BF%BDx\u0007",
    );
  });

  it("renders without hyperlinks when a link has another scheme", () => {
    const { lastFrame } = render(
      <MarkdownText
        text={"[one](file:///etc/passwd) [two](https://example.com/)"}
        hyperlinks
        color
      />,
    );
    const frame = lastFrame()!;
    expect(frame).not.toContain("\u001b]8;");
    expect(frame).toContain("one");
    expect(frame).toContain("\u001b[2m (file:///etc/passwd)\u001b[22m");
    expect(frame).toContain("two");
    expect(frame).toContain("\u001b[2m (https://example.com/)\u001b[22m");
  });

  it("highlights each code block once when it falls back", () => {
    const highlighter = vi.fn((code: string) => code);
    render(
      <MarkdownText
        text={"[a](./a.ts)\n\n```js\nconst x = 1;\n```"}
        highlighter={highlighter}
        hyperlinks
        color
      />,
    );
    expect(highlighter).toHaveBeenCalledTimes(1);
  });

  it("keeps table layout when a cell has a refused link", () => {
    const table = "| file |\n| --- |\n| [foo.ts](./src/foo.ts) |";
    const expected = render(
      <MarkdownText text={table} hyperlinks={false} color width={40} />,
    ).lastFrame();
    const { lastFrame } = render(
      <MarkdownText text={table} hyperlinks color width={40} />,
    );
    expect(lastFrame()).toBe(expected);
    expect(lastFrame()).toContain("(./src/foo.ts)");
  });

  it("shows each refused link's destination in a list", () => {
    const { lastFrame } = render(
      <MarkdownText
        text={"- [config](./config.json)\n- [same config](./config.json)"}
        hyperlinks
        color
      />,
    );
    expect(lastFrame()!.split("(./config.json)")).toHaveLength(3);
  });

  it.each([{ width: 40 }, { wrap: false }])(
    "does not reformat unchanged messages on resize with %j",
    async (options) => {
      vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
      try {
        const counter = createRenderCounter();
        const highlighter = (code: string) => {
          counter.useRender("highlight");
          return code;
        };
        let view!: ReturnType<typeof render>;
        await act(async () => {
          view = render(
            <>
              {Array.from({ length: 10 }, (_, i) => (
                <MarkdownText
                  key={i}
                  text={"```js\nconst x = 1;\n```"}
                  highlighter={highlighter}
                  {...options}
                />
              ))}
            </>,
          );
        });
        try {
          expect(counter.renders("highlight")).toBe(10);
          counter.reset();
          await act(async () => {
            Object.defineProperty(view.stdout, "columns", {
              configurable: true,
              value: 200,
            });
            view.stdout.emit("resize");
          });
          expect(counter.renders("highlight")).toBe(0);
          expect(view.lastFrame()).toContain("const x = 1;");
        } finally {
          await act(async () => {
            view.unmount();
          });
        }
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it.each([{ width: 40 }, { wrap: false }])(
    "resumes live width updates after removing %j",
    async (options) => {
      vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
      try {
        const counter = createRenderCounter();
        const highlighter = (code: string) => {
          counter.useRender("highlight");
          return code;
        };
        const text = "```js\nconst x = 1;\n```";
        let view!: ReturnType<typeof render>;
        await act(async () => {
          view = render(
            <MarkdownText text={text} {...options} highlighter={highlighter} />,
          );
        });
        try {
          await act(async () => {
            view.rerender(
              <MarkdownText text={text} highlighter={highlighter} />,
            );
          });
          counter.reset();
          await act(async () => {
            Object.defineProperty(view.stdout, "columns", {
              configurable: true,
              value: 200,
            });
            view.stdout.emit("resize");
          });
          expect(counter.renders("highlight")).toBe(1);
        } finally {
          await act(async () => {
            view.unmount();
          });
        }
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it("shows the source when the markdown is nested too deeply to render", () => {
    const { lastFrame } = render(
      <MarkdownText text={`${">".repeat(5000)} end-of-reply`} />,
    );
    expect(lastFrame()).toContain("end-of-reply");
  });

  it("shows the source without terminal controls when the highlighter throws", () => {
    const text = "```js\nconst x\u009d\x07 = 1;\n```";
    const { lastFrame } = render(
      <MarkdownText
        text={text}
        highlighter={() => {
          throw new Error("no grammar");
        }}
      />,
    );
    expect(lastFrame()).toBe("```js\nconst x = 1;\n```");
  });

  it("stops wrapping to the terminal when the stream reports no columns", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const text = "one two three four five six seven eight nine ten";
    let view!: ReturnType<typeof render>;
    try {
      await act(async () => {
        view = render(<MarkdownText text={text} />);
      });
      await act(async () => {
        Object.defineProperty(view.stdout, "columns", {
          configurable: true,
          value: 20,
        });
        view.stdout.emit("resize");
      });
      expect(view.lastFrame()).not.toContain(text);
      await act(async () => {
        Object.defineProperty(view.stdout, "columns", {
          configurable: true,
          value: undefined,
        });
        view.stdout.emit("resize");
      });
      expect(view.lastFrame()).toContain(text);
    } finally {
      await act(async () => {
        view.unmount();
      });
      vi.unstubAllGlobals();
    }
  });
  it("renders plain text", () => {
    const { lastFrame } = render(<MarkdownText text="Hello world" />);
    expect(lastFrame()).toContain("Hello world");
  });

  it("renders a heading with formatting", () => {
    const { lastFrame } = render(<MarkdownText text="# My Heading" />);
    const frame = lastFrame()!;
    expect(frame).not.toContain("# My Heading");
    expect(frame).toContain("My Heading");
  });

  it("renders bold text", () => {
    const { lastFrame } = render(<MarkdownText text="**bold text**" />);
    const frame = lastFrame()!;
    expect(frame).toContain("bold text");
    expect(frame).not.toContain("**");
  });

  it("renders a list", () => {
    const { lastFrame } = render(
      <MarkdownText text="- item one\n- item two" />,
    );
    const frame = lastFrame()!;
    expect(frame).toContain("item one");
    expect(frame).toContain("item two");
  });

  it("renders a code block", () => {
    const { lastFrame } = render(
      <MarkdownText text={'```js\nconsole.log("hello");\n```'} />,
    );
    const frame = lastFrame()!;
    expect(frame).toContain('console.log("hello")');
  });

  it("renders inline code", () => {
    const { lastFrame } = render(
      <MarkdownText text="Use `const x = 1` here" />,
    );
    const frame = lastFrame()!;
    expect(frame).toContain("const x = 1");
    expect(frame).not.toMatch(/(?<![`])`(?![`])/);
  });

  it("accepts markdansi options", () => {
    const { lastFrame } = render(
      <MarkdownText text="- item" listIndent={4} theme="dim" />,
    );
    expect(lastFrame()).toContain("item");
  });

  it("updates as text grows", () => {
    const { lastFrame, rerender } = render(<MarkdownText text="Hello" />);
    expect(lastFrame()).toContain("Hello");

    rerender(<MarkdownText text="Hello world" />);
    expect(lastFrame()).toContain("Hello world");
  });

  it("re-renders when text changes", () => {
    const { lastFrame, rerender } = render(
      <MarkdownText text="# Title\n\nParagraph" />,
    );

    rerender(<MarkdownText text="# Title\n\nParagraph\n\nMore text" />);
    const frame = lastFrame()!;
    expect(frame).toContain("Title");
    expect(frame).toContain("More text");
  });

  it("passes highlighter to markdansi", () => {
    const highlighter = vi.fn((code: string) => `HIGHLIGHTED:${code}`);

    const { lastFrame } = render(
      <MarkdownText
        text={"```js\nconst x = 1;\n```"}
        highlighter={highlighter}
      />,
    );

    expect(highlighter).toHaveBeenCalled();
    expect(lastFrame()).toContain("HIGHLIGHTED:");
  });

  it("re-renders when highlighter changes without text changes", () => {
    const firstHighlighter = vi.fn((code: string) => `FIRST:${code}`);
    const secondHighlighter = vi.fn((code: string) => `SECOND:${code}`);

    const { lastFrame, rerender } = render(
      <MarkdownText
        text={"```js\nconst x = 1;\n```"}
        highlighter={firstHighlighter}
      />,
    );

    expect(lastFrame()).toContain("FIRST:");

    rerender(
      <MarkdownText
        text={"```js\nconst x = 1;\n```"}
        highlighter={secondHighlighter}
      />,
    );

    expect(lastFrame()).toContain("SECOND:");
    expect(lastFrame()).not.toContain("FIRST:");
  });

  it("passes table options to markdansi", () => {
    const table =
      "| column |\n| --- |\n| a very long cell value that must truncate |";

    const { lastFrame } = render(
      <MarkdownText text={table} width={20} tableEllipsis=">>>" />,
    );
    expect(lastFrame()).toContain(">>>");
  });

  it("wraps table cells when tableTruncate is disabled", () => {
    const table =
      "| column |\n| --- |\n| a very long cell value that must truncate |";

    const { lastFrame } = render(
      <MarkdownText text={table} width={20} tableTruncate={false} />,
    );
    const frame = lastFrame()!;
    expect(frame).toContain("truncate");
    expect(frame).not.toContain("…");
  });

  it("emits ANSI colors when color is enabled", () => {
    const { lastFrame } = render(<MarkdownText text="# Head" color />);
    expect(lastFrame()).toContain("[");
  });

  it("strips ANSI colors when color is disabled", () => {
    const { lastFrame } = render(<MarkdownText text="# Head" color={false} />);
    expect(lastFrame()).not.toContain("[");
  });

  it("re-wraps memoized output when the terminal is resized", async () => {
    const text = "word ".repeat(30).trim();

    const { lastFrame, stdout } = render(<MarkdownText text={text} />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(lastFrame()!.trimEnd().split("\n").length).toBeGreaterThan(1);

    Object.defineProperty(stdout, "columns", {
      configurable: true,
      value: 200,
    });
    stdout.emit("resize");

    await vi.waitFor(() => {
      expect(lastFrame()!.trimEnd().split("\n")).toHaveLength(1);
    });
  });

  it("shares a single stdout resize listener across markdown instances", async () => {
    const single = render(<MarkdownText text="one" />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const baseline = single.stdout.listenerCount("resize");
    expect(baseline).toBeGreaterThanOrEqual(1);
    single.unmount();

    const texts = Array.from({ length: 12 }, (_, i) => `message ${i}`);
    const many = render(
      <>
        {texts.map((t) => (
          <MarkdownText key={t} text={t} />
        ))}
      </>,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(many.stdout.listenerCount("resize")).toBe(baseline);
  });

  it("memoizes rendering across re-renders with unchanged props", () => {
    const highlighter = vi.fn((code: string) => code);
    const text = "```js\nconst x = 1;\n```";

    const { rerender } = render(
      <MarkdownText text={text} highlighter={highlighter} />,
    );
    expect(highlighter).toHaveBeenCalledTimes(1);

    rerender(<MarkdownText text={text} highlighter={highlighter} />);
    expect(highlighter).toHaveBeenCalledTimes(1);

    rerender(
      <MarkdownText
        text={"```js\nconst y = 2;\n```"}
        highlighter={highlighter}
      />,
    );
    expect(highlighter).toHaveBeenCalledTimes(2);

    rerender(
      <MarkdownText
        text={"```js\nconst y = 2;\n```"}
        highlighter={highlighter}
        codeGutter
      />,
    );
    expect(highlighter).toHaveBeenCalledTimes(3);
  });
});
