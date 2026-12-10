// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { Activity, type ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

/**
 * Rewrites the DOM the way Chrome's and Safari's page translation do: each text
 * node is swapped for nested <font> elements holding the translation (here, the
 * text in capitals). React keeps pointing at the detached original.
 */
function translate(root: Element) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text;
    if (!text.data.trim() || text.parentElement?.tagName === "FONT") continue;
    nodes.push(text);
  }
  for (const text of nodes) {
    const outer = document.createElement("font");
    const inner = document.createElement("font");
    inner.textContent = text.data.toUpperCase();
    outer.append(inner);
    text.replaceWith(outer);
  }
}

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

describe.each(SCENES)("%s scene under page translation", (_, Scene) => {
  it("keeps running and shows translated text after leaving and coming back", () => {
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener("error", onError);

    let shown: string | null = null;
    let expected: string | undefined;
    try {
      // One copy is translated as it runs; the other is the untranslated reference.
      const translated = render(<Harness Scene={Scene} hidden={false} />);
      const reference = render(<Harness Scene={Scene} hidden={false} />);
      const readShown = () => translated.container.textContent;
      const readExpected = () => reference.container.textContent?.toUpperCase();

      const play = () => {
        for (let t = 0; t < RUN_MS; t += TICK_MS) {
          act(() => {
            vi.advanceTimersByTime(TICK_MS);
          });
          translate(translated.container);
          expect(readShown()).toBe(readExpected());
        }
      };

      play();
      // Leaving the page hides it; coming back shows the kept page and restarts the scene.
      for (const hidden of [true, false]) {
        act(() => {
          translated.rerender(<Harness Scene={Scene} hidden={hidden} />);
          reference.rerender(<Harness Scene={Scene} hidden={hidden} />);
        });
      }
      play();
      shown = readShown();
      expected = readExpected();
    } finally {
      window.removeEventListener("error", onError);
    }

    expect(errors).toEqual([]);
    expect(shown).toBe(expected);
  });
});
