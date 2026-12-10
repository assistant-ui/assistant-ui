// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import {
  Activity,
  createElement,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { pageTranslation } from "@/test/page-translation";

// Each demo is a `next/dynamic` import; load them all up front so a demo
// renders on its first commit, under fake timers.
const loaders = vi.hoisted(
  () => [] as { load: () => Promise<unknown>; Component?: ComponentType }[],
);
vi.mock("next/dynamic", () => ({
  default: (load: () => Promise<unknown>) => {
    const entry: (typeof loaders)[number] = { load };
    loaders.push(entry);
    return (props: object) => {
      if (!entry.Component) throw new Error("demo not preloaded");
      return createElement(entry.Component, props);
    };
  },
}));

const { ELEMENT_DEMOS } = await import("./element-demos");

/** Long enough for every scripted demo to play through and loop once. */
const RUN_MS = 12_000;
const TICK_MS = 100;

class NoopObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

const translation = pageTranslation();

beforeAll(async () => {
  Object.assign(globalThis, {
    ResizeObserver: NoopObserver,
    IntersectionObserver: NoopObserver,
  });
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }) as unknown as MediaQueryList;
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.scrollTo ??= () => {};
  await Promise.all(
    loaders.map(async (entry) => {
      const loaded = await entry.load();
      entry.Component = ((loaded as { default?: ComponentType }).default ??
        loaded) as ComponentType;
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

afterAll(() => translation.restore());

function Harness({
  children,
  hidden,
}: {
  children: ReactNode;
  hidden: boolean;
}) {
  return <Activity mode={hidden ? "hidden" : "visible"}>{children}</Activity>;
}

describe("element demos under page translation", () => {
  it.each(Object.keys(ELEMENT_DEMOS).sort())(
    "%s keeps running and shows its new text",
    async (key) => {
      const Demo = ELEMENT_DEMOS[key]!;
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
      const errors: unknown[] = [];
      const onError = (event: ErrorEvent) => {
        errors.push(event.error);
        event.preventDefault();
      };
      window.addEventListener("error", onError);
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation((...args) =>
          errors.push(args.map(String).join(" ")),
        );
      const stale = translation.staleWrites;
      stale.length = 0;

      let rendered = "";
      try {
        const view = render(
          <Harness hidden={false}>
            <Demo />
          </Harness>,
        );
        const play = async () => {
          for (let t = 0; t < RUN_MS; t += TICK_MS) {
            // Async, so a runtime's microtasks settle between ticks.
            await act(async () => {
              await vi.advanceTimersByTimeAsync(TICK_MS);
            });
            translation.translate(view.container);
          }
        };
        await play();
        rendered = view.container.innerHTML;
        // Leaving the page hides it; coming back shows the kept page and restarts its effects.
        for (const hidden of [true, false]) {
          act(() => {
            view.rerender(
              <Harness hidden={hidden}>
                <Demo />
              </Harness>,
            );
          });
        }
        await play();
      } finally {
        window.removeEventListener("error", onError);
        consoleError.mockRestore();
      }

      expect(errors.map(String).join("\n"), "errors").toBe("");
      expect(rendered, "the demo renders").not.toBe("");
      expect(
        stale.join("\n"),
        "text updated where the translation hid it",
      ).toBe("");
    },
  );
});

describe("controls under page translation", () => {
  it("read-aloud's speed button shows each new rate", () => {
    const Demo = ELEMENT_DEMOS["read-aloud"]!;
    const stale = translation.staleWrites;
    stale.length = 0;
    const view = render(<Demo />);
    const speed = () => view.getByRole("button", { name: /^Playback speed/ });

    for (const rate of ["1.25", "1.5", "2", "1"]) {
      translation.translate(view.container);
      act(() => {
        fireEvent.click(speed());
      });
      expect(speed().textContent).toBe(`${rate}×`);
    }
    expect(stale.join("\n"), "text updated where the translation hid it").toBe(
      "",
    );
  });
});
