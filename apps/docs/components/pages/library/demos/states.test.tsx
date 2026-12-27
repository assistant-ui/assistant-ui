// @vitest-environment jsdom

import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_STATE_KEY } from "@/components/demo/elements/states/types";
import {
  ELEMENT_SECTIONS,
  elementRegistryName,
} from "@/components/pages/elements/registry";
import { LIBRARY_ITEM_DEMOS } from "../library-demos";
import { loadLibraryStates } from "./states";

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

/** Each element slug with the variant keys its Library items show it in. */
const variantsBySlug = new Map<string, Set<string | undefined>>();
for (const section of ELEMENT_SECTIONS) {
  for (const element of section.elements) {
    const names = new Set([
      elementRegistryName(element),
      element.standaloneItem,
    ]);
    const keys = [...names].flatMap((name) =>
      name && LIBRARY_ITEM_DEMOS[name]
        ? LIBRARY_ITEM_DEMOS[name].map((demo) => demo.key)
        : (element.variants?.map((v) => `${element.slug}/${v.key}`) ?? [
            element.slug,
          ]),
    );
    for (const key of keys) {
      if (key === element.standaloneItem) continue;
      const [slug = key, variant] = key.split("/");
      const variants = variantsBySlug.get(slug) ?? new Set();
      variants.add(variant);
      variantsBySlug.set(slug, variants);
    }
  }
}

const fixtures = await Promise.all(
  [...variantsBySlug].map(async ([slug, variants]) => ({
    slug,
    variants,
    states: await loadLibraryStates(slug),
  })),
);

describe("Library states", () => {
  for (const { slug, variants, states } of fixtures) {
    it(`${slug}: draws every state in every variant it applies to`, () => {
      expect.assert(states, `Missing states for ${slug}`);
      expect(states[0].key).toBe(DEFAULT_STATE_KEY);
      const keys = states.map((state) => state.key);
      expect(new Set(keys).size, "duplicate state key").toBe(keys.length);
      for (const state of states.slice(1)) {
        expect(state.label.split(" ").length, state.label).toBeLessThanOrEqual(
          2,
        );
        expect(state.note, `${state.key} has no note`).toBeTruthy();
        const Component = state.Component;
        expect(Component, `${state.key} has no fixture`).toBeTypeOf("function");
        if (!Component) continue;
        for (const only of state.only ?? []) {
          expect(variants.has(only), `${state.key} names ${only}`).toBe(true);
        }
        const applicable = [...variants].filter(
          (variant) =>
            !state.only ||
            (variant !== undefined && state.only.includes(variant)),
        );
        expect(
          applicable.length,
          `${state.key} applies to no variant`,
        ).toBeGreaterThan(0);
        for (const variant of applicable) {
          expect(
            () => renderToString(<Component variant={variant} />),
            `${state.key} in ${variant}`,
          ).not.toThrow();
        }
      }
    });
  }
});
