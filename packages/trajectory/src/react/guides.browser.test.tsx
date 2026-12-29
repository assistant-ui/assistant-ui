/// <reference types="node" />
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { renderToStaticMarkup } from "react-dom/server";
import { compile } from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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

const pageOf = async (command: string) => {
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
  const html = renderToStaticMarkup(
    <TrajectoryTreeTranscript tree={toTree(document)} />,
  );
  const css = await readFile(
    createRequire(import.meta.url).resolve("tailwindcss/index.css"),
    "utf8",
  );
  const { build } = await compile(css);
  const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap(([, names]) =>
    names!.replaceAll("&amp;", "&").replaceAll("&gt;", ">").split(" "),
  );
  return `<!doctype html><style>${build(classes)}</style><body>${html}`;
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
      const text = row.textContent!.replaceAll("\u2060", "").trim();
      return { top, bottom, text };
    });
    return { guides, rows };
  });

/** Playwright's own Chromium, else the machine's Chrome; not every machine has one. */
const launch = () =>
  chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
const browser: Browser | undefined = await launch().catch(() => undefined);

/** Of a pixel, or of a column: less than any zoom shows. */
const NEAR = 0.02;

describe.skipIf(!browser)("a command's indent guides, in a browser", () => {
  const pages = new Map<string, string>();
  beforeAll(async () => {
    for (const [name, command] of Object.entries(COMMANDS))
      pages.set(name, await pageOf(command));
  });
  afterAll(() => browser?.close());

  it.each(
    Object.keys(COMMANDS).flatMap((name) =>
      [0.9, 1, 1.1, 1.25, 1.5, 2].flatMap((zoom) =>
        [320, 900].map((width) => ({ name, zoom, width })),
      ),
    ),
  )("run straight: $name, zoom $zoom, $width wide", async (at) => {
    const page = await browser!.newPage({
      viewport: { width: at.width, height: 900 },
      deviceScaleFactor: at.zoom,
    });
    await page.setContent(pages.get(at.name)!);
    const { guides, rows } = await measure(page);
    await page.close();

    for (const { column } of guides)
      expect(Math.abs(column - Math.round(column))).toBeLessThan(NEAR);

    const opens = rows.findIndex(({ text }) => /<<'EOF'|-c '/.test(text));
    const closes = rows.findIndex(({ text }) => /^(?:EOF|')/.test(text));
    expect(closes - opens).toBeGreaterThan(2);
    // The outermost guide of the command that has a body, or of the body itself, is beside each row of the body.
    for (const [i, row] of rows.slice(opens + 1, closes).entries()) {
      const outer = guides.some(
        ({ column, top, bottom }) =>
          Math.abs(column) < NEAR &&
          top < row.top + NEAR &&
          bottom > row.bottom - NEAR,
      );
      expect(outer, `beside row ${i} of the body`).toBe(true);
    }
    for (const [i, row] of rows.slice(1).entries())
      expect(Math.abs(row.top - rows[i]!.bottom)).toBeLessThan(NEAR);
  });
});
