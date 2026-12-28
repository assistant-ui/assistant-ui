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
    const checkbox = (checked: boolean, ariaLabel: string) => ({
      type: "element",
      tagName: "input",
      properties: { type: "checkbox", checked, disabled: true, ariaLabel },
      children: [],
    });
    expect(markdownToHast("- [x] a\n- [ ] b")).toMatchObject([
      {
        tagName: "ul",
        properties: { className: ["contains-task-list"] },
        children: [
          {
            properties: { className: ["task-list-item"] },
            children: [checkbox(true, "a"), t(" "), t("a")],
          },
          {
            properties: { className: ["task-list-item"] },
            children: [checkbox(false, "b"), t(" "), t("b")],
          },
        ],
      },
    ]);
    expect(markdownToHast("- [x] a\n\n  more")).toMatchObject([
      {
        children: [
          { children: [p(checkbox(true, "a"), t(" "), t("a")), p(t("more"))] },
        ],
      },
    ]);
  });

  it("names a task's checkbox after the text it draws, and leaves one without text unnamed", () => {
    const names = (nodes: ReturnType<typeof markdownToHast>): unknown[] =>
      nodes.flatMap((node) =>
        node.type !== "element"
          ? []
          : node.tagName === "input"
            ? [node.properties["ariaLabel"]]
            : names(node.children),
      );
    expect(
      names(
        markdownToHast(
          "- [x] ship *the* `cli` <b>now</b>\n  - [ ] nested\n- [ ] <br>",
        ),
      ),
    ).toEqual(["ship the cli now", "nested", undefined]);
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

  it("draws a link or image `allowUrl` refuses as plain text, as written", () => {
    expect(
      markdownToHast("[a](/x) ![b](/y) [c](https://c.example)", {
        allowUrl: (url) => url.startsWith("https:"),
      }),
    ).toEqual([
      p(t("[a](/x) ![b](/y) "), {
        type: "element",
        tagName: "a",
        properties: { href: "https://c.example" },
        children: [t("c")],
      }),
    ]);
  });

  it("numbers footnotes by first reference and draws the referenced ones in a section", () => {
    const [paragraph, section] = markdownToHast(
      "A[^b] B[^a] C[^b]\n\n[^a]: note a\n[^b]: note b\n[^unused]: x",
    );
    expect(paragraph).toMatchObject({
      children: [
        t("A"),
        {
          tagName: "sup",
          children: [
            {
              properties: {
                href: "#user-content-fn-b",
                id: "user-content-fnref-b",
              },
              children: [t("1")],
            },
          ],
        },
        t(" B"),
        {
          tagName: "sup",
          children: [
            { properties: { id: "user-content-fnref-a" }, children: [t("2")] },
          ],
        },
        t(" C"),
        {
          tagName: "sup",
          children: [
            {
              properties: { id: "user-content-fnref-b-2" },
              children: [t("1")],
            },
          ],
        },
      ],
    });
    expect(section).toMatchObject({
      tagName: "section",
      children: [
        { tagName: "h2" },
        {
          tagName: "ol",
          children: [
            {
              properties: { id: "user-content-fn-b" },
              children: [
                {
                  children: [
                    t("note b "),
                    { tagName: "a" },
                    t(" "),
                    { tagName: "a", children: [t("↩"), { tagName: "sup" }] },
                  ],
                },
              ],
            },
            {
              properties: { id: "user-content-fn-a" },
              children: [{ children: [t("note a "), { tagName: "a" }] }],
            },
          ],
        },
      ],
    });
  });
});

describe("idPrefix", () => {
  it("starts every footnote id and link with it, in one parse and in a session", () => {
    const text = "A[^1]\n\n[^1]: note";
    const ids = (nodes: unknown[]): string[] =>
      nodes.flatMap((node) => {
        const { properties = {}, children = [] } = node as {
          properties?: Record<string, unknown>;
          children?: unknown[];
        };
        return [
          ...["id", "href", "ariaDescribedBy"].flatMap((key) =>
            properties[key] === undefined ? [] : [String(properties[key])],
          ),
          ...ids(children),
        ];
      });
    const expected = [
      "m1-fnref-1",
      "#m1-fn-1",
      "m1-footnote-label",
      "m1-footnote-label",
      "m1-fn-1",
      "#m1-fnref-1",
    ];
    expect(ids(markdownToHast(text, { idPrefix: "m1-" }))).toEqual(expected);
    expect(
      ids(
        createMarkdownHastSession({ idPrefix: "m1-" }).update(text, {
          final: true,
        }).children,
      ),
    ).toEqual(expected);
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

describe("createMarkdownHastSession footnotes", () => {
  it("draws a reference once a later delta defines its note, and keeps the section until the notes change", () => {
    const session = createMarkdownHastSession();
    expect(session.update("Claim[^1].\n\n").children).toEqual([
      p(t("Claim[^1].")),
    ]);
    const defined = session.update("Claim[^1].\n\n[^1]: Wiki");
    expect(defined.children).toMatchObject([
      { children: [t("Claim"), { tagName: "sup" }, t(".")] },
      { tagName: "section" },
    ]);
    expect(defined.fresh).toContain(defined.children[1]);
    expect(session.update("Claim[^1].\n\n[^1]: Wiki").children[1]).toBe(
      defined.children[1],
    );
    expect(
      session.update("Claim[^1].\n\n[^1]: Wikipedia", { final: true }).children,
    ).toEqual(markdownToHast("Claim[^1].\n\n[^1]: Wikipedia"));
  });
});

describe("createMarkdownHastSession open footnotes", () => {
  it.each([
    ["emphasis", "Claim[^1].\n\n[^1]: a **bo", "Claim[^1].\n\n[^1]: a **bo**"],
    ["a code span", "Claim[^1].\n\n[^1]: a `bo", "Claim[^1].\n\n[^1]: a `bo`"],
    [
      "a link",
      "Claim[^1].\n\n[^1]: a [bo](https://exa",
      "Claim[^1].\n\n[^1]: a bo",
    ],
    [
      "a later paragraph of the note",
      "Claim[^1].\n\n[^1]: a\n\n    b **bo",
      "Claim[^1].\n\n[^1]: a\n\n    b **bo**",
    ],
    [
      "a note numbered before the one above it",
      "A[^b] B[^a]\n\n[^a]: **a\n[^b]: **bo",
      "A[^b] B[^a]\n\n[^a]: \\*\\*a\n[^b]: **bo**",
    ],
    [
      "a note defined in a list item",
      "- Claim[^1].\n\n  [^1]: a **bo",
      "- Claim[^1].\n\n  [^1]: a **bo**",
    ],
  ])("closes %s until final", (_, open, closed) => {
    const session = createMarkdownHastSession();
    expect(session.update(open).children).toEqual(markdownToHast(closed));
    expect(session.update(open, { final: true }).children).toEqual(
      markdownToHast(open),
    );
  });

  it.each([
    ["a note starts", "a **b[^1]\n\n[^1]:"],
    ["a note has text", "a **b[^1]\n\n[^1]: note"],
    ["a paragraph follows the note", "a[^1]\n\n[^1]: **note\n\nafter"],
  ])("leaves text before the end as written once %s", (_, text) => {
    expect(createMarkdownHastSession().update(text).children).toEqual(
      markdownToHast(text),
    );
  });
});

describe("createMarkdownHastSession footnote identity", () => {
  it("keeps the section while text after the notes grows, and makes a new one when a note or its references change", () => {
    const session = createMarkdownHastSession();
    let text = "Claim[^1].\n\n[^1]: note **b**\n\nMore";
    const first = session.update(text);
    const section = first.children.at(-1);
    expect(section).toMatchObject({ tagName: "section" });
    expect(first.fresh).toContain(section);

    for (const delta of [" text", ".\n\n", "```ts\nx", "\n```\n\nEnd"]) {
      const next = session.update((text += delta));
      expect(next.children.at(-1)).toBe(section);
      expect(next.fresh).not.toContain(section);
    }
    expect(session.update(text, { final: true }).children.at(-1)).toBe(section);

    const referenced = session.update((text += "[^1]"));
    expect(referenced.children.at(-1)).not.toBe(section);
    expect(referenced.fresh).toContain(referenced.children.at(-1));
    expect(referenced.children).toEqual(markdownToHast(text));

    const edited = session.update(text.replace("note", "fact"));
    expect(edited.fresh).toContain(edited.children.at(-1));
    expect(edited.children).toEqual(
      markdownToHast(text.replace("note", "fact")),
    );
  });

  it("does not reuse a note whose escapes changed", () => {
    const session = createMarkdownHastSession();
    session.update("a[^1]\n\n[^1]: \\*b");
    expect(session.update("a[^1]\n\n[^1]: *b").children).toEqual(
      markdownToHast("a[^1]\n\n[^1]: *b*"),
    );
  });
});

it("a footnote label with a lone surrogate parses", () => {
  const hast = markdownToHast("a[^\ud83d]\n\n[^\ud83d]: note");
  expect(JSON.stringify(hast)).toContain("#user-content-fn-%EF%BF%BD");
});
