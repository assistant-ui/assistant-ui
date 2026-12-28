// @vitest-environment jsdom

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { act, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { DEFAULT_ONLY_STATE_SLUGS, ELEMENT_STATES } from "./index";
import { ELEMENTS } from "@/components/pages/elements/registry";
import { GENERATIVE_STATES } from "./generative";
import { DEFAULT_STATE_KEY, type ElementStates } from "./types";

const catalogSlugs = ELEMENTS.map((entry) => entry.slug);

// jsdom lacks the layout APIs the elements observe; fixtures only need them to exist.
class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
Object.assign(globalThis, {
  ResizeObserver: NoopObserver,
  IntersectionObserver: NoopObserver,
});
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }) as MediaQueryList;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.scrollTo ??= () => {};

const dir = join(process.cwd(), "components/demo/elements/states");
const NOT_STATE_FILES = new Set(["types.ts", "index.ts", "generative.tsx"]);
const stateFiles = readdirSync(dir)
  .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
  .filter((file) => !NOT_STATE_FILES.has(file));
const stateLoaders = import.meta.glob<ElementStates>(
  ["./*.tsx", "!./*.test.tsx", "!./generative.tsx"],
  { import: "states" },
);
const elements = [
  ...(await Promise.all(
    stateFiles.map(async (file) => {
      const load = stateLoaders[`./${file}`];
      if (!load) throw new Error(`The glob does not match ${file}`);
      const states = await load();
      return { slug: file.replace(/\.tsx?$/, ""), states, source: states };
    }),
  )),
  ...Object.entries(GENERATIVE_STATES).map(([slug, states]) => ({
    slug,
    states,
    source: GENERATIVE_STATES,
  })),
];

describe("element states", () => {
  it("defines states for every catalog element", () => {
    const missing = catalogSlugs.filter((slug) => !ELEMENT_STATES[slug]);
    expect(missing).toEqual([]);
  });

  it("keys states by real catalog slugs", () => {
    const slugs = new Set(catalogSlugs);
    const unknown = Object.keys(ELEMENT_STATES).filter((s) => !slugs.has(s));
    expect(unknown).toEqual([]);
  });

  it("has one set of states for every catalog element", () => {
    expect(elements.map(({ slug }) => slug).sort()).toEqual(
      [...catalogSlugs].sort(),
    );
  });

  it("loads each element's own states and lists exactly those holding only default", async () => {
    const defaultOnly: string[] = [];
    for (const { slug, states, source } of elements) {
      expect(await ELEMENT_STATES[slug]?.(), slug).toBe(source);
      if (states.length === 1) defaultOnly.push(slug);
    }
    expect(defaultOnly.sort()).toEqual([...DEFAULT_ONLY_STATE_SLUGS].sort());
  });

  for (const { slug, states } of elements) {
    describe(slug, () => {
      it("starts with the default state and has well-formed entries", () => {
        expect(states[0].key).toBe(DEFAULT_STATE_KEY);
        const keys = states.map((state) => state.key);
        expect(new Set(keys).size, "duplicate state key").toBe(keys.length);
        for (const state of states) {
          expect(state.key, state.key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
          expect(state.label.length, state.label).toBeLessThanOrEqual(16);
          expect(
            state.label.split(" ").length,
            state.label,
          ).toBeLessThanOrEqual(2);
          expect(state.label[0], state.label).toBe(
            state.label[0]!.toUpperCase(),
          );
          if (state.key === DEFAULT_STATE_KEY) continue;
          expect(state.Component, `${state.key} has no fixture`).toBeTypeOf(
            "function",
          );
          expect(state.note, `${state.key} has no note`).toBeTruthy();
          expect(state.note, state.key).not.toMatch(/—/);
        }
      });

      if (DEFAULT_ONLY_STATE_SLUGS.has(slug)) return;

      it("renders every fixture", async () => {
        vi.useFakeTimers({
          toFake: [
            "setInterval",
            "clearInterval",
            "setTimeout",
            "clearTimeout",
            "requestAnimationFrame",
            "cancelAnimationFrame",
            "performance",
            "Date",
          ],
        });
        onTestFinished(() => {
          // jsdom runs focus fixup on an interval started through the global
          // setInterval; one left pending on the fake clock disables fixup for
          // the rest of the file.
          vi.runOnlyPendingTimers();
          vi.useRealTimers();
        });
        for (const state of states) {
          const Fixture = state.Component;
          if (!Fixture) continue;
          expect(() => renderToString(<Fixture />), state.key).not.toThrow();
          // Stands in for the state switcher: a fixture must not take focus on
          // mount, or arrowing onto its state leaves the radiogroup.
          const switcher = document.createElement("button");
          document.body.append(switcher);
          switcher.focus();
          const view = render(<Fixture />);
          await act(async () => {
            // Lazy imports load outside the fake clock.
            await vi.dynamicImportSettled();
            await vi.advanceTimersByTimeAsync(20);
          });
          const html = view.container.innerHTML;
          const focused = document.activeElement;
          view.unmount();
          switcher.remove();
          expect(
            focused === switcher,
            `${state.key} moves focus to ${focused?.outerHTML.slice(0, 80)}`,
          ).toBe(true);
          expect(
            />[^<\s]/.test(html) ||
              /<(svg|img|canvas|video|audio|iframe|input|textarea)\b/.test(
                html,
              ),
            `${state.key} renders no text or media`,
          ).toBe(true);
        }
      });
    });
  }
});
