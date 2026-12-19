import { describe, expect, it } from "vitest";
import { createMarkdownHastSession, markdownToHast } from "./hast";

const p = (...children: unknown[]) => ({
  type: "element",
  tagName: "p",
  properties: {},
  children,
});
const t = (value: string) => ({ type: "text", value });

describe("markdownToHast", () => {
  it("joins soft-broken text into one node and keeps a hard break's newline apart", () => {
    expect(markdownToHast("a\nb  \nc")).toEqual([
      p(
        t("a\nb"),
        { type: "element", tagName: "br", properties: {}, children: [] },
        t("\n"),
        t("c"),
      ),
    ]);
  });

  it("leaves raw HTML out", () => {
    expect(markdownToHast("<div>\nx\n</div>\n\na <b>b</b>")).toEqual([
      p(t("a "), t("b")),
    ]);
  });

  it("draws task lists, tight and loose, as mdast-util-to-hast does", () => {
    const checkbox = (checked: boolean) => ({
      type: "element",
      tagName: "input",
      properties: { type: "checkbox", checked, disabled: true },
      children: [],
    });
    expect(markdownToHast("- [x] a\n- [ ] b")).toMatchObject([
      {
        tagName: "ul",
        properties: { className: ["contains-task-list"] },
        children: [
          {
            properties: { className: ["task-list-item"] },
            children: [checkbox(true), t(" "), t("a")],
          },
          { children: [checkbox(false), t(" "), t("b")] },
        ],
      },
    ]);
    expect(markdownToHast("- [x] a\n\n  more")).toMatchObject([
      {
        children: [
          { children: [p(checkbox(true), t(" "), t("a")), p(t("more"))] },
        ],
      },
    ]);
  });

  it("gives every table row a cell per column, aligned", () => {
    const [table] = markdownToHast("| a | b |\n| :-: | - |\n| 1 |");
    expect(table).toMatchObject({
      tagName: "table",
      children: [
        { tagName: "thead" },
        {
          tagName: "tbody",
          children: [
            {
              children: [
                {
                  tagName: "td",
                  properties: { align: "center" },
                  children: [t("1")],
                },
                { tagName: "td", properties: {}, children: [] },
              ],
            },
          ],
        },
      ],
    });
  });

  it("keeps a code block's language and meta, without its last newline", () => {
    expect(markdownToHast("```ts title=a\nx\n```")).toEqual([
      {
        type: "element",
        tagName: "pre",
        properties: {},
        children: [
          {
            type: "element",
            tagName: "code",
            properties: { className: ["language-ts"] },
            data: { meta: "title=a" },
            children: [t("x")],
          },
        ],
      },
    ]);
  });

  it("rewrites link and image URLs with `url`", () => {
    expect(
      markdownToHast("[a](/x) ![b](/y)", { url: (u) => `https://h${u}` }),
    ).toMatchObject([
      {
        children: [
          { tagName: "a", properties: { href: "https://h/x" } },
          t(" "),
          { tagName: "img", properties: { src: "https://h/y", alt: "b" } },
        ],
      },
    ]);
  });
});

describe("createMarkdownHastSession", () => {
  it("converts each settled block once and closes open syntax until final", () => {
    const session = createMarkdownHastSession();
    const first = session.update("# A\n\nsome **bo");
    expect(first.fresh).toEqual(first.children);
    expect(first.children[1]).toMatchObject({
      children: [t("some "), { tagName: "strong" }],
    });

    const next = session.update("# A\n\nsome **bo\n\nmore");
    expect(next.children[0]).toBe(first.children[0]);
    expect(next.fresh).not.toContain(next.children[0]);

    const final = session.update("# A\n\nsome **bo\n\nmore", { final: true });
    expect(final.children[0]).toBe(first.children[0]);
    expect(final.children[1]).toEqual(p(t("some **bo")));
    expect(final.children).toEqual(markdownToHast("# A\n\nsome **bo\n\nmore"));
  });
});
