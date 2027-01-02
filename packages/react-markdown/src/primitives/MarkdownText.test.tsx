import { beforeEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Element, Root } from "hast";
import type { ComponentProps, ComponentType } from "react";

const mocks = vi.hoisted(() => ({
  messagePartText: { type: "text", text: "", status: { type: "complete" } },
  smooth: vi.fn((part: { text: string }) => part),
}));

vi.mock("@assistant-ui/react", async (importOriginal) => {
  const original = await importOriginal<typeof import("@assistant-ui/react")>();
  return {
    ...original,
    useMessagePartText: () => mocks.messagePartText,
    INTERNAL: {
      ...original.INTERNAL,
      useSmooth: (part: { text: string }) => mocks.smooth(part),
      useSmoothStatus: () => ({ type: "complete" }),
      withSmoothContextProvider: (component: ComponentType) => component,
    },
  };
});

import {
  MarkdownTextPrimitive,
  type MarkdownTextPrimitiveProps,
} from "./MarkdownText";
import { normalizeMathDelimiters } from "../preprocess";

beforeEach(() => {
  mocks.messagePartText = {
    type: "text",
    text: "",
    status: { type: "complete" },
  };
  mocks.smooth.mockImplementation((part) => part);
});

const injectRawPre = () => (tree: Root) => {
  const pre: Element = {
    type: "element",
    tagName: "pre",
    properties: {},
    children: [{ type: "text", value: "  indented\n  text" }],
  };
  tree.children.push(pre);
};

describe("MarkdownTextPrimitive raw pre wiring", () => {
  it("renders a code-less pre through the consumer's pre component", () => {
    const UserPre = ({
      node: _,
      ...props
    }: ComponentProps<"pre"> & { node?: Element | undefined }) => (
      <pre className="user-pre" {...props} />
    );

    const html = renderToStaticMarkup(
      <MarkdownTextPrimitive
        rehypePlugins={[injectRawPre]}
        components={{ pre: UserPre }}
      />,
    );

    expect(html).toContain('<pre class="user-pre">  indented\n  text</pre>');
  });
});

describe("MarkdownTextPrimitive preprocess wiring", () => {
  const streamed = String.raw`Consider \[ a^2+b^2=c^2 \] and more`;
  // the closing bracket has arrived but the trailing prose has not
  const revealed = String.raw`Consider \[ a^2+b^2=c^2 \]`;

  it("smooths the raw text and preprocesses only what has been revealed", () => {
    mocks.messagePartText = {
      type: "text",
      text: streamed,
      status: { type: "running" },
    };
    mocks.smooth.mockImplementation((part) => ({ ...part, text: revealed }));

    const html = renderToStaticMarkup(
      <MarkdownTextPrimitive preprocess={normalizeMathDelimiters} />,
    );

    // smoothing has to see the raw accumulated text, otherwise a rewrite of
    // already-revealed characters reads as a discontinuity and restarts it
    expect(mocks.smooth).toHaveBeenCalledWith(
      expect.objectContaining({ text: streamed }),
    );
    expect(html).toContain("$$a^2+b^2=c^2$$");
    expect(html).not.toContain("and more");
  });

  it("preprocesses the whole message once it is fully revealed", () => {
    mocks.messagePartText = {
      type: "text",
      text: streamed,
      status: { type: "complete" },
    };
    mocks.smooth.mockImplementation((part) => part);

    const html = renderToStaticMarkup(
      <MarkdownTextPrimitive preprocess={normalizeMathDelimiters} />,
    );

    expect(html).toContain("$$a^2+b^2=c^2$$");
    expect(html).toContain("and more");
  });

  it.each([
    ["dash", "Steps:\n- \\[\nx\ny\n\\]", "ul"],
    ["star", "Steps:\n* \\[\nx\ny\n\\]", "ul"],
    ["plus", "Steps:\n+ \\[\nx\ny\n\\]", "ul"],
    ["ordered", "Steps:\n1. \\[\nx\ny\n\\]", "ol"],
  ])(
    "keeps display math in an empty %s list item after prose",
    (_, text, list) => {
      mocks.messagePartText = {
        type: "text",
        text,
        status: { type: "complete" },
      };

      const html = renderToStaticMarkup(
        <MarkdownTextPrimitive preprocess={normalizeMathDelimiters} />,
      );

      expect(html).toContain('<p dir="auto">Steps:</p>');
      expect(html).toContain(`<${list} dir="ltr">`);
      expect(html).toContain('<li dir="ltr">$$\nx\ny\n$$</li>');
    },
  );

  it("keeps math after nested list markers inside a blockquote", () => {
    mocks.messagePartText = {
      type: "text",
      text: "- > - - - \\[x\na\n\\]",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(
      <MarkdownTextPrimitive preprocess={normalizeMathDelimiters} />,
    );

    expect(html).toContain('<blockquote dir="ltr">');
    expect(html).toContain('<ul dir="ltr">');
    expect(html).not.toContain("<hr/>");
  });
});

describe("MarkdownTextPrimitive nesting limit", () => {
  const render = (text: string, props?: MarkdownTextPrimitiveProps) => {
    mocks.messagePartText = {
      type: "text",
      text,
      status: { type: "complete" },
    };
    return renderToStaticMarkup(<MarkdownTextPrimitive {...props} />);
  };
  const countOf = (html: string, tag: string) =>
    html.match(new RegExp(`<${tag}(\\s|>)`, "g"))?.length ?? 0;

  it.each([
    ["blockquotes", `${">".repeat(4_000)} a`, "blockquote", "&gt; a"],
    ["lists", `${"- ".repeat(300)}a`, "li", "- a"],
    [
      "emphasis",
      `${"*a _b ".repeat(300)}x${" b_ a*".repeat(300)}`,
      "em",
      "_b x b_",
    ],
  ])(
    "renders %s nested past the limit as their source text",
    (_, text, tag, source) => {
      const html = render(text);

      expect(countOf(html, tag)).toBeGreaterThan(0);
      expect(countOf(html, tag)).toBeLessThanOrEqual(100);
      expect(html).toContain(source);
    },
  );

  it("leaves nesting within the limit as markdown", () => {
    const html = render(`${">".repeat(50)} **a**`);

    expect(countOf(html, "blockquote")).toBe(50);
    expect(html).toContain('<p dir="auto"><strong>a</strong></p>');
  });

  it("limits the tree before the parser transforms of other plugins run", () => {
    type Nested = { children?: Nested[] };
    let height = 0;
    function measureAtParse(this: { data(): object }) {
      const data: { fromMarkdownExtensions?: unknown[] } = this.data();
      (data.fromMarkdownExtensions ??= []).push({
        transforms: [
          (tree: Nested) => {
            for (
              let node: Nested | undefined = tree;
              node;
              node = node.children?.[0]
            ) {
              height++;
            }
          },
        ],
      });
    }

    render(`${">".repeat(4_000)} a`, { remarkPlugins: [measureAtParse] });

    expect(height).toBeGreaterThan(50);
    expect(height).toBeLessThan(110);
  });
});

describe("MarkdownTextPrimitive direction defaults", () => {
  it("gives prose blocks an automatic direction", () => {
    mocks.messagePartText = {
      type: "text",
      text: "# Title\n\nParagraph\n\n- item\n\n> quote",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);

    expect(html).toContain('<h1 dir="auto">Title</h1>');
    expect(html).toContain('<p dir="auto">Paragraph</p>');
    expect(html).toContain('<li dir="ltr">item</li>');
    expect(html).toContain('<blockquote dir="ltr">');
  });

  it("resolves list item and quote direction from their text", () => {
    // Loose items and quotes wrap their text in a paragraph that carries its
    // own dir; dir="auto" on the container would skip that paragraph and
    // fall back to the inherited direction, stranding the marker/border.
    mocks.messagePartText = {
      type: "text",
      text: "- \u05e9\u05dc\u05d5\u05dd\n\n- \u05e2\u05d5\u05dc\u05dd\n\n> \u0645\u0631\u062d\u0628\u0627",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);

    expect(html).toContain('<li dir="rtl">');
    expect(html).toContain('<blockquote dir="rtl">');
  });

  it("hands the resolved direction to a caller's own list item and quote", () => {
    mocks.messagePartText = {
      type: "text",
      text: "- \u05e9\u05dc\u05d5\u05dd\n\n- hello\n\n> \u0645\u0631\u062d\u0628\u0627",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(
      <MarkdownTextPrimitive
        components={{
          p: ({ node: _node, ...props }) => <p dir="auto" {...props} />,
          li: ({ node: _node, ...props }) => <li dir="auto" {...props} />,
          blockquote: ({ node: _node, ...props }) => (
            <blockquote dir="auto" {...props} />
          ),
        }}
      />,
    );

    expect(html).toContain('<li dir="rtl">\n<p dir="auto">שלום</p>');
    expect(html).toContain('<li dir="ltr">\n<p dir="auto">hello</p>');
    expect(html).toContain('<blockquote dir="rtl">');
  });

  it("does not let Arabic-Indic digits decide the direction", () => {
    // U+0661 is bidi class AN, not strong: the first letter decides.
    mocks.messagePartText = {
      type: "text",
      text: "- \u0661 API\n\n- \u0661 \u0645\u0631\u062d\u0628\u0627",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);

    expect(html).toContain('<li dir="ltr">\n<p dir="auto">١ API</p>');
    expect(html).toContain('<li dir="rtl">\n<p dir="auto">١ مرحبا</p>');
  });

  it.each([
    ["- مرحبا", '<ul dir="rtl">'],
    ["1. مرحبا", '<ol dir="rtl">'],
    ["- مرحبا\n- Hello", "<ul>"],
  ])(
    "keeps native list indentation on the marker side for %s",
    (text, list) => {
      mocks.messagePartText = {
        type: "text",
        text,
        status: { type: "complete" },
      };
      expect(renderToStaticMarkup(<MarkdownTextPrimitive />)).toContain(list);
    },
  );

  it("resolves Adlam prose in quotes and lists", () => {
    mocks.messagePartText = {
      type: "text",
      text: "> 𞤀 API\n\n- 𞤀 API",
      status: { type: "complete" },
    };
    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);
    expect(html).toContain('<blockquote dir="rtl">');
    expect(html).toContain('<li dir="rtl">');
  });

  it.each([
    ["१ שלום", "ltr"],
    ["\u200fAPI", "rtl"],
    ["𐠀 API", "rtl"],
    ["\u0830API", "rtl"],
  ])("uses the first strong character in %s", (text, dir) => {
    mocks.messagePartText = {
      type: "text",
      text: "> " + text,
      status: { type: "complete" },
    };
    expect(renderToStaticMarkup(<MarkdownTextPrimitive />)).toContain(
      `<blockquote dir="${dir}">`,
    );
  });

  it("skips independently directed descendants", () => {
    const inject = () => (tree: Root) => {
      tree.children.push({
        type: "element",
        tagName: "blockquote",
        properties: {},
        children: [
          {
            type: "element",
            tagName: "span",
            properties: { dir: "ltr" },
            children: [{ type: "text", value: "API" }],
          },
          { type: "text", value: " שלום" },
        ],
      });
    };
    expect(
      renderToStaticMarkup(<MarkdownTextPrimitive rehypePlugins={[inject]} />),
    ).toContain('<blockquote dir="rtl">');
  });

  it("lets strong RTL punctuation decide the direction", () => {
    // U+05BE is punctuation but bidi class R, so it is the first strong
    // character even though a Latin letter follows it.
    mocks.messagePartText = {
      type: "text",
      text: "- \u05beAPI",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);

    expect(html).toContain('<li dir="rtl">');
  });

  it("takes quote and loose list direction from prose after inline code", () => {
    mocks.messagePartText = {
      type: "text",
      text: "> `foo()` \u0645\u0631\u062d\u0628\u0627\n\n- `\u05e9\u05dc\u05d5\u05dd` Hello\n\n  More",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);

    expect(html).toContain('<blockquote dir="rtl">');
    expect(html).toContain('<li dir="ltr">');
  });

  it("follows inline code when a quote or item holds nothing else", () => {
    mocks.messagePartText = {
      type: "text",
      text: "> `\u05e9\u05dc\u05d5\u05dd`\n\n- `\u0645\u0631\u062d\u0628\u0627`",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);

    expect(html).toContain('<blockquote dir="rtl">');
    expect(html).toContain('<li dir="rtl">');
  });

  it("gives inline code its own direction but not fenced code", () => {
    mocks.messagePartText = {
      type: "text",
      text: "\u0645\u0631\u062d\u0628\u0627 `foo()`\n\n```\nfoo()\n```",
      status: { type: "complete" },
    };

    const html = renderToStaticMarkup(<MarkdownTextPrimitive />);

    expect(html).toContain('<code dir="auto">foo()</code>');
    expect(html).not.toContain("<pre dir=");
  });

  it("lets a caller component replace the direction default", () => {
    mocks.messagePartText = {
      type: "text",
      text: "Paragraph",
      status: { type: "complete" },
    };
    const UserP = ({
      node: _,
      ...props
    }: ComponentProps<"p"> & { node?: Element | undefined }) => (
      <p className="user-p" {...props} />
    );

    const html = renderToStaticMarkup(
      <MarkdownTextPrimitive components={{ p: UserP }} />,
    );

    expect(html).toContain('<p class="user-p">Paragraph</p>');
    expect(html).not.toContain('dir="auto"');
  });
});
