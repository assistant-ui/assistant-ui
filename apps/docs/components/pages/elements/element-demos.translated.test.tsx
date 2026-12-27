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

type DemoProps = { onPreload?: (preload: () => Promise<void>) => void };

// The first commit must include the loaded demo before the fake clock advances.
vi.mock("@/lib/dynamic", async (importOriginal) => ({
  ...(await importOriginal()),
  default: (load: () => Promise<unknown>) => {
    let Component: ComponentType | undefined;
    const preload = async () => {
      const loaded = await load();
      Component = ((loaded as { default?: ComponentType }).default ??
        loaded) as ComponentType;
    };
    return ({ onPreload, ...props }: DemoProps) => {
      if (onPreload) {
        onPreload(preload);
        return null;
      }
      if (!Component) throw new Error("demo not preloaded");
      return createElement(Component, props);
    };
  },
}));

const { ELEMENT_DEMOS } = await import("./element-demos");

async function loadDemo(key: string) {
  const Demo = ELEMENT_DEMOS[key] as ComponentType<DemoProps>;
  const preloads: (() => Promise<void>)[] = [];
  const view = render(<Demo onPreload={(preload) => preloads.push(preload)} />);
  view.unmount();
  if (!preloads.length) throw new Error(`Missing demo loader for ${key}`);
  await Promise.all(preloads.map((preload) => preload()));
  return Demo;
}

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

beforeAll(() => {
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

describe.each(Object.keys(ELEMENT_DEMOS).sort())(
  "element demos under page translation %s",
  (key) => {
    let Demo: ComponentType;
    beforeAll(async () => {
      Demo = await loadDemo(key);
    });

    it("keeps running and shows its new text", async () => {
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
    });
  },
);

describe("controls under page translation", () => {
  const runInteractive = async (
    key: string,
    exercise: (view: ReturnType<typeof render>) => Promise<void> | void,
  ) => {
    const Demo = await loadDemo(key);
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener("error", onError);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation((...args) => errors.push(args.map(String).join(" ")));
    const stale = translation.staleWrites;
    stale.length = 0;

    try {
      const view = render(<Demo />);
      translation.translate(document.body);
      await exercise(view);
    } finally {
      window.removeEventListener("error", onError);
      consoleError.mockRestore();
    }

    expect(errors.map(String).join("\n"), "errors").toBe("");
    expect(stale.join("\n"), "text updated where the translation hid it").toBe(
      "",
    );
  };

  it("read-aloud's speed button shows each new rate", async () => {
    const Demo = await loadDemo("read-aloud");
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

  it("message-branches updates counter on previous and next", async () => {
    await runInteractive("message-branches", (view) => {
      fireEvent.click(view.getByLabelText("Show next response"));
      expect(view.container.textContent).toContain("2 / 3");
      translation.translate(view.container);
      fireEvent.click(view.getByLabelText("Show previous response"));
      expect(view.container.textContent).toContain("1 / 3");
    });
  });

  it("reviewable-diff updates kept and apply counts on keep and discard", async () => {
    await runInteractive("reviewable-diff", (view) => {
      fireEvent.click(view.getByLabelText("Keep hunk @@ -12,6 +12,7"));
      expect(view.container.textContent).toContain("1 of 2 kept");
      expect(view.container.textContent).toContain("Apply 1");
      translation.translate(view.container);
      fireEvent.click(view.getByLabelText("Discard hunk @@ -31,4 +32,5"));
      expect(view.container.textContent).toContain("1 OF 2 KEPT");
      expect(view.container.textContent).toContain("discarded");
      expect(view.container.textContent).toContain("All reviewed");
      translation.translate(view.container);
      fireEvent.click(view.getByRole("button", { name: /apply 1/i }));
      expect(view.container.textContent).toContain("0 of 2 kept");
      expect(view.container.textContent).toContain("Apply 0");
    });
  });

  it("tool-error updates retrying label and attempt count on retry", async () => {
    await runInteractive("tool-error", async (view) => {
      vi.useFakeTimers();
      fireEvent.click(view.getByRole("button", { name: /retry/i }));
      expect(view.container.textContent).toContain("Retrying");
      translation.translate(view.container);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1600);
      });
      expect(view.container.textContent).toContain("2/3");
      expect(view.container.textContent).toContain("Retry");
    });
  });

  it("message-queue updates queued count on cancel", async () => {
    await runInteractive("message-queue", (view) => {
      fireEvent.click(
        view.getByLabelText('Remove "Also add a changeset" from the queue'),
      );
      expect(view.container.textContent).toContain("2 queued");
    });
  });

  it("image-gallery updates visible counter and dialog title on navigation", async () => {
    await runInteractive("image-gallery", (view) => {
      const firstThumb = view.container.querySelector("button");
      expect(firstThumb).not.toBeNull();
      fireEvent.click(firstThumb!);
      translation.translate(document.body);
      fireEvent.click(view.getByLabelText("Next image"));
      expect(document.body.textContent).toContain("2 / 5");
      expect(document.body.textContent).toContain("Image 2 of 5");
      translation.translate(document.body);
      fireEvent.click(view.getByLabelText("Previous image"));
      expect(document.body.textContent).toContain("1 / 5");
      expect(document.body.textContent).toContain("Image 1 of 5");
    });
  });

  it("media-player/audio updates current time label on timeupdate", async () => {
    await runInteractive("media-player/audio", (view) => {
      const audio = view.container.querySelector("audio");
      expect(audio).not.toBeNull();
      Object.defineProperty(audio!, "currentTime", {
        configurable: true,
        value: 3,
      });
      fireEvent.timeUpdate(audio!);
      expect(view.container.textContent).toContain("0:03\u00a0/ 0:05");
    });
  });
});
