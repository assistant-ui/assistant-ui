/// <reference types="node" />
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { toHtml } from "hast-util-to-html";
import { chromium, type Browser, type Page } from "playwright";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { TrajectoryDocument } from "../types.ts";
import { toTree } from "../tree/convert.ts";
import type { CallNode } from "../tree/nodes.ts";
import { proseOf } from "../tree/markdown.ts";
import { Prose } from "./content.tsx";
import { TrajectoryTreeTranscript } from "./transcript.tsx";

const COMMANDS = {
  "a new file": `mkdir -p src/health && cat > src/health/route.ts <<'EOF'
import type { Hono } from "hono";

export function health(app: Hono) {
  app.get("/health", (c) =>
    c.json({
      ok: true,
    }),
  );
}
EOF
cat > src/health/fixture.json <<'EOF'
{
  "ok": true
}
EOF`,
  "a body without a diff":
    "cd app && python3 - <<'EOF'\nfor a in b:\n    if a:\n\n        print(a, 'a line that is long enough to wrap where the page is narrow')\nEOF",
  "a nested body":
    "for d in a b; do if [ -d $d ]; then cat > $d/x.py <<'EOF'\ndef x():\n    return 1\nEOF\nfi; done",
  "an inline script":
    "cd app && python3 -c '\nimport json\nif json:\n    print(1)\n' | head -5",
};

const NAMES = Object.keys(COMMANDS) as (keyof typeof COMMANDS)[];

/** The command's heredocs as a run recorded them: a new file's lines all added, another's changed. */
const recorded = (command: string) => ({
  "com.assistant-ui.bakeoff": {
    commands: [
      { text: "mkdir -p src/health", exit_code: 0 },
      ...["route.ts", "fixture.json"].map((name) => {
        const path = `src/health/${name}`;
        const start = command.indexOf(`cat > ${path}`);
        return {
          text: command.slice(start, command.indexOf("\nEOF", start) + 4),
          exit_code: 0,
          redirects: [
            {
              path,
              mode: "write",
              fd: "stdout",
              before: name === "route.ts" ? "" : '{\n  "ok": false\n}\n',
            },
          ],
        };
      }),
    ],
  },
});

const htmlOf = (command: string, change?: (call: CallNode) => void) => {
  const document: TrajectoryDocument = {
    meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
    trajectories: [
      {
        type: "trajectory",
        trajectory_id: "root",
        trajectory: { status: "completed" },
        steps: [
          {
            source: "agent",
            content: [{ type: "action", action_id: "a" }],
            actions: [
              {
                action_id: "a",
                name: "Bash",
                arguments: { command },
                ...(command.startsWith("mkdir") && {
                  extensions: recorded(command),
                }),
              },
            ],
          },
        ],
      },
    ],
  };
  const tree = toTree(document)!;
  const step = tree.children.find((node) => node.type === "step");
  const call = step?.children.find((node) => node.type === "call");
  if (call) change?.(call);
  return renderToStaticMarkup(<TrajectoryTreeTranscript tree={tree} />);
};

/** Tailwind's styles for the classes of what `page` shows. */
const styleOf = async (page: Page) => {
  const css = await readFile(
    createRequire(import.meta.url).resolve("tailwindcss/index.css"),
    "utf8",
  );
  const { build } = await compile(css);
  return build(
    await page.evaluate(() =>
      [...document.querySelectorAll("[class]")].flatMap((element) => [
        ...element.classList,
      ]),
    ),
  );
};

/** Where a command's guides and rows are drawn, across in columns of its code from its left edge. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const command = document.querySelector(
      '[data-slot="trajectory-transcript-command"]',
    )!;
    const code = command.querySelector("code")!;
    const { left } = code.getBoundingClientRect();
    const probe = document.createElement("span");
    probe.style.cssText = "display:inline-block;width:100ch";
    code.append(probe);
    const ch = probe.getBoundingClientRect().width / 100;
    probe.remove();
    const guides = [...command.querySelectorAll('[aria-hidden="true"].w-px')]
      .map((guide) => guide.getBoundingClientRect())
      // The one beside a line's wrapped rows has no height where the line doesn't wrap.
      .filter((box) => box.height > 0)
      .map((box) => ({
        column: (box.left - left) / ch,
        top: box.top,
        bottom: box.bottom,
      }));
    const rows = [
      ...command.querySelectorAll("[data-command-line], [data-diff-line]"),
    ].map((row) => {
      const { top, bottom } = row.getBoundingClientRect();
      const text = row.textContent!.replaceAll("\u2060", "");
      const indent = text.length - text.trimStart().length;
      // Where its first visible character is drawn.
      const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      let at: number | undefined;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const data = node.textContent!;
        const from = data.length - data.trimStart().length;
        if (from === data.length) continue;
        const range = document.createRange();
        range.setStart(node, from);
        range.setEnd(node, from + 1);
        at = (range.getBoundingClientRect().left - left) / ch;
        break;
      }
      return { top, bottom, indent, at, text: text.trim() };
    });
    return { guides, rows };
  });

/** Playwright's own Chromium, else the machine's Chrome; not every machine has one. */
const launch = () =>
  chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
const browser: Browser | undefined = await launch().catch(() => undefined);

/** Of a pixel, or of a column: less than any screen shows. */
const NEAR = 0.02;

describe.skipIf(!browser)("a command's indent guides, in a browser", () => {
  // A browser's first page can take many seconds on a busy machine, the ones after it a fraction of one.
  beforeAll(async () => {
    await drawn(320, COMMANDS["a new file"]);
  }, 60_000);
  afterAll(() => browser?.close());

  it.each(
    NAMES.flatMap((name) =>
      [0.9, 1, 1.1, 1.25, 1.5, 2].flatMap((ratio) =>
        [320, 900].map((width) => ({ name, ratio, width })),
      ),
    ),
  )(
    "run straight: $name, $ratio device pixels a pixel, $width wide",
    async (at) => {
      const page = await browser!.newPage({
        viewport: { width: at.width, height: 900 },
        deviceScaleFactor: at.ratio,
      });
      await page.setContent(
        `<!doctype html><body>${htmlOf(COMMANDS[at.name])}`,
      );
      await page.addStyleTag({ content: await styleOf(page) });
      const { guides, rows } = await measure(page);
      await page.close();

      for (const { column } of guides)
        expect(Math.abs(column - Math.round(column))).toBeLessThan(NEAR);

      const opens = rows.findIndex(({ text }) => /<<'EOF'|-c '/.test(text));
      const closes = rows.findIndex(({ text }) => /^(?:EOF|')/.test(text));
      expect(closes - opens).toBeGreaterThan(2);
      // Beside each row of the body: the command's outermost guide, and the body's own, under the line that opens it.
      for (const column of new Set([0, rows[opens]!.indent]))
        for (const [i, row] of rows.slice(opens + 1, closes).entries()) {
          const isBeside = guides.some(
            (guide) =>
              Math.abs(guide.column - column) < NEAR &&
              guide.top < row.top + NEAR &&
              guide.bottom > row.bottom - NEAR,
          );
          expect(isBeside, `column ${column}, row ${i} of the body`).toBe(true);
        }
      for (const [i, row] of rows.slice(1).entries())
        expect(Math.abs(row.top - rows[i]!.bottom)).toBeLessThan(NEAR);
    },
  );

  const DEEP = `cat > a.py <<'EOF'\nif a:\n${" ".repeat(60)}return a_name_that_is_long + another_one\nEOF`;

  it.each([
    { name: "a body indented past the row's width", command: DEEP },
    {
      name: "a line whose columns are far past it",
      command: "echo one two three four five six seven eight nine ten eleven",
      change: (call: CallNode) => {
        call.shell!.pieces[0]!.lines = [[9000, 0, [[9000, 1]]]];
      },
    },
  ])("keep the text in a row 320 wide: $name", async ({ command, change }) => {
    const page = await browser!.newPage({
      viewport: { width: 320, height: 900 },
    });
    await page.setContent(`<!doctype html><body>${htmlOf(command, change)}`);
    await page.addStyleTag({ content: await styleOf(page) });
    const words = await page.evaluate(() => {
      const command = document.querySelector(
        '[data-slot="trajectory-transcript-command"]',
      )!;
      const row = command.getBoundingClientRect();
      const walker = document.createTreeWalker(command, NodeFilter.SHOW_TEXT);
      const out: { text: string; left: number; right: number }[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent!.replaceAll("\u2060", "").trim();
        if (!text) continue;
        const range = document.createRange();
        // Its spaces may hang past the row's end, where nothing shows them.
        const data = node.textContent!;
        range.setStart(node, data.length - data.trimStart().length);
        range.setEnd(node, data.trimEnd().length);
        for (const box of range.getClientRects())
          if (box.width > 0)
            out.push({
              text,
              left: box.left - row.left,
              right: box.right - row.right,
            });
      }
      return out;
    });
    await page.close();
    expect(words.length).toBeGreaterThan(1);
    for (const word of words) {
      expect(word.left, word.text).toBeGreaterThan(-1);
      expect(word.right, word.text).toBeLessThan(1);
    }
  });

  const drawn = async (
    width: number,
    command: string,
    change?: (call: CallNode) => void,
  ) => {
    const page = await browser!.newPage({ viewport: { width, height: 900 } });
    await page.setContent(`<!doctype html><body>${htmlOf(command, change)}`);
    await page.addStyleTag({ content: await styleOf(page) });
    const measured = await measure(page);
    await page.close();
    return measured;
  };
  const columnOf = (
    rows: { text: string; at: number | undefined }[],
    text: string,
  ) => Math.round(rows.find((row) => row.text === text)!.at! * 100) / 100;

  it("starts a line that fits where its columns say, right of its hang too", async () => {
    const closing = await drawn(
      900,
      "if true; then\n  cat > a <<'EOF'\nbody line\nEOF\nfi",
    );
    expect(columnOf(closing.rows, "EOF")).toBe(2);
    expect(columnOf(closing.rows, "fi")).toBe(0);
    const overwrite = await drawn(900, COMMANDS["a new file"]);
    const [first, deeper] = ["{", '"ok": true'].map(
      (text) => overwrite.rows.findLast((row) => row.text === text)!.at!,
    );
    expect(Math.round((deeper! - first!) * 100) / 100).toBe(2);
    expect(first).toBeGreaterThan(2);
  });

  it("starts a line no further right than its rows hang, where a narrow row hangs them less far", async () => {
    const { rows } = await drawn(
      320,
      "echo one two three four five six seven eight nine ten eleven twelve",
      (call) => {
        call.shell!.pieces[0]!.lines = [[200, 0, []]];
      },
    );
    const at = rows[0]!.at!;
    expect(at).toBeGreaterThan(10);
    expect(at).toBeLessThan(25);
  });

  it.each([200, 220, 240])(
    "keeps deeper lines right of shallower ones and of their guides in a row %i wide",
    async (width) => {
      const starts = [0, 4, 6, 7, 8, 12, 40];
      const body = starts.map((start) => `l${start}`);
      const { guides, rows } = await drawn(
        width,
        `cat > a <<'EOF'\n${body.join("\n")}\nEOF`,
        (call) => {
          const piece = call.shell!.pieces.find(({ block }) => block?.body)!;
          piece.block!.at = 60;
          piece.lines = starts.map((start, i) => [
            start,
            0,
            starts.slice(0, i).map((column) => [column]),
          ]);
        },
      );
      const lines = body.map((text) => rows.find((row) => row.text === text)!);
      for (const [i, line] of lines.slice(1).entries())
        expect(line.at, line.text).toBeGreaterThanOrEqual(lines[i]!.at! - NEAR);
      let beside = 0;
      for (const line of lines)
        for (const guide of guides) {
          if (guide.top > line.top + 1 || guide.bottom < line.bottom - 1)
            continue;
          beside++;
          expect(guide.column, line.text).toBeLessThan(line.at! - 0.5);
        }
      expect(beside).toBeGreaterThan(20);
    },
  );

  it("scrolls wide tables without squeezing their cells and fills the row with small ones", async () => {
    const page = await browser!.newPage({
      viewport: { width: 320, height: 900 },
      reducedMotion: "reduce",
    });
    const small = "| A | B |\n| --- | --- |\n| 1 | 2 |";
    const heading = "| Column heading ".repeat(6);
    const long = "A long cell ".repeat(12);
    const wide = `${heading}|\n${"| --- ".repeat(6)}|\n| ${long} | 2 | 3 | 4 | 5 | 6 |`;
    const root = proseOf(`${small}\n\n${wide}`);
    const prose = renderToStaticMarkup(<Prose root={root} />);
    await page.setContent(`<!doctype html><body>${prose}`);
    await page.locator("safe-hast").evaluate((host, tables) => {
      host.innerHTML = `<div style="overflow-x:auto">${tables}</div>`;
    }, toHtml(root));
    await page.addStyleTag({ content: await styleOf(page) });
    const sizes = await page.locator("table").evaluateAll((tables) =>
      tables.map((table) => ({
        width: table.clientWidth,
        cell: table.querySelector("td")!.clientWidth,
      })),
    );
    await page.close();
    expect(sizes[0]!.width).toBe(320);
    expect(sizes[1]!.width).toBeGreaterThan(320);
    expect(sizes[1]!.cell).toBeLessThanOrEqual(224);
    expect(sizes[1]!.cell).toBeGreaterThan(200);
  });

  it("wraps at a slash before splitting a name and keeps reads legible without hover", async () => {
    const page = await browser!.newPage({
      viewport: { width: 320, height: 900 },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    const html = htmlOf("ls", (call) => {
      delete call.shell;
      call.read = true;
      call.label = {
        verb: "Read",
        subject: `src/${"a".repeat(21)}/section-27/${"b".repeat(80)}`,
        mono: true,
        whole: true,
      };
    });
    const mixed = htmlOf("ls && mkdir out");
    await page.setContent(
      `<!doctype html><body>${html}${htmlOf("ls")}${mixed}`,
    );
    await page.addStyleTag({ content: await styleOf(page) });
    const result = await page.evaluate(() => {
      for (const fade of document.getAnimations()) fade.finish();
      const call = document.querySelector(
        '[data-slot="trajectory-transcript-call"]',
      )!;
      const commands = document.querySelectorAll(
        '[data-slot="trajectory-transcript-command"]',
      );
      const read = commands[1]!.querySelector("[data-command-line]")!;
      const words = document.createTreeWalker(call, NodeFilter.SHOW_TEXT);
      const linesOf = (name: string) => {
        words.currentNode = call;
        let at = -1;
        while (at < 0 && words.nextNode())
          at = words.currentNode.textContent!.indexOf(name);
        const range = document.createRange();
        range.setStart(words.currentNode, at);
        range.setEnd(words.currentNode, at + name.length);
        return range.getClientRects().length;
      };
      const row = call.querySelector("button")!;
      return {
        folder: linesOf("section-27"),
        file: linesOf("b".repeat(80)),
        cut: row.scrollWidth - row.clientWidth,
        width: document.documentElement.scrollWidth,
        opacity: [call, commands[0]!, read].map((row) =>
          Number(getComputedStyle(row).opacity),
        ),
      };
    });
    await page.close();
    expect(result.folder).toBe(1);
    expect(result.file).toBeGreaterThan(1);
    expect(result.cut).toBe(0);
    expect(result.width).toBe(320);
    for (const opacity of result.opacity) {
      expect(opacity).toBeGreaterThanOrEqual(0.8);
      expect(opacity).toBeLessThan(1);
    }
  });

  it("keeps the detail beside a call in a row 320 wide", async () => {
    const page = await browser!.newPage({
      viewport: { width: 320, height: 900 },
    });
    const detail = `in ${"src/authentication/".repeat(12)} · 1 file`;
    const html = htmlOf("ls", (call) => {
      delete call.shell;
      call.label = { verb: "Grep", subject: "expires", meta: [detail] };
    });
    await page.setContent(`<!doctype html><body>${html}`);
    await page.addStyleTag({ content: await styleOf(page) });
    const {
      page: whole,
      call,
      text,
      detail: rows,
    } = await page.evaluate(() => {
      const button = document.querySelector(
        '[data-slot="trajectory-transcript-call"] button',
      )!;
      const detail = button.querySelector(".ms-1")!;
      return {
        page: document.documentElement.scrollWidth,
        call: button.getBoundingClientRect().right,
        text: button.textContent,
        detail: [...detail.getClientRects()].map((box) => box.right),
      };
    });
    await page.close();
    expect(whole).toBe(320);
    expect(call).toBeLessThanOrEqual(whole);
    // Without a space between them Safari breaks inside the detail's first word.
    expect(text).toContain(`expires ${detail}`);
    expect(rows.length).toBeGreaterThan(1);
    for (const right of rows) expect(right).toBeLessThanOrEqual(call + NEAR);
  });

  it("shows the whole sentence that says where the context was compacted in a row 320 wide", async () => {
    const page = await browser!.newPage({
      viewport: { width: 320, height: 900 },
    });
    const tree = toTree({
      meta: { schema_version: "trajectory-v1", document_type: "trajectories" },
      trajectories: [
        {
          type: "trajectory",
          trajectory_id: "root",
          trajectory: { status: "completed" },
          steps: [
            { source: "system", compaction: { summary: "Fixed the toggle." } },
          ],
        },
      ],
    })!;
    await page.setContent(
      `<!doctype html><body>${renderToStaticMarkup(<TrajectoryTreeTranscript tree={tree} />)}`,
    );
    await page.addStyleTag({ content: await styleOf(page) });
    const { lines, hidden } = await page.evaluate(() => {
      const row = document.querySelector('[aria-label="System"] button span')!;
      const range = document.createRange();
      range.selectNodeContents(row);
      return {
        lines: new Set([...range.getClientRects()].map((box) => box.top)).size,
        hidden: [
          row.scrollWidth - row.clientWidth,
          row.scrollHeight - row.clientHeight,
        ],
      };
    });
    await page.close();
    expect(lines).toBe(2);
    for (const px of hidden) expect(px).toBeLessThanOrEqual(1);
  });

  it("keeps a body's guides inside a row narrower than the body sits in", async () => {
    const { guides } = await drawn(
      320,
      COMMANDS["a body without a diff"],
      (call) => {
        for (const piece of call.shell!.pieces) {
          if (!piece.block) continue;
          piece.block.at = 60;
          piece.lines = piece.lines.map(([start, hang]) => [
            start,
            hang,
            [[-62]],
          ]);
        }
      },
    );
    expect(guides.length).toBeGreaterThan(1);
    for (const { column } of guides) expect(column).toBeGreaterThan(-NEAR);
  });

  it("keeps guides off the text of lines a narrow row hangs less far", async () => {
    const page = await browser!.newPage({
      viewport: { width: 320, height: 900 },
    });
    await page.setContent(
      `<!doctype html><body>${htmlOf("if a0; then; if a1; then; if a2; then; if a3; then; if a4; then; if a5; then; if a6; then; if a7; then; if a8; then; if a9; then; if a10; then; if a11; then; if a12; then; if a13; then echo one_long_word two_long_word three_long_word four_long_word five_long_word; fi; fi; fi; fi; fi; fi; fi; fi; fi; fi; fi; fi; fi; fi")}`,
    );
    await page.addStyleTag({ content: await styleOf(page) });
    const [guides, crossed] = await page.evaluate(() => {
      const lines = document.querySelectorAll("[data-command-line]");
      let guides = 0;
      const crossed: string[] = [];
      for (const line of lines) {
        const words: DOMRect[] = [];
        const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const data = node.textContent!;
          const range = document.createRange();
          range.setStart(node, data.length - data.trimStart().length);
          range.setEnd(node, data.trimEnd().length);
          words.push(...range.getClientRects());
        }
        for (const guide of line.querySelectorAll(
          '[aria-hidden="true"].w-px',
        )) {
          const at = guide.getBoundingClientRect();
          if (at.height === 0) continue;
          guides++;
          const isOver = words.some(
            (word) =>
              at.left > word.left + 0.5 &&
              at.left < word.right - 0.5 &&
              at.top < word.bottom - 1 &&
              at.bottom > word.top + 1,
          );
          if (isOver) crossed.push(line.textContent!.trim());
        }
      }
      return [guides, crossed] as const;
    });
    await page.close();
    expect(guides).toBeGreaterThan(100);
    expect(crossed).toEqual([]);
  });
});
