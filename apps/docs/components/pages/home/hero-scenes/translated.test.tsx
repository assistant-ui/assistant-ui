// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { Activity, type ComponentType } from "react";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { pageTranslation } from "@/test/page-translation";
import { ApprovalScene } from "./approval";
import { ChatScene } from "./chat";
import { DataScene } from "./data";
import { ImagesScene } from "./images";
import { McpScene } from "./mcp";

const SCENES: [string, ComponentType][] = [
  ["chat", ChatScene],
  ["approval", ApprovalScene],
  ["data", DataScene],
  ["mcp", McpScene],
  ["images", ImagesScene],
];

/** Longest scene, with room to spare. */
const RUN_MS = 16_000;
const TICK_MS = 30;

const translation = pageTranslation();
const { translate } = translation;

function Harness({ Scene, hidden }: { Scene: ComponentType; hidden: boolean }) {
  return (
    <Activity mode={hidden ? "hidden" : "visible"}>
      <Scene />
    </Activity>
  );
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.useFakeTimers({
    toFake: [
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
      "performance",
    ],
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

afterAll(() => translation.restore());

describe.each(SCENES)("%s scene under page translation", (_, Scene) => {
  it("keeps running and shows translated text after leaving and coming back", () => {
    const errors: unknown[] = [];
    translation.staleWrites.length = 0;
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener("error", onError);

    const firstRun: (string | null)[] = [];
    const secondRun: (string | null)[] = [];
    try {
      // One copy is translated as it runs; the other is the untranslated reference.
      const translated = render(<Harness Scene={Scene} hidden={false} />);
      const reference = render(<Harness Scene={Scene} hidden={false} />);
      const readShown = () => translated.container.textContent;
      const readExpected = () => reference.container.textContent?.toUpperCase();

      const play = (frames: (string | null)[]) => {
        for (let t = 0; t < RUN_MS; t += TICK_MS) {
          act(() => {
            vi.advanceTimersByTime(TICK_MS);
          });
          translate(translated.container);
          const shown = readShown();
          expect(shown).toBe(readExpected());
          frames.push(shown);
          if (vi.getTimerCount() === 0) break;
        }
      };

      play(firstRun);
      // Leaving the page hides it; coming back shows the kept page and restarts the scene.
      for (const hidden of [true, false]) {
        act(() => {
          translated.rerender(<Harness Scene={Scene} hidden={hidden} />);
          reference.rerender(<Harness Scene={Scene} hidden={hidden} />);
        });
      }
      play(secondRun);
    } finally {
      window.removeEventListener("error", onError);
    }

    expect(errors).toEqual([]);
    expect(translation.staleWrites).toEqual([]);
    // Both copies stopping together would still match, so each run must move by itself.
    expect(new Set(firstRun).size, "texts on arrival").toBeGreaterThan(1);
    expect(new Set(secondRun).size, "texts after coming back").toBeGreaterThan(
      1,
    );
    expect(secondRun.at(-1), "final text after coming back").toBe(
      firstRun.at(-1),
    );
  });
});
