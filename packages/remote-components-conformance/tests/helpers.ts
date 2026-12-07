import { expect, type Frame, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

export const OUT = path.resolve(import.meta.dirname, "../.out");

/** `RC_VARIANT=static` renders every remote as its component in static HTML (no React in the frame). */
export const VARIANT = process.env.RC_VARIANT
  ? `&variant=${process.env.RC_VARIANT}`
  : "";

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const frame = (page: Page, id = "main") =>
  page.frameLocator(`#remote .subject-${id} iframe`);
export const events = (page: Page) => page.evaluate(() => window.__events);

const revealed = (page: Page) =>
  page.locator("#remote [data-rc-slot][data-rc-revealed]");

export const expectRevealed = (page: Page, count: number, timeout?: number) =>
  expect(revealed(page)).toHaveCount(
    count,
    timeout === undefined ? {} : { timeout },
  );

export const firstRevealed = (page: Page) =>
  expect(revealed(page).first()).toBeVisible({ timeout: 15_000 });

export async function ready(page: Page, count = 1): Promise<void> {
  await firstRevealed(page);
  await expect(revealed(page)).not.toHaveCount(0);
  if (count > 1) await expectRevealed(page, count, 15_000);
}

export async function focused(
  page: Page,
  format: "url" | "subject" = "url",
): Promise<string> {
  let handle = await page.evaluateHandle((format) => {
    let active = document.activeElement;
    if (format === "url")
      while (active?.shadowRoot?.activeElement)
        active = active.shadowRoot.activeElement;
    return active;
  }, format);
  const host = await handle.evaluate((a) =>
    a?.tagName === "IFRAME" ? null : `host:${a?.id || a?.tagName}`,
  );
  if (host !== null) return host;
  const parts =
    format === "subject"
      ? [
          await handle.evaluate(
            (a) =>
              a
                ?.closest("[data-rc-slot]")
                ?.className.match(/subject-(\S+)/)?.[1] ?? "?",
          ),
        ]
      : [];
  for (let depth = 0; depth < 4; depth++) {
    const f = await handle.asElement()?.contentFrame();
    if (f == null) break;
    const active = f.evaluateHandle(() => document.activeElement);
    const inner = await (format === "url" ? active.catch(() => null) : active);
    if (inner === null) break;
    const probe = await inner.evaluate((a) => {
      if (a === null || a === document.body) return "body";
      return a.tagName === "IFRAME"
        ? null
        : ((a as HTMLElement).dataset.probe ?? a.tagName);
    });
    if (probe !== null) {
      if (format === "subject") return [...parts, probe].join(">");
      const path = f.url().startsWith("blob:")
        ? "scf"
        : new URL(f.url()).pathname;
      return `${path}:${probe}`;
    }
    parts.push("frame");
    handle = inner;
  }
  return format === "subject" ? parts.join(">") : "unknown";
}

export function countPortMessages(page: Page, method: string) {
  return page.addInitScript((method) => {
    const w = Object.assign(window, { __messageCount: 0 });
    const post = MessagePort.prototype.postMessage;
    MessagePort.prototype.postMessage = function (
      this: MessagePort,
      m: unknown,
      ...rest: unknown[]
    ) {
      if (
        m !== null &&
        typeof m === "object" &&
        "method" in m &&
        m.method === method
      )
        w.__messageCount++;
      return (post as (...args: unknown[]) => void).call(this, m, ...rest);
    };
  }, method);
}

export const messageCount = () =>
  (window as Window & { __messageCount?: number }).__messageCount ?? 0;

export async function captureColumns(page: Page, region: Box) {
  const shot = async (offset: number) =>
    PNG.sync.read(
      await page.screenshot({
        clip: { ...region, x: offset + region.x, y: 40 + region.y },
        animations: "disabled",
        caret: "hide",
      }),
    );
  return [await shot(20), await shot(660)] as const;
}

/** Waits until `n` remote slots are revealed, fonts are loaded everywhere, and geometry is stable. */
export async function settle(page: Page, n?: number): Promise<void> {
  const count = n ?? (await page.locator("#inline .subject").count());
  await expectRevealed(page, count, 15_000);
  // Every slot in every frame (nested remotes, remotes in the inline column) is revealed.
  await expect
    .poll(
      async () => {
        let pending = 0;
        for (const f of page.frames())
          pending += await f
            .evaluate(
              () =>
                document.querySelectorAll(
                  "[data-rc-slot]:not([data-rc-revealed])",
                ).length,
            )
            .catch(() => 0);
        return pending;
      },
      { timeout: 15_000 },
    )
    .toBe(0);
  // Every remote has laid out at its slot's current width and sub-pixel
  // position (a change that keeps the height sends no size report, so host
  // geometry alone can look settled while a remote is a frame behind).
  await expect
    .poll(
      async () => {
        let behind = 0;
        for (const f of page.frames()) {
          if (f === page.mainFrame()) continue;
          const el = await f.frameElement().catch(() => null);
          if (el === null) continue;
          const host = await el
            .evaluate((e) => {
              if (!(e as Element).parentElement?.hasAttribute("data-rc-sizer"))
                return null;
              const s = (e as Element).parentElement!.getBoundingClientRect();
              const f = (e as Element).getBoundingClientRect();
              // The remote lays out at the sizer's width, or at the slot's
              // content width when the sizer is wider (SPEC §7.3).
              const slot = (e as Element).parentElement!.parentElement!;
              const cs = getComputedStyle(slot);
              const px = (v: string): number => parseFloat(v) || 0;
              const content =
                slot.getBoundingClientRect().width -
                px(cs.borderLeftWidth) -
                px(cs.borderRightWidth) -
                px(cs.paddingLeft) -
                px(cs.paddingRight);
              return {
                x: s.x - f.x,
                y: s.y - f.y,
                width: content < s.width - 0.5 ? Math.max(0, content) : s.width,
              };
            })
            .catch(() => null);
          if (host === null) continue;
          // <html> is the remote's root (the slot).
          const root = await f
            .evaluate(() =>
              "rc" in window
                ? (document.documentElement
                    .getBoundingClientRect()
                    .toJSON() as { x: number; y: number; width: number })
                : undefined,
            )
            .catch(() => undefined);
          // Same width as the sizer, and placed on the sizer's sub-pixel position inside the frame.
          if (
            root !== undefined &&
            (Math.abs(root.width - host.width) > 0.01 ||
              Math.abs(root.x - host.x) > 0.01 ||
              Math.abs(root.y - host.y) > 0.01)
          )
            behind++;
        }
        return behind;
      },
      { timeout: 15_000 },
    )
    .toBe(0);
  // Remote frames render in their own process: let each produce two frames
  // so the screenshot does not catch a compositor frame from before settling.
  for (const f of page.frames()) {
    if (f !== page.mainFrame())
      await f
        .evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            ),
        )
        .catch(() => undefined);
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  for (const f of await remoteFrames(page))
    await f.evaluate(() => document.fonts.ready.then(() => undefined));
  let prev = "";
  for (let i = 0; i < 40; i++) {
    const snap = await page.evaluate(
      () =>
        new Promise<string>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              resolve(
                JSON.stringify(
                  [...document.querySelectorAll(".subject, iframe")].map((e) =>
                    e.getBoundingClientRect().toJSON(),
                  ),
                ),
              ),
            ),
          ),
        ),
    );
    if (snap === prev) return;
    prev = snap;
  }
  throw new Error("Layout did not settle");
}

export async function remoteFrames(page: Page): Promise<Frame[]> {
  const handles = await page
    .locator("#remote .subject iframe")
    .elementHandles();
  const frames: Frame[] = [];
  for (const h of handles) {
    const f = await h.contentFrame();
    if (f !== null) frames.push(f);
  }
  return frames;
}

/** Rects of `.subject` elements relative to their column. */
async function subjectRects(
  page: Page,
  column: "inline" | "remote",
): Promise<Box[]> {
  return page.evaluate((col) => {
    const c = document.getElementById(col)!.getBoundingClientRect();
    return [...document.querySelectorAll(`#${col} .subject`)].map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.x - c.x, y: r.y - c.y, width: r.width, height: r.height };
    });
  }, column);
}

/** Probe rects (data-probe) per subject, relative to the column. */
async function probeRects(
  page: Page,
  column: "inline" | "remote",
): Promise<Record<string, Box>[]> {
  if (column === "inline") {
    return page.evaluate(() => {
      const c = document.getElementById("inline")!.getBoundingClientRect();
      return [...document.querySelectorAll("#inline .subject")].map((s) => {
        const out: Record<
          string,
          { x: number; y: number; width: number; height: number }
        > = {};
        for (const p of s.querySelectorAll<HTMLElement>("[data-probe]")) {
          const r = p.getBoundingClientRect();
          out[p.dataset.probe!] = {
            x: r.x - c.x,
            y: r.y - c.y,
            width: r.width,
            height: r.height,
          };
        }
        return out;
      });
    });
  }
  const col = await page.evaluate(
    () =>
      document.getElementById("remote")!.getBoundingClientRect().toJSON() as {
        x: number;
        y: number;
      },
  );
  const dpr = await page.evaluate(() => devicePixelRatio);
  const iframes = await page
    .locator("#remote .subject iframe")
    .elementHandles();
  const result: Record<string, Box>[] = [];
  for (const h of iframes) {
    const fr = (await h.evaluate((e) =>
      (e as Element).getBoundingClientRect().toJSON(),
    )) as Box;
    const frame = await h.contentFrame();
    const inner = frame
      ? await frame.evaluate(() => {
          const out: Record<
            string,
            { x: number; y: number; width: number; height: number }
          > = {};
          for (const p of document.querySelectorAll<HTMLElement>(
            "[data-probe]",
          )) {
            const r = p.getBoundingClientRect();
            out[p.dataset.probe!] = {
              x: r.x,
              y: r.y,
              width: r.width,
              height: r.height,
            };
          }
          return out;
        })
      : {};
    const mapped: Record<string, Box> = {};
    // The browser paints the frame at its device-pixel-snapped origin.
    const ox = Math.round(fr.x * dpr) / dpr;
    const oy = Math.round(fr.y * dpr) / dpr;
    for (const [k, r] of Object.entries(inner))
      mapped[k] = {
        x: ox + r.x - col.x,
        y: oy + r.y - col.y,
        width: r.width,
        height: r.height,
      };
    result.push(mapped);
  }
  return result;
}

const TOLERANCE = 0.5;

function expectBoxesClose(a: Box[], b: Box[], label: string): void {
  expect(b.length, `${label}: count`).toBe(a.length);
  a.forEach((ra, i) => {
    const rb = b[i]!;
    for (const k of ["x", "y", "width", "height"] as const) {
      expect(
        Math.abs(ra[k] - rb[k]),
        `${label}[${i}].${k}: inline ${ra[k]} vs remote ${rb[k]}`,
      ).toBeLessThanOrEqual(TOLERANCE);
    }
  });
}

export async function compareGeometry(page: Page): Promise<void> {
  expectBoxesClose(
    await subjectRects(page, "inline"),
    await subjectRects(page, "remote"),
    "subject",
  );
  const pi = await probeRects(page, "inline");
  const pr = await probeRects(page, "remote");
  expect(pr.length).toBe(pi.length);
  pi.forEach((probes, i) => {
    for (const [name, box] of Object.entries(probes)) {
      const other = pr[i]?.[name];
      expect(other, `probe ${name} missing in remote ${i}`).toBeDefined();
      expectBoxesClose([box], [other!], `probe ${i}.${name}`);
    }
  });
}

/**
 * Screenshots both columns (same size, integer offsets) and pixel-diffs
 * them. Returns the number of differing pixels; writes a diff PNG.
 */
export async function comparePixels(
  page: Page,
  name: string,
  maxDiffPixels = 0,
): Promise<number> {
  const h = await page.evaluate(() => {
    const cols = ["inline", "remote"].map((id) => document.getElementById(id)!);
    let bottom = 0;
    for (const c of cols)
      for (const el of c.querySelectorAll("*"))
        bottom = Math.max(bottom, el.getBoundingClientRect().bottom);
    return Math.ceil(Math.min(bottom, window.innerHeight) - 40) + 8;
  });
  const [a, b] = await captureColumns(page, {
    x: 0,
    y: 0,
    width: 600,
    height: Math.max(h, 1),
  });
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, {
    threshold: 0.1,
  });
  mkdirSync(path.join(OUT, "diffs"), { recursive: true });
  if (n > 0)
    writeFileSync(path.join(OUT, "diffs", `${name}.png`), PNG.sync.write(diff));
  expect(
    n,
    `${name}: ${n} pixels differ (see .out/diffs/${name}.png)`,
  ).toBeLessThanOrEqual(maxDiffPixels);
  return n;
}
