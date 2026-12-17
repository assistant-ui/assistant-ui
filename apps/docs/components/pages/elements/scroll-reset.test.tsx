// @vitest-environment jsdom

import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ScrollReset } from "./scroll-reset";

// Farm's hook, with the render a browser runs between two popstate listeners:
// jsdom holds microtasks until every listener has run, so `flushSync` forces it.
vi.mock("@farm.js/core/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@farm.js/core/navigation")>()),
  usePathname: () => {
    const [pathname, setPathname] = useState(window.location.pathname);
    useEffect(() => {
      const onChange = () =>
        flushSync(() => setPathname(window.location.pathname));
      window.addEventListener("popstate", onChange);
      window.addEventListener("pushed", onChange);
      return () => {
        window.removeEventListener("popstate", onChange);
        window.removeEventListener("pushed", onChange);
      };
    }, []);
    return pathname;
  },
}));

const scrollTo = vi.fn();
const top = { top: 0, left: 0, behavior: "instant" };

beforeEach(() => {
  vi.stubGlobal("scrollTo", scrollTo);
  window.history.replaceState(null, "", "/elements/run-activity");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const load = () => {
  render(<ScrollReset />);
  scrollTo.mockClear();
};

const open = (path: string) =>
  act(() => {
    window.history.pushState(null, "", path);
    window.dispatchEvent(new Event("pushed"));
  });

const goBack = () =>
  act(async () => {
    const popped = new Promise((resolve) =>
      window.addEventListener("popstate", resolve, { once: true }),
    );
    window.history.back();
    await popped;
  });

it("keeps the scroll position of the page it loads on", () => {
  render(<ScrollReset />);

  expect(scrollTo).not.toHaveBeenCalled();
});

it("jumps to the top of the next page without gliding", () => {
  load();
  open("/elements/tool-timeline");

  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(top);
});

it("leaves the position to the router on back", async () => {
  load();
  open("/elements/tool-timeline");
  scrollTo.mockClear();
  await goBack();

  expect(scrollTo).not.toHaveBeenCalled();
});

it("jumps to the top of the next page after going back", async () => {
  load();
  open("/elements/tool-timeline");
  await goBack();
  scrollTo.mockClear();
  open("/elements/tool-timeline");

  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(top);
});

it("jumps to the top of the next page after going back over a section link", async () => {
  load();
  window.history.pushState(null, "", "#installation");
  await goBack();
  open("/elements/tool-timeline");

  expect(scrollTo).toHaveBeenCalledExactlyOnceWith(top);
});
