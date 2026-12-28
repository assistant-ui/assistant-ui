import spec from "commonmark-spec";
import { expect, test } from "vitest";
import type { InlineNode, RootNode } from "./ast";
import { parseMarkdown } from "./parse";
import { createMarkdownSession } from "./session";

const streamed = (text: string) => createMarkdownSession().update(text);

const inlines = (root: RootNode): InlineNode[] => {
  const block = root.children.at(-1);
  if (block?.type !== "paragraph") throw new Error("Expected a paragraph");
  return block.children;
};

test.each<[string, InlineNode[]]>([
  [
    "Say **bold",
    [
      { type: "text", value: "Say " },
      { type: "strong", children: [{ type: "text", value: "bold" }] },
    ],
  ],
  [
    "Say *it",
    [
      { type: "text", value: "Say " },
      { type: "emphasis", children: [{ type: "text", value: "it" }] },
    ],
  ],
  [
    "***both",
    [
      {
        type: "strong",
        children: [
          { type: "emphasis", children: [{ type: "text", value: "both" }] },
        ],
      },
    ],
  ],
  [
    "~~gone",
    [{ type: "strikethrough", children: [{ type: "text", value: "gone" }] }],
  ],
  [
    "Run `npm i",
    [
      { type: "text", value: "Run " },
      { type: "codeSpan", value: "npm i" },
    ],
  ],
  [
    "**a *b",
    [
      {
        type: "strong",
        children: [
          { type: "text", value: "a " },
          { type: "emphasis", children: [{ type: "text", value: "b" }] },
        ],
      },
    ],
  ],
  [
    "**bold `code` more",
    [
      {
        type: "strong",
        children: [
          { type: "text", value: "bold " },
          { type: "codeSpan", value: "code" },
          { type: "text", value: " more" },
        ],
      },
    ],
  ],
  [
    "Say **`code`",
    [
      { type: "text", value: "Say " },
      { type: "strong", children: [{ type: "codeSpan", value: "code" }] },
    ],
  ],
  ["Hello **", [{ type: "text", value: "Hello " }]],
  ["See [docs](https://exa", [{ type: "text", value: "See docs" }]],
  ["See ![chart](https://exa", [{ type: "text", value: "See " }]],
  [
    "See [**docs**](https://exa",
    [
      { type: "text", value: "See " },
      { type: "strong", children: [{ type: "text", value: "docs" }] },
    ],
  ],
  ["See ![**chart**](https://exa", [{ type: "text", value: "See " }]],
])("%j renders closed while streaming", (source, expected) => {
  expect(inlines(streamed(source))).toEqual(expected);
});

test.each<[string, string]>([
  [String.raw`Use \*literal`, "Use *literal"],
  ["Use &#42;literal", "Use *literal"],
  [String.raw`Use \_literal`, "Use _literal"],
  [String.raw`Use \~\~literal`, "Use ~~literal"],
  ["Use \\`literal", "Use `literal"],
  [String.raw`Use \[label](/docs`, "Use [label](/docs"],
  [String.raw`Use [label\](/docs`, "Use [label](/docs"],
  ["Use [label]&#40;/docs", "Use [label](/docs"],
])("%j preserves literal punctuation while streaming", (source, value) => {
  const session = createMarkdownSession();
  expect(inlines(session.update(source))).toEqual([{ type: "text", value }]);
  expect(inlines(session.update(source, { final: true }))).toEqual([
    { type: "text", value },
  ]);
});

test.each<[string, InlineNode[]]>([
  [
    String.raw`Use \*literal *emphasis`,
    [
      { type: "text", value: "Use *literal " },
      { type: "emphasis", children: [{ type: "text", value: "emphasis" }] },
    ],
  ],
  [
    String.raw`Use *emphasis \*literal`,
    [
      { type: "text", value: "Use " },
      {
        type: "emphasis",
        children: [{ type: "text", value: "emphasis *literal" }],
      },
    ],
  ],
  [
    String.raw`Use &#42;literal *emphasis`,
    [
      { type: "text", value: "Use *literal " },
      { type: "emphasis", children: [{ type: "text", value: "emphasis" }] },
    ],
  ],
  [
    String.raw`Use \\*emphasis`,
    [
      { type: "text", value: "Use \\" },
      { type: "emphasis", children: [{ type: "text", value: "emphasis" }] },
    ],
  ],
  [
    String.raw`See [\*literal](/docs`,
    [{ type: "text", value: "See *literal" }],
  ],
  [
    String.raw`See [**docs** \*literal](/docs`,
    [
      { type: "text", value: "See " },
      { type: "strong", children: [{ type: "text", value: "docs" }] },
      { type: "text", value: " *literal" },
    ],
  ],
  [String.raw`See \![docs](/docs`, [{ type: "text", value: "See !docs" }]],
  [String.raw`See [label](/a\)b`, [{ type: "text", value: "See label" }]],
])("%j completes only the unescaped syntax", (source, expected) => {
  expect(inlines(streamed(source))).toEqual(expected);
});

test("literal escapes stay literal as a stream completes its formatting", () => {
  const session = createMarkdownSession();
  expect(inlines(session.update(String.raw`Use \*literal *em`))).toEqual([
    { type: "text", value: "Use *literal " },
    { type: "emphasis", children: [{ type: "text", value: "em" }] },
  ]);
  const source = String.raw`Use \*literal *emphasis*`;
  const expected: InlineNode[] = [
    { type: "text", value: "Use *literal " },
    { type: "emphasis", children: [{ type: "text", value: "emphasis" }] },
  ];
  expect(inlines(session.update(source))).toEqual(expected);
  expect(inlines(session.update(source, { final: true }))).toEqual(expected);
});

test("task-label completion preserves literal punctuation after removing the marker", () => {
  const list = streamed(String.raw`- [x] \*literal *emphasis`).children[0];
  expect(list?.type === "list" && list.children[0]).toEqual({
    type: "listItem",
    checked: true,
    lines: { start: 0, end: 1 },
    children: [
      {
        type: "paragraph",
        lines: { start: 0, end: 1 },
        children: [
          { type: "text", value: "*literal " },
          { type: "emphasis", children: [{ type: "text", value: "emphasis" }] },
        ],
      },
    ],
  });
});

test.each([
  "2 * 3",
  "snake_case_name",
  "See [1]",
  "**done**",
  "This runs in O(n*m) time",
  "𝑥*`code`",
  "𝟙_`code`",
  "foo****`code`",
  "foo~~~~`code`",
  "Compute 2*$x$ + 1",
  "Use foo_`bar`",
  "Prices may vary*[1](https://example.com)",
  "Press the ` key to toggle",
  "Prices may vary*. See below",
  "| a |\n| - |\n| **b |",
  "| a |\n| - |\n| **b\n",
  "# **Title\n",
  "**Title\n===",
  "> | a |\n> | - |\n> | **b |\n> ",
  "> # **Title\n> ",
  "> **Title\n> ===",
])("%j is left as parsed", (source) => {
  const session = createMarkdownSession();
  expect(session.update(source)).toBe(session.update(source, { final: true }));
});

test("the final update and a text ending in a blank line are not closed", () => {
  expect(
    inlines(createMarkdownSession().update("**bold", { final: true })),
  ).toEqual([{ type: "text", value: "**bold" }]);
  expect(inlines(streamed("**bold\n\n"))).toEqual([
    { type: "text", value: "**bold" },
  ]);
});

test("a line of unpaired openers nests at most four wrappers", () => {
  const nodes = inlines(streamed("*a ".repeat(5_000)));
  let depth = 0;
  for (
    let node = nodes.at(-1);
    node && "children" in node;
    node = node.children.at(-1)
  ) {
    depth++;
  }
  expect(depth).toBe(4);
});

test("only the final line of a block is closed", () => {
  expect(inlines(streamed("*a stray opener\nthen **bold"))).toEqual([
    { type: "text", value: "*a stray opener" },
    { type: "softBreak" },
    { type: "text", value: "then " },
    { type: "strong", children: [{ type: "text", value: "bold" }] },
  ]);
});

test("the streaming cell of a padded table row is closed", () => {
  const table = streamed("| a | b |\n| - | - |\n| **x").children[0];
  expect(table?.type === "table" && table.children[1]?.children).toEqual([
    {
      type: "tableCell",
      children: [{ type: "strong", children: [{ type: "text", value: "x" }] }],
    },
    { type: "tableCell", children: [] },
  ]);
});

test("the end of a list item and a table cell is closed", () => {
  const list = streamed("- one\n- **two").children[0];
  expect(list?.type === "list" && list.children[1]?.children[0]).toEqual({
    type: "paragraph",
    lines: { start: 1, end: 2 },
    children: [{ type: "strong", children: [{ type: "text", value: "two" }] }],
  });
  const table = streamed("| a |\n| - |\n| **b").children[0];
  expect(table?.type === "table" && table.children[1]?.children[0]).toEqual({
    type: "tableCell",
    children: [{ type: "strong", children: [{ type: "text", value: "b" }] }],
  });
});

test("closing projects the last block and keeps the parsed blocks for the next update", () => {
  const session = createMarkdownSession();
  const first = session.update("Intro.\n\nSay **bold\nand");
  const second = session.update("Intro.\n\nSay **bold\nand done** now");
  expect(second.children[0]).toBe(first.children[0]);
  expect(inlines(second)).toEqual([
    { type: "text", value: "Say " },
    {
      type: "strong",
      children: [
        { type: "text", value: "bold" },
        { type: "softBreak" },
        { type: "text", value: "and done" },
      ],
    },
    { type: "text", value: " now" },
  ]);
});

test("closing never throws while every CommonMark example streams, and the final update is canonical", () => {
  for (const example of spec.tests) {
    const source = example.markdown.replaceAll("→", "\t");
    const session = createMarkdownSession();
    for (let end = 1; end <= source.length; end++) {
      session.update(source.slice(0, end));
    }
    expect(session.update(source, { final: true })).toEqual(
      parseMarkdown(source),
    );
  }
});

test("a code span opener needs no flanking, only a non-space after it", () => {
  expect(inlines(streamed("Use foo`bar"))).toEqual([
    { type: "text", value: "Use foo" },
    { type: "codeSpan", value: "bar" },
  ]);
});
