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

function play(container: HTMLElement, read: (root: HTMLElement) => string) {
  const frames: string[] = [];
  for (let t = 0; t < RUN_MS; t += TICK_MS) {
    act(() => {
      vi.advanceTimersByTime(TICK_MS);
    });
    frames.push(read(container));
    if (vi.getTimerCount() === 0) break;
  }
  return frames;
}

describe.each(SCENES)("%s scene under page translation", (_, Scene) => {
  let expected: string[];

  beforeEach(() => {
    const reference = render(<Harness Scene={Scene} hidden={false} />);
    expected = play(reference.container, (root) =>
      root.textContent.toUpperCase(),
    );
    reference.unmount();
  });

  it("keeps running and shows translated text after leaving and coming back", () => {
    const errors: unknown[] = [];
    translation.staleWrites.length = 0;
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener("error", onError);
    const readTranslated = (root: HTMLElement) => {
      translate(root);
      return root.textContent;
    };

    try {
      expect(new Set(expected).size, "the scene progresses").toBeGreaterThan(1);
      const view = render(<Harness Scene={Scene} hidden={false} />);
      expect(play(view.container, readTranslated), "on arrival").toEqual(
        expected,
      );

      view.rerender(<Harness Scene={Scene} hidden />);
      view.rerender(<Harness Scene={Scene} hidden={false} />);
      expect(play(view.container, readTranslated), "after coming back").toEqual(
        expected,
      );
    } finally {
      window.removeEventListener("error", onError);
    }

    expect(errors).toEqual([]);
    expect(translation.staleWrites).toEqual([]);
  });
});
