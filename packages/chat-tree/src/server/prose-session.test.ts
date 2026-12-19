import { describe, expect, it } from "vitest";
import { LONG_ANSWER, pieces } from "../__tests__/model.ts";
import { proseOf } from "./prose.ts";
import { proseSession } from "./prose-session.ts";

/** Streams `text` in deltas of `size` characters, then ends it. */
async function stream(text: string, size: number) {
  const parse = proseSession();
  let so = "";
  for (const delta of pieces(text, size)) await parse((so += delta), false);
  return parse(text, true);
}

it("streams the long answer into the same hast a full parse makes, keeping each settled block's object", async () => {
  const parse = proseSession();
  let text = "";
  let hast: Awaited<ReturnType<typeof parse>> = [];
  let first: unknown;
  for (const delta of pieces(LONG_ANSWER)) {
    text += delta;
    hast = await parse(text, false);
    if (first === undefined && hast.length > 2) first = hast[0];
  }
  hast = await parse(text, true);
  expect(hast[0]).toBe(first);
  expect(hast).toEqual(await proseOf(LONG_ANSWER));
});

it("closes syntax left open at the end only until the text ends", async () => {
  const parse = proseSession();
  expect(await parse("**bold", false)).toEqual([
    {
      type: "element",
      tagName: "p",
      properties: {},
      children: [
        {
          type: "element",
          tagName: "strong",
          properties: {},
          children: [{ type: "text", value: "bold" }],
        },
      ],
    },
  ]);
  expect(await parse("**bold", true)).toEqual(await proseOf("**bold"));
});

const SAME = {
  "a code fence opened and closed across deltas":
    "Before\n\n```ts\nconst a = 1;\n\nconst b = 2;\n```\n\n~~~py\nx = 1\n~~~\n\nAfter",
  "a code fence the text ends inside": "Run:\n\n```bash\nnpm test",
  "nested lists":
    "- a\n  - b\n    - c\n  - d\n- e\n\n1. one\n   1. inner\n2. two",
  "a loose list and task lists": "- a\n\n- b\n  - c\n\n* [x] done\n* [ ] todo",
  tables:
    "| a | b | c |\n| :-- | :-: | --: |\n| 1 | 2 |\n| x | **y** | `z` |\n\n| head | only |\n| - | - |",
  "block quotes": "> one\n> two\n>\n> > nested\n> - item\n\nafter",
  "HTML blocks and inline HTML":
    "<div>\n*hi*\n</div>\n\ntext <b>bold</b> end\n\n<!-- note -->\nafter",
  "setext headings": "Title\n=====\n\nSub\n---\n\npara\nline\n---",
  "link reference definitions defined after use":
    'See [foo] and [bar][].\n\n[foo]: https://a.example "A"\n[bar]: https://b.example',
  "multi-byte characters": "Hi 😀 there 👍🏽 **bold 🎉** 中文",
};

describe("matches the full parse once the text ends", () => {
  it.each(Object.entries(SAME))("%s", async (_, text) => {
    const full = await proseOf(text);
    for (const size of [1, 2, 3, 7])
      expect(await stream(text, size)).toEqual(full);
  });

  it("a delta that splits a character in two", async () => {
    const text = "Hi 😀 **there**";
    const parse = proseSession();
    await parse(text.slice(0, 4), false);
    expect(text.charCodeAt(3)).toBe(0xd83d);
    expect(await parse(text, true)).toEqual(await proseOf(text));
  });
});

describe("differs from the full parse", () => {
  it("CRLF: the full parse keeps a carriage return inside text, which draws the same", async () => {
    const text = "# H\r\n\r\npara one\r\nline two\r\n\r\n- a\r\n- b\r\n";
    // A delta that ends between \r and \n is included by size 1.
    for (const size of [1, 2, 3])
      expect(await stream(text, size)).toEqual(
        await proseOf(text.replaceAll("\r\n", "\n")),
      );
    expect(await stream(text, 3)).not.toEqual(await proseOf(text));
  });

  it("math, unsafe links, and a soft break between inline elements in a tight list item", async () => {
    expect(await stream("$x^2$", 2)).toEqual([
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [
          {
            type: "element",
            tagName: "code",
            properties: { className: ["language-math", "math-inline"] },
            children: [{ type: "text", value: "x^2" }],
          },
        ],
      },
    ]);
    expect(await proseOf("$x^2$")).toEqual([
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [{ type: "text", value: "$x^2$" }],
      },
    ]);

    const unsafe = "[x](javascript:alert(1))";
    expect(await stream(unsafe, 2)).toEqual([
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [{ type: "text", value: unsafe }],
      },
    ]);
    expect(await proseOf(unsafe)).toMatchObject([
      { children: [{ tagName: "a", properties: { href: "" } }] },
    ]);

    // The full parse drops the newline between `*a*` and `*b*`, so they draw run together.
    const tight = "- *a*\n  *b*";
    const [li] = ((await stream(tight, 2))[0] as { children: unknown[] })
      .children as { children: unknown[] }[];
    const [fullLi] = ((await proseOf(tight))[0] as { children: unknown[] })
      .children as { children: unknown[] }[];
    expect(li!.children).toHaveLength(3);
    expect(fullLi!.children).toHaveLength(2);
  });
});
