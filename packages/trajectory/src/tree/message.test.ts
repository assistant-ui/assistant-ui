// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Message, MessageCall } from "../convert/message.ts";
import { SAFE_TAGS } from "../safe-hast.ts";
import { messageTree, plainMessageTree } from "./message.ts";
import {
  textOf,
  type CallNode,
  type MessageNode,
  type MessageTree,
  type Part,
} from "./nodes.ts";

const maxBytes = 100_000;
const message = (
  children: Message["children"],
  more: Partial<Message> = {},
): Message => ({
  type: "message",
  id: "m1",
  role: "assistant",
  status: "done",
  harness: "claude-code",
  children,
  ...more,
});
const says = (text: string, more?: Partial<Message>) =>
  message([{ type: "text", text }], more);
const call = (more: Partial<MessageCall>): MessageCall => ({
  type: "call",
  id: "c1",
  name: "Bash",
  status: "done",
  input: {},
  ...more,
});
const bash = (command: string, more: Partial<MessageCall> = {}) =>
  message([call({ input: { command }, preview: "ok", bytes: 2, ...more })]);

const treeOf = (one: Message) => messageTree(one, { maxBytes });
const both = async (one: Message, max = maxBytes) => [
  await messageTree(one, { maxBytes: max }),
  plainMessageTree(one, { maxBytes: max }),
];
const sizeOf = (tree: MessageTree) =>
  new TextEncoder().encode(JSON.stringify(tree)).length;
const depthOf = (value: unknown): number =>
  typeof value === "object" && value !== null
    ? 1 + Math.max(0, ...Object.values(value).map(depthOf))
    : 0;

type Loose = { type?: string; tagName?: string; [key: string]: unknown };
function* objectsIn(value: unknown): Generator<Loose> {
  if (typeof value !== "object" || value === null) return;
  yield value as Loose;
  for (const one of Object.values(value)) yield* objectsIn(one);
}
const elementsIn = (tree: MessageTree) =>
  [...objectsIn(tree)].filter(({ type }) => type === "element");
const hrefsIn = (tree: MessageTree) =>
  elementsIn(tree).flatMap(({ tagName, properties }) =>
    tagName === "a" ? [(properties as { href: string }).href] : [],
  );
const wordsOf = (node: MessageNode | undefined) => textOf(node as Part);

describe("messageTree", () => {
  it("draws words, thoughts and a call as the transcript's own nodes", async () => {
    const one = message([
      { type: "reasoning", text: "Hm" },
      { type: "text", text: "Run **this**:\n\n```ts\nconst a = 1;\n```" },
      ...bash("cd /repo && npm test").children,
    ]);
    const tree = await messageTree(one, { maxBytes, cwd: "/repo" });
    expect(tree).toMatchObject({ id: "m1", role: "assistant", status: "done" });
    const [thought, text, ran] = tree.children as [Part, Part, CallNode];
    expect(thought.data.part).toBe("thought");
    expect(text.data.part).toBe("text");
    expect(
      elementsIn({ ...tree, children: [text] }).find(
        ({ tagName }) => tagName === "code",
      ),
    ).toMatchObject({
      properties: { className: ["language-ts"] },
      data: { tokens: expect.any(Array) },
    });
    expect(ran).toMatchObject({ type: "call", kind: "shell", status: "done" });
    expect(ran.shell!.pieces.map(({ code }) => textOf(code)).join()).toContain(
      "npm test",
    );
  });

  it("shows a person's words as typed", async () => {
    const tree = await treeOf(says("# not *a* heading", { role: "user" }));
    expect(tree.children).toEqual([
      {
        type: "root",
        children: [{ type: "text", value: "# not *a* heading" }],
        data: expect.objectContaining({ part: "prompt" }),
      },
    ]);
  });

  it("names the call a notification is about", async () => {
    const text =
      "<task-notification><tool-use-id>c9</tool-use-id><status>completed</status><result>Found</result></task-notification>";
    for (const tree of await both(says(text, { role: "system" })))
      expect(tree.children[0]).toMatchObject({
        data: { part: "notice", toolUseId: "c9", status: "completed" },
      });
    const id = "c".repeat(300);
    const long = says(text.replace("c9", id), { role: "system" });
    const calls = await both(message([call({ id })]));
    for (const [i, tree] of (await both(long)).entries()) {
      const [called] = calls[i]!.children as [CallNode];
      expect(called.id).toHaveLength(200);
      expect(tree.children[0]).toMatchObject({
        data: { toolUseId: called.id },
      });
    }
  });

  it("keeps a call's own state, sizes and conversation", async () => {
    const more = {
      status: "running",
      inputBytes: 9_000,
      bytes: 50_000,
      subagent: { name: "Ada", thread: "t2" },
    } as const;
    const tree = await treeOf(bash("ls", more));
    const { bytes, ...onCall } = more;
    expect(tree.children[0]).toMatchObject({
      ...onCall,
      children: [{ type: "result", bytes }],
    });
  });

  it("says why a call failed", async () => {
    const tree = await treeOf(
      bash("ls", { status: "failed", error: "Not allowed" }),
    );
    expect(tree.children[0]).toMatchObject({
      status: "failed",
      error: "Not allowed",
    });
  });

  it("shows a failed command's output once", async () => {
    const one = bash("ls x", { status: "failed", preview: "no such file" });
    for (const tree of await both(one)) {
      const [ran] = tree.children as [CallNode];
      expect(ran.status).toBe("failed");
      const { terminals } = ran.children[0] as { terminals: object[] };
      expect(terminals).toHaveLength(1);
      expect(Object.keys(terminals[0]!)).toEqual(["stdout"]);
      expect(ran.error).toBeUndefined();
    }
    const failed = call({ name: "Read", status: "failed", preview: "Gone" });
    for (const tree of await both(message([failed])))
      expect(tree.children[0]).toMatchObject({ error: "Gone" });
  });

  it("leaves the code block a message is still writing plain", async () => {
    const text = "```ts\nconst a = 1;\n```\n\nThen\n\n```ts\nconst b = 2;";
    const colored = async (status: Message["status"]) =>
      elementsIn(await treeOf(says(text, { status })))
        .filter(({ tagName }) => tagName === "code")
        .map(
          ({ data }) => (data as Loose | undefined)?.["tokens"] !== undefined,
        );
    expect(await colored("streaming")).toEqual([true, false]);
    expect(await colored("done")).toEqual([true, true]);
  });

  it("draws a compaction, an error and a file", async () => {
    const tree = await treeOf(
      message([
        { type: "compaction", summary: "So *far*" },
        { type: "error", message: "Overloaded" },
        { type: "media", mediaType: "image/png" },
      ]),
    );
    expect(tree.children).toMatchObject([
      { type: "compaction", summary: { type: "root" } },
      { type: "error", message: "Overloaded" },
      { type: "media", mediaType: "image/png" },
    ]);
  });
});

describe("a stranger's words in a message", () => {
  it("are safe hast wherever they stand", async () => {
    const words =
      "<img src=x> ![c](https://x.dev/c.png) [l](javascript:x) [m](https://m.dev)";
    const tree = await treeOf(
      message([
        { type: "text", text: words },
        { type: "reasoning", text: words },
        { type: "compaction", summary: words },
        call({ name: "Task", input: { prompt: words }, preview: words }),
      ]),
    );
    for (const { tagName } of elementsIn(tree))
      expect(SAFE_TAGS).toContain(tagName);
    expect(new Set(hrefsIn(tree))).toEqual(
      new Set(["https://x.dev/c.png", "https://m.dev/"]),
    );
    expect(wordsOf(tree.children[0])).toContain("<img src=x>");
  });

  it("shows a tool's input nested thousands deep", async () => {
    let input: Record<string, unknown> = {};
    for (let i = 0; i < 20_000; i++) input = { a: input };
    for (const name of ["Bash", "mcp__x__y", "Read"])
      for (const tree of await both(message([call({ name, input })]))) {
        expect(tree.children).toHaveLength(1);
        expect(depthOf(tree)).toBeLessThan(200);
      }
  });
});

describe("what goes out", () => {
  it("is only what is named", async () => {
    const more = { secret: "TOPSECRET" };
    const parts = [
      { type: "text", text: "a" },
      { type: "reasoning", text: "b" },
      { type: "media", mediaType: "image/png" },
      { type: "compaction", summary: "c" },
      { type: "error", message: "d" },
      call({ subagent: { name: "Ada", ...more } as object }),
      call({ name: "constructor" }),
      { type: "new" },
    ].map((part) => ({ ...part, ...more })) as Message["children"];
    const one = message(parts, {
      ...more,
      from: { name: "Bo", ...more },
      tokens: { input: 1, ...more },
    } as object);
    for (const tree of await both(one)) {
      expect(JSON.stringify(tree)).not.toContain("TOPSECRET");
      expect(tree.children).toHaveLength(7);
      expect(tree).toMatchObject({
        from: { name: "Bo" },
        tokens: { input: 1 },
      });
    }
  });

  it("is at most 2,000 characters of each string an unknown tool was given", async () => {
    const text = "x".repeat(5_000);
    for (const name of ["Deploy", "mcp__x__y"])
      for (const tree of await both(
        message([call({ name, input: { a: text, b: [text] } })]),
      )) {
        const json = JSON.stringify(tree);
        const strings = json.match(/x{100,}/g)!;
        expect(Math.max(...strings.map(({ length }) => length))).toBe(2_000);
        expect(tree.children[0]).toMatchObject({
          inputBytes: JSON.stringify({ a: text, b: [text] }).length,
        });
      }
    const [tree] = await both(bash(text));
    expect((tree!.children[0] as CallNode).shell!.command).toBe(text);
  });
});

describe("a message larger than it may be", () => {
  const long = "word ".repeat(200_000);
  const lines = "const a = 1;\n".repeat(50_000);
  it.each<[string, Message]>([
    ["a long text", says(long)],
    ["a long code block", says(`\`\`\`ts\n${lines}`)],
    ["a long prompt", says(long, { role: "user" })],
    ["a long command", bash(`echo '${long}'`)],
    ["a long script", bash(lines)],
    ["semicolons", bash(";".repeat(100_000))],
    ["substitutions", bash("$(".repeat(50_000))],
    [
      "an edit",
      message([
        call({
          name: "Edit",
          input: { file_path: "a.ts", old_string: lines, new_string: long },
        }),
      ]),
    ],
    [
      "a large list",
      message([
        call({ name: "mcp__x__y", input: { all: Array(200_000).fill(1) } }),
      ]),
    ],
    ["quotes and newlines", says('"\n\\'.repeat(100_000))],
    ["text of several bytes a character", says("漢字🙂".repeat(50_000))],
    ["a long name", says("hi", { from: { name: long, channel: "x" } })],
  ])("fits %s, and keeps some of it", async (_, one) => {
    for (const tree of await both(one)) {
      expect(sizeOf(tree)).toBeLessThanOrEqual(maxBytes);
      expect(tree.children).toHaveLength(1);
      expect(tree.more).toBeUndefined();
    }
  });

  it("says how large what it cut was", async () => {
    for (const tree of await both(says(long)))
      expect((tree.children[0] as Part).data.bytes).toBe(long.length);
    for (const tree of await both(bash(long)))
      expect((tree.children[0] as CallNode).inputBytes).toBe(
        JSON.stringify({ command: long }).length,
      );
  });

  it("cuts outputs before inputs, and those before texts", async () => {
    const text = "x".repeat(51_000);
    const one = message([
      { type: "text", text },
      call({ input: { command: "ls" }, preview: "y".repeat(2_000) }),
    ]);
    for (const tree of await both(one, 53_000)) {
      expect(wordsOf(tree.children[0])).toBe(text);
      expect(JSON.stringify(tree)).toContain("y".repeat(500));
      expect(tree.more).toBeUndefined();
    }
    for (const tree of await both(says(text), 1_000))
      expect(wordsOf(tree.children[0])).toBe("x".repeat(200));
  });

  it("keeps an error and a sender whole where they fit, and says how large an error was", async () => {
    const error = "e".repeat(5_000);
    const from = { name: "n".repeat(300), channel: "c" };
    const one = message([{ type: "error", message: error }], { from });
    for (const tree of await both(one)) {
      expect(tree.children).toEqual([{ type: "error", message: error }]);
      expect(tree.from).toEqual(from);
    }
    for (const tree of await both(one, 4_000))
      expect(tree.children[0]).toMatchObject({ type: "error", bytes: 5_000 });
  });

  it("isn't too large for its id alone", async () => {
    for (const tree of await both(says("hi", { id: "i".repeat(200_000) }))) {
      expect(sizeOf(tree)).toBeLessThan(2_000);
      expect(wordsOf(tree.children[0])).toBe("hi");
    }
  });

  it("keeps the formatting and colors of the parts that fit", async () => {
    const text = "Run **this**:\n\n```ts\nconst a = 1;\n```";
    const children = Array.from({ length: 2_000 }, () => ({
      type: "text" as const,
      text,
    }));
    const tree = await treeOf(message(children));
    expect(sizeOf(tree)).toBeLessThanOrEqual(maxBytes);
    expect(tree.children.length).toBeGreaterThan(50);
    expect(tree.children.length + tree.more!).toBe(2_000);
    for (const child of tree.children) {
      expect((child as Part).data).not.toHaveProperty("written");
      expect(JSON.stringify(child)).toContain('"tokens"');
    }
  });

  it("shortens outputs all the way before it shortens an input", async () => {
    const command = "x".repeat(10_000);
    const calls = (preview: string) =>
      message(
        Array.from({ length: 5 }, (_, i) =>
          call({ id: `c${i}`, input: { command }, preview }),
        ),
      );
    const shortest = await messageTree(calls("y".repeat(100)), {
      maxBytes: 1e6,
    });
    const large = calls("y".repeat(2_000));
    for (const tree of await both(large, sizeOf(shortest) + 100)) {
      expect(tree.children).toHaveLength(5);
      for (const child of tree.children)
        expect((child as CallNode).shell!.command).toBe(command);
    }
  });

  it("holds 10,000 bytes whatever a message's own names are", async () => {
    const name = "\0".repeat(5_000);
    const from = { name, channel: name, event: name, signed: true as const };
    const one = says("hi", {
      id: name,
      harness: name,
      model: name,
      at: name,
      from,
    });
    for (const tree of await both(one, 10_000)) {
      expect(sizeOf(tree)).toBeLessThanOrEqual(10_000);
      expect(wordsOf(tree.children[0])).toBe("hi");
    }
    const long = { name: "n".repeat(20_000) };
    for (const tree of await both(says("hi", { from: long })))
      expect(tree.from).toEqual(long);
  });

  it("keeps the parts after a call whose names are too long", async () => {
    const name = "n".repeat(200_000);
    const long = call({ id: name, name, subagent: { name, thread: name } });
    const one = message([long, { type: "text", text: "after" }]);
    for (const tree of await both(one)) {
      expect(tree.more).toBeUndefined();
      expect(wordsOf(tree.children[1])).toBe("after");
    }
  });

  it("keeps a command whole beside inputs the tree never draws", async () => {
    const unused = "u".repeat(15_000);
    const tasks = Array.from({ length: 8 }, (_, i) =>
      call({
        id: `t${i}`,
        name: "Task",
        input: { description: "Dig", prompt: "go", a: unused, b: unused },
      }),
    );
    const command = `echo ${"x".repeat(6_000)}`;
    const ran = call({ id: "c1", input: { command }, preview: "ok" });
    const one = message([...tasks, ran]);
    expect(JSON.stringify(one).length).toBeGreaterThan(2 * maxBytes);
    const tree = await treeOf(one);
    expect((tree.children.at(-1) as CallNode).shell!.command).toBe(command);
  });

  it("colors a finished block that fitting made the last one", async () => {
    const text = (text: string) => ({ type: "text" as const, text });
    const block = text("```ts\nconst a = 1;\n```");
    const blocks = Array.from({ length: 60 }, () => block);
    let kept = 0;
    // However many words stand before them: the first blocks fit, the others are left out.
    for (let words = 0; words < 30; words++) {
      const before = Array.from({ length: words }, () => text("w".repeat(200)));
      const one = message([...before, ...blocks], { status: "streaming" });
      const tree = await messageTree(one, { maxBytes: 10_000 });
      expect(tree.more).toBeGreaterThan(0);
      for (const child of tree.children.slice(words)) {
        kept++;
        expect(JSON.stringify(child)).toContain('"tokens"');
      }
    }
    expect(kept).toBeGreaterThan(30);
  });

  it("leaves out the last of too many parts, and says how many", async () => {
    const children = Array.from({ length: 1_000 }, (_, i) =>
      call({ id: `c${i}`, input: { command: "ls" }, preview: "a.ts" }),
    );
    for (const tree of await both(message(children, { more: 3 }))) {
      expect(sizeOf(tree)).toBeLessThanOrEqual(maxBytes);
      expect(tree.children.length).toBeGreaterThan(20);
      expect(tree.children[0]).toMatchObject({ id: "c0" });
      expect(tree.children.length + tree.more!).toBe(1_003);
    }
  });

  it("sends at most an output's preview", async () => {
    const preview = "x".repeat(5_000);
    for (const tree of await both(bash("ls", { preview, bytes: 5_000 }))) {
      expect(JSON.stringify(tree)).not.toContain("x".repeat(2_001));
      expect(tree.children[0]).toMatchObject({
        children: [{ bytes: 5_000 }],
      });
    }
  });
});

describe("plainMessageTree", () => {
  it("gives the same kinds of nodes, as written", () => {
    const one = message([
      { type: "text", text: "**a** <b>" },
      ...bash("cd x && ls", { bytes: 90 }).children,
      call({ id: "c2", name: "Read", input: { file_path: "a.ts" } }),
    ]);
    const { children } = plainMessageTree(one, { maxBytes });
    expect(wordsOf(children[0])).toBe("**a** <b>");
    expect(children[0]).toMatchObject({
      data: { part: "text", written: true },
    });
    expect(children[1]).toMatchObject({
      type: "call",
      kind: "shell",
      shell: { command: "cd x && ls" },
      children: [{ type: "result", kind: "terminal", bytes: 90 }],
    });
    expect(children[2]).toMatchObject({
      kind: "read",
      children: [{ type: "result", kind: "output" }],
    });
    expect(JSON.stringify(children)).not.toContain("tokens");
  });
});
