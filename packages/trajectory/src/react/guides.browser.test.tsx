/// <reference types="node" />
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { afterAll, describe, expect, it } from "vitest";
import type { TrajectoryDocument } from "../types.ts";
import { toTree } from "../tree/convert.ts";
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

const htmlOf = (command: string) => {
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
  return renderToStaticMarkup(
    <TrajectoryTreeTranscript tree={toTree(document)} />,
  );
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
      return { top, bottom, indent, text: text.trim() };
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
});
