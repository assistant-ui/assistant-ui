// @vitest-environment node
import type { ElementContent } from "hast";
import { describe, expect, it } from "vitest";
import { SAFE_TAGS } from "../safe-hast.ts";
import { highlight } from "./highlight.ts";
import { codeOf, proseOf } from "./markdown.ts";
import { textOf } from "./nodes.ts";
import { shellOf } from "./shell.ts";
import { toSafeHast } from "./to-safe-hast.ts";

const depthOf = (value: unknown): number =>
  typeof value === "object" && value !== null
    ? 1 + Math.max(0, ...Object.values(value).map(depthOf))
    : 0;

const nestingOf = (node: { children?: object[]; type?: string }): number =>
  (node.type === "element" ? 1 : 0) +
  Math.max(0, ...(node.children ?? []).map(nestingOf));

interface Loose {
  type?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
}
function* objectsIn(value: unknown): Generator<Loose> {
  if (typeof value !== "object" || value === null) return;
  yield value;
  for (const one of Object.values(value)) yield* objectsIn(one);
}
const elementsIn = (tree: unknown) =>
  [...objectsIn(tree)].filter(({ type }) => type === "element");
const hrefsIn = (tree: unknown) =>
  elementsIn(tree).flatMap(({ tagName, properties }) =>
    tagName === "a" ? [properties!["href"]] : [],
  );

describe("a stranger's words as safe hast", () => {
  it("keeps raw HTML as text", () => {
    const html = '<img src=x onerror=alert(1)> <b onclick="x()">hi</b>';
    for (const text of [
      `Look ${html}`,
      `<script>alert(1)</script>\n\n<style>a{}</style>`,
      `- <iframe src="https://x.dev"></iframe>`,
    ]) {
      const tree = proseOf(text);
      for (const { tagName } of elementsIn(tree))
        expect(SAFE_TAGS).toContain(tagName);
      expect(textOf(tree)).toContain(
        text.replace(/^(?:Look|-) /, "").split("\n")[0],
      );
    }
  });

  it("makes a picture a link, or its words where the address isn't safe", () => {
    const tree = proseOf(
      "![Cat](https://x.dev/c.png) ![](https://x.dev/d.png) ![Bad](data:image/png;base64,AA) [![In](https://x.dev/i.png)](https://y.dev)",
    );
    expect(hrefsIn(tree)).toEqual([
      "https://x.dev/c.png",
      "https://x.dev/d.png",
      "https://y.dev/",
    ]);
    expect(textOf(tree)).toBe("Cat https://x.dev/d.png Bad In");
  });

  it("ends a bare link before the marks around it and the words after them", () => {
    const url = "https://a.com/x";
    const text = `“${url}”은 "${url}"를 (${url})에서 «${url}», „${url}“ 「${url}」と “${url}“和`;
    const tree = proseOf(text);
    expect(hrefsIn(tree)).toEqual(Array(7).fill(url));
    expect(textOf(tree)).toBe(text);
  });

  it("reads the addresses and marks after a bare link again", () => {
    const tree = proseOf("「https://a.com/x」**と**「https://b.com/y」を");
    expect(hrefsIn(tree)).toEqual(["https://a.com/x", "https://b.com/y"]);
    expect(elementsIn(tree).map(({ tagName }) => tagName)).toContain("strong");
    expect(textOf(tree)).toBe("「https://a.com/x」と「https://b.com/y」を");
  });

  it("keeps words after a bare link that alone would be a definition", () => {
    const tree = proseOf("https://a.com/x[。]:b");
    expect(hrefsIn(tree)).toEqual(["https://a.com/x"]);
    expect(textOf(tree)).toBe("https://a.com/x[。]:b");
  });

  it("ends a bare link before a wide bracket, which begins an explanation far more often than it is in a path", () => {
    for (const rest of ["（説明）", "（日本）/details"]) {
      const tree = proseOf(`https://a.com/x${rest}`);
      expect(hrefsIn(tree)).toEqual(["https://a.com/x"]);
      expect(textOf(tree)).toBe(`https://a.com/x${rest}`);
    }
  });

  it.each([
    ["https://a.com/x[a]。", "https://a.com/x%5Ba%5D", "https://a.com/x[a]。"],
    [
      "https://a.com/x[a] ok",
      "https://a.com/x%5Ba%5D",
      "https://a.com/x[a] ok",
    ],
    ["https://a.com/x[a]", "https://a.com/x%5Ba%5D", "https://a.com/x[a]"],
    [
      "[https://a.com/x[1][2]].",
      "https://a.com/x%5B1%5D%5B2%5D",
      "[https://a.com/x[1][2]].",
    ],
    ["[https://a.com/x] ok", "https://a.com/x", "[https://a.com/x] ok"],
    ["[https://a.com/x]& ok", "https://a.com/x", "[https://a.com/x]& ok"],
    [
      "[https://a.com/x[a]]& ok",
      "https://a.com/x%5Ba%5D",
      "[https://a.com/x[a]]& ok",
    ],
    [
      "https://a.com/x[a][b]_ ok",
      "https://a.com/x%5Ba%5D%5Bb%5D",
      "https://a.com/x[a][b]_ ok",
    ],
    [
      "https://a.com/x[a](b)*. ok",
      "https://a.com/x%5Ba%5D(b)",
      "https://a.com/x[a](b)*. ok",
    ],
    [
      "https://a.com/x[a][b<c ok",
      "https://a.com/x%5Ba%5D%5Bb",
      "https://a.com/x[a][b<c ok",
    ],
    ["「www.a.com/x」と", "http://www.a.com/x", "「www.a.com/x」と"],
    [
      "https\\://a.com/x」\\*word\\*",
      "https://a.com/x",
      "https://a.com/x」*word*",
    ],
  ])("ends the link in %j whole, and its words stay", (text, url, words) => {
    const tree = proseOf(text);
    expect(hrefsIn(tree)).toEqual([new URL(url).href]);
    expect(textOf(tree)).toBe(words);
  });

  it("keeps marks inside an address in its link", () => {
    const urls = [
      "it’s",
      "a…b",
      "a“b”字",
      '?q="한국"&b',
      "L’Oréal",
      "wiki/Foo_(bar)",
      "wiki/القدس،_فلسطين",
    ].map((path) => `https://a.com/${path}`);
    expect(hrefsIn(proseOf(urls.join(" ")))).toEqual(
      urls.map((url) => new URL(url).href),
    );
  });

  it("leaves written links and code alone", () => {
    const url = "https://a.com/x”은";
    const tree = proseOf(`[${url}](${url}) <${url}> \`${url}\``);
    expect(hrefsIn(tree)).toEqual(Array(2).fill(new URL(url).href));
  });

  it("links many addresses with no space between them, and keeps every word", () => {
    const text = "https://a.b”하";
    const some = proseOf(text.repeat(100));
    expect(hrefsIn(some)).toEqual(Array(100).fill("https://a.b/"));
    expect(textOf(some)).toBe(text.repeat(100));
    const most = proseOf(text.repeat(2_000));
    expect(hrefsIn(most).length).toBeGreaterThan(0);
    expect(textOf(most)).toBe(text.repeat(2_000));
  });

  it("keeps only http, https and mailto links", () => {
    const urls = [
      "https://a.dev/x",
      "http://b.dev/",
      "mailto:a@b.dev",
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "&#106;avascript:alert(1)",
      "java&#10;script:alert(1)",
      "data:text/html,x",
      "vbscript:x",
      "file:///etc/passwd",
      "blob:https://a.dev/x",
      "//c.dev",
      "/d",
      "#e",
    ];
    const tree = proseOf(urls.map((url) => `[l](<${url}>)`).join(" "));
    expect(hrefsIn(tree)).toEqual(urls.slice(0, 3));
    expect(textOf(tree)).toBe(urls.map(() => "l").join(" "));
  });

  it("gives elements no property but those the page draws", () => {
    const tree = proseOf(
      '3. a\n4. b\n\n- [x] c\n- [ ] d\n\n| e | f |\n| :-: | - |\n| g | h[^1] |\n\n[i](https://i.dev "title")\n\n[^1]: note',
    );
    const properties = elementsIn(tree).flatMap(({ tagName, properties }) =>
      Object.keys(properties!).map((key) => `${tagName}.${key}`),
    );
    expect(new Set(properties)).toEqual(
      new Set(["ol.start", "th.align", "td.align", "a.href"]),
    );
    for (const { tagName } of elementsIn(tree))
      expect(SAFE_TAGS).toContain(tagName);
    expect(textOf(tree)).toMatch(/☑ ?c[^]*☐ ?d/);
  });

  it.each([
    ["*a **b ", "x"],
    ["[", "](https://x.dev)"],
  ])("nests %j only so deep", (open, close) => {
    const tree = proseOf(open.repeat(500) + close);
    expect(depthOf(tree)).toBeLessThan(200);
    expect(nestingOf(tree)).toBeLessThanOrEqual(60);
  });

  it.each(["> ", ">", "1. ", "- > 2) "])(
    "shows %j many times in a line as written, at once",
    (marker) => {
      const text = marker.repeat(20_000 / marker.length);
      const tree = proseOf(text);
      expect(textOf(tree)).toBe(text);
    },
  );
});

describe("prose too long to read as Markdown", () => {
  it("is one paragraph as written, and says so", () => {
    const text = "a *b*\n".repeat(10_000);
    const tree = proseOf(text);
    expect(tree.children).toHaveLength(1);
    expect(textOf(tree)).toBe(text);
    expect(tree.data.written).toBe(true);
    expect(proseOf("a *b*").data).not.toHaveProperty("written");
  });
});

describe("toSafeHast", () => {
  const nested = (depth: number, inner: ElementContent[]) =>
    toSafeHast({
      type: "root",
      children: Array.from({ length: depth }).reduce<ElementContent[]>(
        (children) => [
          { type: "element", tagName: "em", properties: {}, children },
        ],
        inner,
      ),
    });

  it("nests 60 elements, and keeps the words of what is deeper", () => {
    const picture = { src: "https://x.dev/c.png", alt: "Cat " };
    const inner = [
      ["img", picture],
      ["input", { type: "checkbox", checked: true }],
    ].map(([tagName, properties]) => ({
      type: "element",
      tagName,
      properties,
      children: [],
    })) as ElementContent[];
    expect(hrefsIn(nested(59, inner))).toEqual([picture.src]);
    expect(hrefsIn(nested(60, inner))).toEqual([]);
    for (const depth of [59, 60, 61, 80]) {
      const tree = nested(depth, inner);
      expect(textOf(tree)).toBe("Cat ☑");
      expect(nestingOf(tree)).toBe(60);
    }
  });
});

describe("what is drawn as written", () => {
  const isWritten = (text: string) => proseOf(text).data.written === true;

  it("is prose of more than 30,000 characters, or 20 markers in a line", () => {
    expect(isWritten("x".repeat(30_000))).toBe(false);
    expect(isWritten("x".repeat(30_001))).toBe(true);
    expect(isWritten(`${"> ".repeat(20)}x`)).toBe(false);
    expect(isWritten(`${"> ".repeat(21)}x`)).toBe(true);
    for (const end of ["\n", "\r", "\r\n"])
      expect(isWritten(`x${end}${"> ".repeat(21)}x`)).toBe(true);
  });

  it("is a command of more than 20,000 characters", () => {
    const isWhole = (length: number) => {
      const command = `ls; ${"x".repeat(length - 8)}; ls`;
      expect(command).toHaveLength(length);
      const [piece] = shellOf(command, {}).shell.pieces;
      return textOf(piece!.code) === command;
    };
    expect([isWhole(20_000), isWhole(20_001)]).toEqual([false, true]);
  });

  it("is a recorded command that is longer than the one it is for", () => {
    const text = `ls\n${"a && b\n".repeat(3_000)}`;
    const recorded = [
      { text, exit_code: 0, start_time: "2026-12-18T10:00:00Z" },
    ];
    const { terminals } = shellOf("ls", { recorded, stdout: "x" });
    const shown = terminals.map(({ command }) => command && textOf(command));
    expect(shown).toContain(text);
  });

  it.each([
    ["too long", `ls; ${"a && ".repeat(5_000)}b`],
    ["short", "ls; pwd"],
  ])("keeps what was recorded of a command that is %s", (_, command) => {
    const start_time = "2026-12-18T10:00:00Z";
    const recorded = [
      { text: "ls", start_time, exit_code: 0, stdout: "a", stderr: "b" },
      {
        text: "pwd",
        start_time,
        exit_code: 1,
        output: "c",
        discarded: { stderr: "d" },
        redirects: [
          { path: "e", mode: "write", fd: "stdout", before: "f" } as const,
        ],
      },
    ];
    const { terminals } = shellOf(command, { recorded, exit: 1 });
    const said = terminals.slice(1).map(({ stdout, stderr, ...rest }) => ({
      ...rest,
      command: undefined,
      stdout: stdout && textOf(stdout),
      stderr: stderr && textOf(stderr),
    }));
    expect(terminals[0]).toMatchObject({ exit: 1 });
    expect(said).toMatchObject([
      { text: "ls", exit: 0, stdout: "a", stderr: "b" },
      {
        text: "pwd",
        exit: 1,
        stdout: "c",
        discarded: { stderr: "d" },
        redirects: [{ path: "e", mode: "write", fd: "stdout" }],
      },
    ]);
    expect(JSON.stringify(said)).not.toContain('"before"');
  });

  it("is code that highlight leaves out, whatever colors it had", async () => {
    const code = await highlight(codeOf("ls 'a'", "bash"));
    expect(code.data?.tokens).toBeDefined();
    await highlight(code, code);
    expect(code.data?.tokens).toBeUndefined();
  });

  it("is code of more than 50,000 characters", async () => {
    const isColored = async (length: number) => {
      const line = "ls 'a'\n";
      const code = codeOf(line.repeat(length / 7).padEnd(length, "#"), "bash");
      return (await highlight(code)).data?.tokens !== undefined;
    };
    expect(await isColored(50_000)).toBe(true);
    expect(await isColored(50_001)).toBe(false);
    const command = `echo ${"$a ".repeat(6_000)}`;
    const { shell } = shellOf(command, {});
    const [piece] = shell.pieces;
    piece!.code = codeOf(command.repeat(3), "bash");
    piece!.code.data = { tokens: [0, 1, 1] };
    await highlight({ type: "call", shell });
    expect(piece!.code.data?.tokens).toBeUndefined();
  });
});

describe("a command too long or deep to fold", () => {
  it.each([";".repeat(100_000), "echo a\n".repeat(20_000)])(
    "is one piece as written",
    (command) => {
      const { shell, terminals } = shellOf(command, { stdout: "ok", exit: 0 });
      expect(shell.command).toBe(command);
      expect(shell.pieces.map(({ code }) => textOf(code))).toEqual([command]);
      expect(terminals).toMatchObject([{ exit: 0 }]);
    },
  );
});
