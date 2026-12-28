import { describe, expect, it } from "vitest";
import { LONG_ANSWER, pieces } from "../__tests__/model.ts";
import { ConversationBuilder, emptyConversation } from "./builder.ts";
import { proseOf } from "./prose.ts";
import { proseSession } from "./prose-session.ts";

/** Streams `text` in deltas of `size` characters, then ends it. */
async function stream(text: string, size: number) {
  const parse = proseSession();
  let so = "";
  for (const delta of pieces(text, size)) await parse((so += delta), false);
  return parse(text, true);
}

it("streams the long answer into the same hast a whole parse makes, keeping each settled block's object", async () => {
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

/** Texts streamed in deltas give the same hast as parsing the whole text once it ends. */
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
  "math, inline and in a block":
    "$x^2$ and $$y$$ in a line\n\n$$\na + b\n$$\n\nend",
  "a footnote defined after its use":
    "Claim[^1] more.\n\nThen[^1].\n\n[^1]: Wikipedia",
  "footnotes out of order, referenced twice, continued, and unused":
    "A[^b] B[^a] C[^b]\n\n[^a]: note a\n[^b]: note b\n\n    more b\n[^unused]: x",
  "a footnote label in another case": "Case[^A]\n\n[^a]: lower",
  "a footnote referenced inside another":
    "Note[^n] inside[^m]\n\n[^n]: see[^m]\n[^m]: m",
  "unsafe links and images, drawn as plain text as written":
    "[x](javascript:alert(1)) and [*a* b](/relative) and ![i](data:image/png;base64,AA) <ftp://a.b> end\n\nline  \n[x](javascript:y) b",
  "safe links: absolute, same-page, and autolinks":
    "[ok](https://a.example) [frag](#top) <https://b.example> www.example.org me@example.org",
};

describe("streamed, the same hast as a whole parse once the text ends", () => {
  it.each(Object.entries(SAME))("%s", async (_, text) => {
    const whole = await proseOf(text);
    for (const size of [1, 2, 3, 7])
      expect(await stream(text, size)).toEqual(whole);
  });

  it("a delta that splits a character in two", async () => {
    const text = "Hi 😀 **there**";
    const parse = proseSession();
    await parse(text.slice(0, 4), false);
    expect(text.charCodeAt(3)).toBe(0xd83d);
    expect(await parse(text, true)).toEqual(await proseOf(text));
  });

  it("a footnote split across deltas draws its reference and note as soon as the note is defined", async () => {
    const parse = proseSession();
    let text = "";
    const drawn: unknown[] = [];
    for (const delta of ["Claim[", "^1", "] more.\n\n[^", "1]: Wiki", "pedia"])
      drawn.push(await parse((text += delta), false));
    expect(drawn[2]).toEqual([
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [{ type: "text", value: "Claim[^1] more." }],
      },
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [{ type: "text", value: "[^" }],
      },
    ]);
    expect(drawn[3]).toEqual(await proseOf("Claim[^1] more.\n\n[^1]: Wiki"));
    expect(await parse(text, true)).toEqual(await proseOf(text));
  });

  it("CRLF and lone CR: line endings become \n before the parse", async () => {
    const text =
      "# H\r\n\r\npara one\r\nline two\r\rafter\r\n\r\n- a\r\n- b\r\n";
    const lf = await proseOf(text.replace(/\r\n?/g, "\n"));
    for (const parser of [
      proseSession,
      (id: string) => (markdown: string) => proseOf(markdown, id),
    ])
      // Size 1 includes a delta that ends between \r and \n.
      for (const size of [1, 2, 3]) {
        const builder = new ConversationBuilder(emptyConversation("c"), {
          parser,
        });
        for (const delta of pieces(text, size)) {
          builder.appendText("prose", "t", delta);
          await builder.parse();
        }
        builder.endTexts();
        await builder.parse();
        expect(builder.tree.children[0]!.children[0]!.children).toEqual(lf);
      }
  });
});

describe("draws", () => {
  const p = (...children: unknown[]) => ({
    type: "element",
    tagName: "p",
    properties: {},
    children,
  });
  const t = (value: string) => ({ type: "text", value });
  const math = (value: string, display = false) => ({
    type: "element",
    tagName: "code",
    properties: {
      className: ["language-math", display ? "math-display" : "math-inline"],
    },
    children: [t(value)],
  });

  it("math written \\(…\\) or \\[…\\] as math", async () => {
    const text = "\\(x\\) and \\[y\\]";
    expect(await stream(text, 2)).toEqual([
      p(math("x"), t(" and "), math("y")),
    ]);
  });

  it("dollar amounts as text", async () => {
    const text = "costs $5 to $10 today";
    expect(await stream(text, 2)).toEqual([p(t(text))]);
  });

  it("a reference definition to an unsafe URL as text, as written", async () => {
    const text = "[x][r] text\n\n[r]: /relative";
    expect(await stream(text, 2)).toEqual([
      p(t("[x][r] text")),
      p(t("[r]: /relative")),
    ]);
  });

  it("a bare www. address links only with a known top-level domain (linkify-it)", async () => {
    const text = "see www.c.example";
    expect(await stream(text, 2)).toEqual([p(t(text))]);
  });

  it("a soft break between inline elements in a tight list item", async () => {
    const tight = "- *a*\n  *b*";
    const [li] = ((await stream(tight, 2))[0] as { children: unknown[] })
      .children as { children: unknown[] }[];
    const em = (value: string) => ({
      type: "element",
      tagName: "em",
      properties: {},
      children: [t(value)],
    });
    expect(li!.children).toEqual([em("a"), t("\n"), em("b")]);
  });
});

it("scopes footnote ids per text, so two messages' [^1] each link to their own note", async () => {
  const builder = new ConversationBuilder(emptyConversation("c"));
  for (const id of ["a", "b"]) {
    builder.startAssistant(id);
    builder.appendText("prose", "t", "Claim[^1].\n\n[^1]: note");
    builder.endTexts();
    builder.addUserMessage("next");
  }
  await builder.parse();
  const ids = (node: unknown): string[] => {
    const { properties, children = [] } = node as {
      properties?: { id?: string; href?: string };
      children?: unknown[];
    };
    return [
      ...(properties?.id ? [properties.id] : []),
      ...(properties?.href ? [properties.href] : []),
      ...children.flatMap(ids),
    ];
  };
  const [first, second] = [0, 2].map((m) =>
    ids(builder.tree.children[m]!.children[0]),
  );
  expect(first).toEqual([
    "user-content-c:0-0-fnref-1",
    "#user-content-c:0-0-fn-1",
    "user-content-c:0-0-footnote-label",
    "user-content-c:0-0-fn-1",
    "#user-content-c:0-0-fnref-1",
  ]);
  expect(second).toEqual(first!.map((id) => id.replace("c:0-0", "c:2-0")));
});

it("gives every conversation id footnote ids of its own", async () => {
  const idsOf = async (id: string) => {
    const builder = new ConversationBuilder(emptyConversation(id));
    builder.appendText("prose", "t", "Claim[^1].\n\n[^1]: note");
    await builder.parse();
    return JSON.stringify(builder.tree.children[0]!.children);
  };
  const ids = [
    "c",
    "c-0",
    "c:0",
    "\ud83d",
    "\ude00",
    "\ud83d\ude00",
    "\ufffd",
    "%uD83D",
  ];
  expect(new Set(await Promise.all(ids.map(idsOf))).size).toBe(ids.length);
});
