// @vitest-environment node

import { describe, expect, it } from "vitest";
import {
  decodePayload,
  deleteNote,
  encodePayload,
  formatMarker,
  insertNote,
  listNotes,
  newNoteId,
  scanGroup,
  scanSource,
} from "./markers";

const stamp = { id: "n-0a1b2c3d", ts: "2026-10-08T12:00:00.000Z" };

const page = `import { Variant, Variants } from "@assistant-ui/variants";

export function Page() {
  return (
    <main className={cn("a", { b: x > 1 })}>
      <Variants id="scf-features" label="Features" default="cards">
        <Variant id="current" label="Current">
          <FeaturesCurrent />
        </Variant>
        <Variant id="cards" label={"Light > cards"}>
          <>
            <FeaturesCards />
            <Note text={\`a \${b > c ? "}" : "{"}\`} />
          </>
        </Variant>
        <Variant id="grid" label="Grid" />
      </Variants>
      <Variants id="scf-cta">
        <Variant id="button">
          <Variants id="scf-tone">
            <Variant id="loud">LOUD</Variant>
            <Variant id="quiet">quiet</Variant>
          </Variants>
        </Variant>
        <Variant id='link'>link</Variant>
      </Variants>
    </main>
  );
}
`;

const insertOk = (
  source: string,
  target: { group: string; variant?: string },
  payload: { note: string; hint?: string },
) => {
  const result = insertNote(
    scanGroup(source, target.group),
    target.variant,
    payload,
    stamp,
  );
  if (!result.ok) throw new Error(result.error);
  return result;
};

describe("payload", () => {
  it("round-trips through base64url", () => {
    const payload = { note: 'smaller "arrow" ✓', hint: "a > svg" };
    const encoded = encodePayload(payload);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodePayload(encoded)).toEqual(payload);
    expect(decodePayload("not json")).toBeUndefined();
    expect(decodePayload(encodePayload({ note: 1 } as never))).toBeUndefined();
  });

  it("makes eight hex digit ids", () => {
    expect(newNoteId()).toMatch(/^n-[0-9a-f]{8}$/);
  });
});

describe("scanSource", () => {
  it("finds groups and variants with their groups through braces and strings", () => {
    const tags = scanSource(page).tags.map((tag) => [
      tag.kind,
      tag.id,
      tag.group,
    ]);
    expect(tags).toEqual([
      ["group", "scf-features", undefined],
      ["variant", "current", "scf-features"],
      ["variant", "cards", "scf-features"],
      ["variant", "grid", "scf-features"],
      ["group", "scf-cta", undefined],
      ["variant", "button", "scf-cta"],
      ["group", "scf-tone", undefined],
      ["variant", "loud", "scf-tone"],
      ["variant", "quiet", "scf-tone"],
      ["variant", "link", "scf-cta"],
    ]);
    expect(scanGroup(page, "scf-tone").groups.length).toBe(1);
    expect(scanGroup(page, "missing").groups.length).toBe(0);
  });
});

describe("insertNote and deleteNote", () => {
  it("inserts a variant note as the first child and deletes it back to the original", () => {
    const result = insertOk(
      page,
      { group: "scf-features", variant: "cards" },
      { note: "bigger icons", hint: "svg" },
    );
    expect(result.source).toContain(
      `<Variant id="cards" label={"Light > cards"}>\n          ${formatMarker(stamp.id, stamp.ts, { note: "bigger icons", hint: "svg" })}\n          <>`,
    );
    expect(result.line).toBe(11);
    expect(
      deleteNote(scanGroup(result.source, "scf-features"), stamp.id),
    ).toEqual({
      ok: true,
      source: page,
    });
  });

  it("keeps CRLF line endings when inserting and deleting a note", () => {
    const source =
      '<Variants id="g">\r\n  <Variant id="v">\r\n    live\r\n  </Variant>\r\n</Variants>\r\n';
    const added = insertNote(
      scanGroup(source, "g", true),
      "v",
      { note: "real" },
      stamp,
    );
    if (!added.ok) throw new Error(added.error);
    const marker = formatMarker(stamp.id, stamp.ts, { note: "real" });
    expect(added.source).toBe(source.replace("live", `${marker}\r\n    live`));
    expect(deleteNote(scanGroup(added.source, "g", true), stamp.id)).toEqual({
      ok: true,
      source,
    });
  });

  it("expands a self-closing variant with CRLF line endings", () => {
    const source =
      '<Variants id="g">\r\n  <Variant id="v" />\r\n</Variants>\r\n';
    const added = insertNote(
      scanGroup(source, "g", true),
      "v",
      { note: "real" },
      stamp,
    );
    if (!added.ok) throw new Error(added.error);
    const marker = formatMarker(stamp.id, stamp.ts, { note: "real" });
    expect(added.source).toBe(
      `<Variants id="g">\r\n  <Variant id="v">\r\n    ${marker}\r\n  </Variant>\r\n</Variants>\r\n`,
    );
  });

  it("deletes a note written with CRLF endings without leaving a blank line", () => {
    const marker = formatMarker(stamp.id, stamp.ts, { note: "real" });
    const source = `<Variants id="g">\r\n  <Variant id="v">\r\n    ${marker}\r\n    live\r\n  </Variant>\r\n</Variants>\r\n`;
    expect(deleteNote(scanGroup(source, "g", true), stamp.id)).toEqual({
      ok: true,
      source:
        '<Variants id="g">\r\n  <Variant id="v">\r\n    live\r\n  </Variant>\r\n</Variants>\r\n',
    });
  });

  it("inserts a group note after the <Variants> tag", () => {
    const result = insertOk(page, { group: "scf-cta" }, { note: "align" });
    const notes = listNotes(result.source);
    expect(notes).toEqual([
      {
        id: stamp.id,
        ts: stamp.ts,
        note: "align",
        group: "scf-cta",
        variant: undefined,
        line: 19,
      },
    ]);
    expect(deleteNote(scanGroup(result.source, "scf-cta"), stamp.id)).toEqual({
      ok: true,
      source: page,
    });
  });

  it("attributes a note after a closed variant to the group, and drops one after the group", () => {
    const marker = formatMarker(stamp.id, stamp.ts, { note: "align" });
    const groupNote = `<Variants id="g">
  <Variant id="a">A</Variant>
  ${marker}
</Variants>`;
    expect(listNotes(groupNote)).toMatchObject([
      { group: "g", variant: undefined, note: "align" },
    ]);
    const outside = `<Variants id="g">
  <Variant id="a">A</Variant>
</Variants>
<div>${marker}</div>`;
    expect(listNotes(outside)).toEqual([]);
  });

  it("returns to the outer variant after closing a nested group", () => {
    const marker = formatMarker(stamp.id, stamp.ts, { note: "outer" });
    const source = `<Variants id="g"><Variant id="a">
      <Variants id="nested"><Variant id="b">B</Variant></Variants>
      ${marker}
    </Variant></Variants>`;
    expect(listNotes(source)).toMatchObject([{ group: "g", variant: "a" }]);
  });

  it("drops an unclosed variant when its group ends", () => {
    const marker = formatMarker(stamp.id, stamp.ts, { note: "outside" });
    expect(
      listNotes(
        `<Variants id="g"><Variant id="a"></Variants><div>${marker}</div>`,
      ),
    ).toEqual([]);
  });

  it("opens a self-closing <Variant /> to hold the marker", () => {
    const result = insertOk(
      page,
      { group: "scf-features", variant: "grid" },
      { note: "denser" },
    );
    expect(result.source).toContain(
      `<Variant id="grid" label="Grid">\n          ${formatMarker(stamp.id, stamp.ts, { note: "denser" })}\n        </Variant>`,
    );
    expect(listNotes(result.source)[0]).toMatchObject({
      group: "scf-features",
      variant: "grid",
    });
  });

  it("targets nested groups and single-quoted ids", () => {
    const tone = insertOk(
      page,
      { group: "scf-tone", variant: "quiet" },
      { note: "softer" },
    );
    expect(listNotes(tone.source)[0]).toMatchObject({
      group: "scf-tone",
      variant: "quiet",
    });
    const link = insertOk(
      page,
      { group: "scf-cta", variant: "link" },
      { note: "arrow" },
    );
    expect(listNotes(link.source)[0]).toMatchObject({
      group: "scf-cta",
      variant: "link",
    });
  });

  it("refuses unknown and duplicated targets", () => {
    expect(
      insertNote(scanGroup(page, "nope"), undefined, { note: "x" }),
    ).toMatchObject({
      ok: false,
      status: 404,
    });
    expect(
      insertNote(scanGroup(page, "scf-cta"), "nope", { note: "x" }),
    ).toMatchObject({ ok: false, status: 404 });
    const twice = `${page}\nexport const B = () => <Variants id="scf-cta"><Variant id="a" /></Variants>;`;
    expect(
      insertNote(scanGroup(twice, "scf-cta"), undefined, { note: "x" }),
    ).toMatchObject({ ok: false, status: 409 });
    expect(
      insertNote(scanGroup('<Variants id="g" />', "g"), undefined, {
        note: "x",
      }),
    ).toMatchObject({ ok: false, status: 422 });
  });

  it("deletes only the marker with the given id", () => {
    const first = insertOk(page, { group: "scf-cta" }, { note: "one" });
    const second = insertNote(
      scanGroup(first.source, "scf-cta"),
      "link",
      { note: "two" },
      { id: "n-ffffffff", ts: stamp.ts },
    );
    if (!second.ok) throw new Error(second.error);
    const deletion = deleteNote(scanGroup(second.source, "scf-cta"), stamp.id);
    if (!deletion.ok) throw new Error(deletion.error);
    const remaining = deletion.source;
    expect(listNotes(remaining).map((note) => note.note)).toEqual(["two"]);
    expect(
      deleteNote(scanGroup(remaining, "scf-cta"), "n-12345678"),
    ).toMatchObject({
      ok: false,
      status: 404,
    });
  });

  it("ignores markers whose payload is broken", () => {
    const broken = page.replace(
      "<Variant id='link'>",
      '<Variant id=\'link\'>{/* @variants-note id="n-00000000" ts="x" text="Zm9v" */}',
    );
    expect(broken).not.toBe(page);
    expect(listNotes(broken)).toEqual([]);
  });

  it("reads the id attribute, not an id inside another attribute's value", () => {
    const source = `<Variants label="see id='other'" id="real"><Variant id="a" title='id="no"'>a</Variant></Variants>`;
    expect(scanSource(source).tags.map((tag) => tag.id)).toEqual(["real", "a"]);
  });
});

describe("look-alikes", () => {
  const marker = formatMarker(stamp.id, stamp.ts, { note: "real" });
  const fake = formatMarker("n-ffffffff", stamp.ts, { note: "fake" });

  it("ignores tags and markers in comments, strings, templates and regexes", () => {
    const source = `// <Variants id="g">
/* <Variants id="g"> */
const a = '<Variants id="g">';
const b = \`<Variants id="g"> \${x} ${fake}\`;
const c = /'<Variants id="g">/;
const d = "${fake.replaceAll('"', "'")}";
const e = <T extends object, U = T>(x: T): Array<U> => x as never;
export const Page = () => (
  <Variants
    // don't count <Variants id="g"> here
    id="g"
  >
    <Select<Region> value={a}>{b}</Select>
    <Variant id="v">
      ${marker}
      <p>Don't panic // it's fine, "quoted" text</p>
      {list.filter((x) => x < 2).map((x) => <Variant id="inner" />)}
    </Variant>
  </Variants>
);
`;
    const scan = scanGroup(source, "g");
    expect(scan.groups.length).toBe(1);
    expect(scan.tags.map((tag) => tag.id)).toEqual(["g", "v", "inner"]);
    const object = `const sample = {${fake}};\n${source}`;
    expect(listNotes(object).map((note) => note.id)).toEqual([stamp.id]);
    expect(deleteNote(scanGroup(object, "g"), "n-ffffffff")).toMatchObject({
      ok: false,
      status: 404,
    });
    expect(listNotes(source).map((note) => note.id)).toEqual([stamp.id]);
    expect(deleteNote(scan, "n-ffffffff")).toMatchObject({
      ok: false,
      status: 404,
    });
    const deletion = deleteNote(scan, stamp.id);
    if (!deletion.ok) throw new Error(deletion.error);
    expect(deletion.source).not.toContain(marker);
  });

  it.each(["function f(x = {})", "class C extends mixin(Base)"])(
    "ignores a marker in the body of an exported %s across a blank line",
    (header) => {
      const source = `<Variants id="g">\n\nexport ${header}\n\n${fake}\n\n${marker}\n</Variants>`;
      expect(listNotes(source, true).map((note) => note.id)).toEqual([
        stamp.id,
      ]);
    },
  );

  it("skips MDX code fences and inline code", () => {
    const source = `# Variants

Use \`<Variants id="g">\` like this, or \`\`<Variants id="g"> with a \` inside\`\`:

\`\`\`tsx
<Variants id="g">
  <Variant id="x" />
</Variants>
\`\`\`

It's live below.

<Variants id="g">
  <Variant id="v">
    ${marker}
    text
  </Variant>
</Variants>
`;
    const scan = scanGroup(source, "g", true);
    expect(scan.groups.length).toBe(1);
    expect(listNotes(source, true)).toEqual([
      expect.objectContaining({ id: stamp.id, group: "g", variant: "v" }),
    ]);
    expect(
      insertNote(
        scan,
        undefined,
        { note: "n" },
        { id: "n-11111111", ts: stamp.ts },
      ),
    ).toMatchObject({ ok: true });
  });

  it.each([
    [
      '\\` literal\n<Variants id="g"><Variant id="v" /></Variants>\n`code`',
      ["g", "v"],
    ],
    ['\\\\`<Variants id="g" />`', []],
    ['`x```<Variants id="g" />`', []],
    ['\\<Variants id="g"><Variant id="v" />\\</Variants>', ["v"]],
    ['\\\\<Variants id="g" />', ["g"]],
    ['\\<Variants id="g" /> <Variants id="live" />', ["live"]],
    [
      'See <https://example.com/docs> then <Variants id="g"><Variant id="v" /></Variants>',
      ["g", "v"],
    ],
    [
      '<Variants id="g">Docs at <https://example.com/a> <Variant id="v" /></Variants>',
      ["g", "v"],
    ],
    [
      'See <https://example.com/a`b> then <Variants id="g"><Variant id="v" /></Variants> and `code`',
      ["g", "v"],
    ],
    ['<https://example.com/ <Variants id="g" />', ["g"]],
    ['<https://example.com/\n<Variants id="g" />', ["g"]],
    [
      'See [docs](<https://example.com/docs>) then <Variants id="g"><Variant id="v" /></Variants>',
      ["g", "v"],
    ],
    [
      '<Variants id="g">See [docs](<https://example.com/a>) <Variant id="v" /></Variants>',
      ["g", "v"],
    ],
    [
      'See [docs](<https://example.com/a`b>) then <Variants id="g"><Variant id="v" /></Variants> and `code`',
      ["g", "v"],
    ],
    [
      `[docs](https://example.com "<Variants id='g' />") then <Variants id="live" />`,
      ["live"],
    ],
    [
      '[docs](https://example.com "a ` b") then <Variants id="live" /> and `code`',
      ["live"],
    ],
    [
      '[docs](https://example.com "a { b") then <Variants id="live" />',
      ["live"],
    ],
    [
      `[docs](https://example.com (<Variants id='g' />)) then <Variants id="live" />`,
      ["live"],
    ],
    [
      '<Variants id="g">[docs](https://example.com "a ` b") <Variant id="v" /></Variants> and `code`',
      ["g", "v"],
    ],
    ['[docs](not a link <Variants id="g" />)', ["g"]],
    ['a](<Variants id="g" />)', ["g"]],
    [`\\[docs](https://example.com "<Variants id='g' />")`, ["g"]],
    [`[docs]("x <Variants id='g' /> y")`, ["g"]],
    [`[docs]("a" "<Variants id='g' />")`, []],
    ["[docs](foo\\ bar \"<Variants id='g' />\")", ["g"]],
    ["[docs](url \"a\\\n\n<Variants id='g' />\")", ["g"]],
    ["[docs](url\u00a0\"<Variants id='g' />\")", ["g"]],
    ["[docs](url \"title\n# Heading\n<Variants id='g' />\")", ["g"]],
    ["[\n# Heading\ndocs](url \"<Variants id='g' />\")", ["g"]],
    ["[open\n```text\ncode\n```\n](url \"<Variants id='g' />\")", ["g"]],
    [`[outer [inner](url)](url "<Variants id='g' />")`, ["g"]],
    ["[docs](<url\\\n<Variants id='g' /> >)", ["g"]],
    [`[docs](url\\(x\\) "<Variants id='g' />")`, []],
    ["[docs](url \"a\nb <Variants id='g' />\")", []],
    [`[![alt](img)](url "<Variants id='g' />")`, []],
    ["[docs\nmore](url \"<Variants id='g' />\")", []],
    ["[docs](url \"title\n- item <Variants id='g' />\")", ["g"]],
    ["[docs](url \"title\r\r<Variants id='g' />\")", ["g"]],
    ["[docs](url \"title\r\n> <Variants id='g' />\")", ["g"]],
    ["[docs](url \"title\n<Variants id='g' />\nend\")", ["g"]],
    ["[docs](url \"title\n<Variants id='g' />\")", []],
    ["[docs](url (a (<Variants id='g' />))", []],
    ['![<Variants id="alt" />](img) [<Variants id="link" />](url)', ["link"]],
    ['![<Variants id="g" />](not a link)', ["g"]],
    ["[\\\\![alt](img)](url \"<Variants id='g' />\")", []],
    ["[\\![alt](img)](url \"<Variants id='g' />\")", ["g"]],
    [`# [docs](url "start\n<Variants id='g' />")`, ["g"]],
    [`# [docs\nmore](url "<Variants id='g' />")`, ["g"]],
    [`[docs](url "title\n<Variants\n  id={'g'} />\n")`, ["g"]],
    [`[docs](url "title\n<Variants\n  id={'g'} />")`, []],
    [`[docs](url "start\n{<div> } <Variants id='g' />\n</div>}\n")`, ["g"]],
    [`[docs](url "start\n{<div>it's <Variants id='g' />\n</div>}\n")`, ["g"]],
    [`[docs](url "start\n{<div><Variants id='g' /></div>} more")`, []],
    [`[docs](url "start\n{/* block */}\n<Variants id='g' />")`, ["g"]],
    [`[docs](url "start\n{1} text\n<Variants id='g' />")`, []],
    [`[docs](url "start\n{\n1\n}\n<Variants id='g' />")`, ["g"]],
    [`[docs\n{1}\nmore](url "<Variants id='g' />")`, ["g"]],
    [
      '[docs]: https://example.com "a ` b"\n\n<Variants id="g" /> and `code`',
      ["g"],
    ],
    [
      `[docs]: https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      '[docs]: https://example.com \'<Variants id="g" />\'\n\n<Variants id="live" />',
      ["live"],
    ],
    [
      `[docs]: https://example.com (<Variants id='g' />)\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      '[docs]: <https://example.com/a b>\n  \'<Variants id="g" />\'\n\n<Variants id="live" />',
      ["live"],
    ],
    [
      `[docs]:\n  https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `  [docs]: https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `[a [b]]: https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    [
      `[a \\[b\\]]: https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `[ ]: https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    [
      '[docs]: https://example.com "<Variants id=\'g\' />"\r\n\r\n<Variants id="live" />',
      ["live"],
    ],
    [
      '[docs]:\r\n  https://example.com\r\n  "<Variants id=\'g\' />"\r\n\r\n<Variants id="live" />',
      ["live"],
    ],
    [
      `Intro\n[docs]: https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    [
      `# Title\n[docs]: https://example.com "<Variants id='g' />"\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `[a]: https://example.com "<Variants id='g' />"\n[b]: https://example.com "<Variants id='h' />"\n\n<Variants id="live" />`,
      ["live"],
    ],
    ['[docs]:\n<Variants id="g" />\n\n<Variants id="live" />', ["g", "live"]],
    [
      `[docs]: https://example.com "title\n<Variants id='g' />\n"\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    ['[docs]: https://example.com\n\n<Variants id="g" />', ["g"]],
    ['[docs]: https://example.com junk <Variants id="g" />', ["g"]],
    ['[^1]: note <Variants id="g" />', ["g"]],
    [
      `[docs]: https://example.com "<Variants id='g' />"\n\nSee [docs][docs].\n\n<Variants id="live" />`,
      ["live"],
    ],
    [`[docs]: /guide "start\nend <Variants id='g' />"`, []],
    [`[docs]: /guide\n"start <Variants id='g' />" tail`, ["g"]],
    [`{/* block */}\n[docs]: /guide "<Variants id='g' />"`, []],
    [`[^1]: note\n[docs]: /guide "<Variants id='g' />"`, []],
    [`[docs]: /guide "start\n{1}\n<Variants id='g' />"`, ["g"]],
    [`[a\nb]: /guide "<Variants id='g' />"`, []],
    [`[${"a".repeat(998)}\n b]: /guide "<Variants id='g' />"`, ["g"]],
    [`[docs]: /guide "title\n<Variants\n  id={'g'} />\nend"`, ["g"]],
    [`[docs]: <urn:isbn:0451450523> "<Variants id='g' />"`, []],
    [`[docs]: /guide (title (aside) <Variants id='g' />)`, ["g"]],
    [`[docs]: /guide (title \\(aside\\) <Variants id='g' />)`, []],
    [
      `export const s = "<Variants id='g' />";\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `import x from "./x" // <Variants id="g" />\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      'export const s = `<Variants id="g" />`;\n\n<Variants id="live" />',
      ["live"],
    ],
    [
      `export const a = 1; /* <Variants id="g" /> */\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `import x from "./x";\nexport const o = {\n\n  s: "<Variants id='g' />",\n};\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `export const el = <Variants id="g" />;\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    [
      `Intro\nexport const s = "<Variants id='g' />";\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    [
      `  export const s = "<Variants id='g' />";\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    [
      `# Title\nexport const s = "<Variants id='g' />";\n\n<Variants id="live" />`,
      ["live"],
    ],
    [
      `<Variants id="g" />\nexport const s = "<Variants id='h' />";\n\n<Variants id="live" />`,
      ["g", "live"],
    ],
    [`import x from "./x" // ignored\r\r<Variants id="g" />`, ["g"]],
    [`import"<Variants id='g' />"`, ["g"]],
    [`export\tconst s = "<Variants id='g' />";`, ["g"]],
    [`export default <Variants id="g" />`, ["g"]],
    [`export const x = // view\n  <Variants id="g" />;`, ["g"]],
    [
      `export function f(x) { if (x) /'/.test(x); }\n\n<Variants id="g" />`,
      ["g"],
    ],
    [`export const s = "prefix" +\n\n  "<Variants id='g' />";`, []],
    [`[ref]: /url\nexport const s = "<Variants id='g' />";`, ["g"]],
    [`export const s = /x/;\n\n<Variants id="g" />`, ["g"]],
    [`export const s = "unfinished\n\n<Variants id="g" />`, ["g"]],
    [`export const re = /unfinished\n\n<Variants id="g" />`, ["g"]],
    [`\uFEFFimport source\n\nfrom "<Variants id='g' />"`, []],
    [`export let\n\nvalue = "<Variants id='g' />"`, []],
    [`export var\n\nvalue = "<Variants id='g' />"`, []],
    [`export let [a]\n\n= "<Variants id='g' />"`, []],
    [`export var a = 1, {b}\n\n= "<Variants id='g' />"`, []],
    [`export let of\n\n"<Variants id='g' />"`, ["g"]],
    [`export let value\n\n= "<Variants id='g' />"`, ["g"]],
    [`export var value\n\n<Variants id='g' />`, ["g"]],
    [`export let a = 1,\n\nb = "<Variants id='g' />"`, []],
    [`export var a = 1, b =\n\n"<Variants id='g' />"`, []],
    [`export let a = 1, b\n\n= "<Variants id='g' />"`, ["g"]],
    [`export var a = 1, b\n\n= "<Variants id='g' />"`, ["g"]],
    [`export const a = 1, b\n\n= "<Variants id='g' />"`, []],
    [`export const value\n\n= "<Variants id='g' />"`, []],
    [
      `export const x = obj.default / 2; export const card = <Variants id="g" />`,
      ["g"],
    ],
    [`export const x = n++\n\n"<Variants id='g' />"`, ["g"]],
    [`<X></X>\nexport const s = "<Variants id='g' />"`, []],
    [`<X>text</X>\nexport const s = "<Variants id='g' />"`, ["g"]],
    [`[^1]: note\nexport const s = "<Variants id='g' />"`, []],
    [`=\nexport const s = "<Variants id='g' />"`, ["g"]],
    [`>\nexport const s = "<Variants id='g' />"`, []],
    [`import "./x.css";\n\n<Variants id="live" />`, ["live"]],
    [
      `export const s = "<Variants id='g' />";\r\n\r\n<Variants id="live" />`,
      ["live"],
    ],
  ])("finds live MDX tags in %s", (source, ids) => {
    expect(scanSource(source, true).tags.map((tag) => tag.id)).toEqual(ids);
  });

  it("limits reference labels to 999 characters", () => {
    const definition = (size: number) =>
      `[${"a".repeat(size)}]: /guide "<Variants id='g' />"`;
    expect(scanSource(definition(999), true).tags).toEqual([]);
    expect(
      scanSource(definition(1000), true).tags.map((tag) => tag.id),
    ).toEqual(["g"]);
  });

  it("respects the inline destination nesting limit", () => {
    const nested = (n: number) =>
      `[docs](${"(".repeat(n)}url${")".repeat(n)} "<Variants id='g' />")`;
    expect(scanSource(nested(32), true).tags).toEqual([]);
    expect(scanSource(nested(33), true).tags.map((tag) => tag.id)).toEqual([
      "g",
    ]);
  });

  it("recognizes an inner link after a long malformed destination", () => {
    const source = `[outer](${"a".repeat(1040)}[inner](url "<Variants id='title' />") <Variants id="g" />`;
    expect(scanSource(source, true).tags.map((tag) => tag.id)).toEqual(["g"]);
  });

  it.each(["[x](", "[x](url ("])(
    "keeps tags after repeated incomplete %s links",
    (prefix) => {
      const source = prefix.repeat(20_000) + ' <Variants id="g" />';
      expect(scanSource(source, true).tags.map((tag) => tag.id)).toEqual(["g"]);
    },
  );

  it.each(["<X a", "<X a={", "{a", "<X\n>"])(
    "keeps the live group after repeated %s lines in an unfinished edit",
    (line) => {
      const source = `[docs](url "title\n${(line + "\n").repeat(20_000)}end") <Variants id={'g'} />`;
      expect(scanSource(source, true).tags.map((tag) => tag.id)).toEqual(["g"]);
    },
  );

  const live = '<Variants id="g"><Variant id="v">live</Variant></Variants>';
  const example = live.replace("live", "example");
  const guide =
    '<Variant id="guide">[docs](<https://example.com/a b`c> "<Variant id=\'v\'>title</Variant>") then `<Variant id="v">example</Variant>`</Variant>';
  it.each([
    ["a spaced thematic break", "- - -\n  ~~~\n" + example + "\n~~~\n" + live],
    [
      "a thematic break in a list",
      "- * * *\n    ~~~\n  " + example + "\n  ~~~\n" + live,
    ],
    ["a bare list marker", "-\n ~~~\n" + example + "\n~~~\n" + live],
    [
      "an empty item followed by a blank line",
      "1.\n\n   ~~~\n" + example + "\n~~~\n" + live,
    ],
    [
      "a tab indent across nested list items",
      "- - ~~~\n\t" + example + "\n\n" + live,
    ],
    ["a tab after a quote marker", ">\t- ~~~\n>   " + live],
    ["a tab on a continued quote", "> intro\n>\t- ~~~\n>   " + live],
    ["a tab after a list marker", "1.\t~~~\n    " + example + "\n\n" + live],
    [
      "a quoted reference definition",
      "> [x]: /url \"<Variants id='g' />\"\n\n" + live,
    ],
    ["a heading before inline code", "# `a\n" + live + " b`"],
    ["a sibling after a wide list indent", "-     ~~~\n  - ~~~\n  " + live],
    ["a literal fence opener", "```mdx `x`\n" + live],
    ["backticks across paragraphs", "`a\r\n\r\n" + live + "\r\nb`"],
    [
      "a block interrupting inline code",
      '`a\n<Variants id="g">\n<Variant id="v">live</Variant>\n</Variants>\nb`',
    ],
    ["a soft break", "`a\nb " + example + " c`\n\n" + live],
    [
      "a lazy quote continuation",
      "> intro\n`a\n> b " + example + " c`\n\n" + live,
    ],
    ["a nested quote", "> `a\n> > " + live + "\n> b`"],
    ["a nested list", "- `a\n  - " + live + "\n  b`"],
    [
      "a quoted fence marker in root code",
      "~~~\n> ~~~\n" + example + "\n~~~\n" + live,
    ],
    ["an unclosed quote fence", "> ```\n> " + example + "\n\n" + live],
    ["an unclosed list fence", "- ~~~\n  " + example + "\n\n" + live],
    [
      "consecutive fences in a quoted list",
      "> - ~~~\n>   ~~~\n>   ~~~\n>   " + example + "\n> " + live,
    ],
    ["a list inside a quote", "> - ```\n>   " + example + "\n>   ```\n" + live],
    ["a quote inside a list", "- > ~~~\n  > " + example + "\n  > ~~~\n" + live],
    [
      "a numbered line in a link title",
      "[a](b \"t\n2. ```\n<Variants id='g' />\")\nand " + live,
    ],
    [
      "nested JSX and a marker in a multiline link title",
      `[x](url 'title\n{<Card>${example.replace("example", marker)}</Card>} example')\n\n${live}`,
    ],
    [
      "a link title and an inline example",
      `<Variants id="g">\n  ${guide}\n  <Variant id="v">live</Variant>\n</Variants>`,
    ],
    [
      "a continued export with a matching string",
      `export const card = /* featured */ <Variants id="g"><Variant id="v">live</Variant></Variants>;
export const example =

  "<Variants id='g'><Variant id='v'>sample</Variant></Variants>";

{card}`,
    ],
  ])("writes only to the live MDX variant with %s", (_, source) => {
    const added = insertNote(
      scanGroup(source, "g", true),
      "v",
      { note: "real" },
      stamp,
    );
    if (!added.ok) throw new Error(added.error);
    expect(added.source).toBe(source.replace("live", marker + "live"));
    expect(listNotes(added.source, true)).toMatchObject([
      { group: "g", variant: "v", note: "real" },
    ]);
    expect(deleteNote(scanGroup(added.source, "g", true), stamp.id)).toEqual({
      ok: true,
      source,
    });
  });

  it("keeps a self-closing variant in its MDX paragraph when adding a note", () => {
    const source =
      'See [docs](<https://example.com/a>) then <Variants id="g"><Variant id="v" /></Variants>';
    const added = insertNote(
      scanGroup(source, "g", true),
      "v",
      { note: "real" },
      stamp,
    );
    if (!added.ok) throw new Error(added.error);
    expect(added.source).toBe(source.replace(" />", `>${marker}</Variant>`));
  });

  it("keeps a block MDX note on its own indented line", () => {
    const source =
      '<Variants id="g">\n  <Variant id="v">\n    live\n  </Variant>\n</Variants>';
    const added = insertNote(
      scanGroup(source, "g", true),
      "v",
      { note: "real" },
      stamp,
    );
    if (!added.ok) throw new Error(added.error);
    expect(added.source).toBe(source.replace("live", `${marker}\n    live`));
    expect(deleteNote(scanGroup(added.source, "g", true), stamp.id)).toEqual({
      ok: true,
      source,
    });
  });

  it("skips an escaped MDX expression marker", () => {
    const source = `<Variants id="g">\\${marker}</Variants>`;
    expect(listNotes(source, true)).toEqual([]);
  });

  it.each([
    ["```mdx", "```tsx", "```"],
    ["~~~mdx", "~~~\u00a0", "  ~~~~\t"],
    ["~~~tsx `x`", "code", "~~~"],
    ["````mdx", "```", "````"],
    ["~~~mdx", "```", "~~~"],
  ])("keeps %s examples inside the fence at %s", (open, sample, close) => {
    const example = [
      open,
      sample,
      '<Variants id="g"><Variant id="x" /></Variants>',
      close,
      "",
    ].join("\r\n");
    const source = example + '<Variants id="g"><Variant id="v" /></Variants>';
    const scan = scanGroup(source, "g", true);
    expect(scan.groups.length).toBe(1);
    expect(scan.tags.map((tag) => tag.id)).toEqual(["g", "v"]);
    const result = insertNote(scan, undefined, { note: "live" }, stamp);
    if (!result.ok) throw new Error(result.error);
    expect(result.source.startsWith(example)).toBe(true);
    expect(listNotes(result.source, true)).toMatchObject([
      { group: "g", note: "live" },
    ]);
  });
});
