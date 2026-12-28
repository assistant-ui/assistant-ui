// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createThreadViewportAutoScroll } from "./thread-viewport-auto-scroll";
import type { ThreadViewportAutoScrollOptions } from "./thread-viewport-auto-scroll";

const NativeMutationObserver = globalThis.MutationObserver;

const options = (): ThreadViewportAutoScrollOptions => ({
  autoScroll: true,
  scrollToBottomOnInitialize: true,
  scrollToBottomOnRunStart: true,
  scrollToBottomOnThreadSwitch: true,
});

const geometry = (scrollHeight = 500, clientHeight = 500) => {
  const element = document.createElement("div");
  let top = 0;
  let height = scrollHeight;
  let viewportHeight = clientHeight;
  Object.defineProperties(element, {
    scrollTop: {
      get: () => top,
      set: (value: number) => {
        top = value;
      },
      configurable: true,
    },
    scrollHeight: { get: () => height, configurable: true },
    clientHeight: { get: () => viewportHeight, configurable: true },
  });
  const scrollTo = vi.fn(({ top: target }: ScrollToOptions) => {
    top = Math.max(0, Math.min(target ?? 0, height - viewportHeight));
    element.dispatchEvent(new Event("scroll"));
  });
  Object.defineProperty(element, "scrollTo", { value: scrollTo });
  return {
    element,
    scrollTo,
    setTop: (value: number) => {
      top = value;
      element.dispatchEvent(new Event("scroll"));
    },
    grow: (value: number) => {
      height = value;
    },
    resize: (value: number) => {
      viewportHeight = value;
      top = Math.max(0, Math.min(top, height - viewportHeight));
    },
  };
};

const dispatchTouch = (
  target: HTMLElement,
  type: "touchstart" | "touchmove",
  clientY: number,
) => {
  const event = new Event(type);
  Object.defineProperty(event, "touches", { value: [{ clientY }] });
  target.dispatchEvent(event);
};

let observers: TestResizeObserver[];
let frames: Map<number, FrameRequestCallback>;
let nextFrame: number;

class TestResizeObserver {
  private readonly callback: ResizeObserverCallback;
  readonly observe = vi.fn();
  readonly disconnect = vi.fn();

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    observers.push(this);
  }

  trigger() {
    this.callback([], this as unknown as ResizeObserver);
  }
}

const flushFrames = () => {
  const scheduled = [...frames.values()];
  frames.clear();
  for (const callback of scheduled) callback(0);
};

beforeEach(() => {
  observers = [];
  frames = new Map();
  nextFrame = 0;
  vi.stubGlobal("ResizeObserver", TestResizeObserver);
  vi.stubGlobal("MutationObserver", undefined);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = ++nextFrame;
    frames.set(id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
});

afterEach(() => vi.unstubAllGlobals());

describe("createThreadViewportAutoScroll", () => {
  it("follows the first content resize after attaching over overflowing history", () => {
    const view = geometry(500, 100);
    const onAtBottomChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange,
    });
    controller.attach(view.element);
    expect(controller.isAtBottom).toBe(true);
    expect(onAtBottomChange).not.toHaveBeenCalled();

    observers[0]!.trigger();
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 500,
      behavior: "instant",
    });
    expect(view.element.scrollTop).toBe(400);
    controller.dispose();
  });

  it("follows an inset reported before attachment", () => {
    const view = geometry(500, 100);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.setContentInset(50);
    controller.attach(view.element);
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 500,
      behavior: "instant",
    });
    expect(view.element.scrollTop).toBe(400);
    controller.dispose();
  });

  it("follows content growth while pinned and unpins on user scroll up", () => {
    const view = geometry();
    const onAtBottomChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange,
    });
    controller.attach(view.element);
    view.grow(1000);
    observers[0]!.trigger();
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 1000,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);

    view.setTop(100);
    expect(controller.isAtBottom).toBe(false);
    expect(onAtBottomChange).toHaveBeenCalledExactlyOnceWith(false);
    view.scrollTo.mockClear();
    view.grow(1500);
    observers[0]!.trigger();
    expect(view.scrollTo).not.toHaveBeenCalled();

    view.setTop(1000);
    expect(controller.isAtBottom).toBe(true);
    expect(onAtBottomChange).toHaveBeenLastCalledWith(true);
    controller.dispose();
  });

  it.each(["instant", "smooth", "auto"] as const)(
    "consumes a completed %s bottom scroll without a scroll event",
    (behavior) => {
      const view = geometry(500, 100);
      view.setTop(400);
      view.scrollTo.mockImplementation(() => {});
      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({ ...options(), autoScroll: false }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      controller.scrollToBottom(behavior);
      view.grow(600);
      observers[0]!.trigger();

      expect(view.scrollTo).toHaveBeenCalledOnce();
      expect(view.element.scrollTop).toBe(400);
      expect(controller.isAtBottom).toBe(false);
      controller.dispose();
    },
  );

  it("consumes initialization intent when its frame finds an already pinned viewport", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    view.scrollTo.mockImplementation(() => {});
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.setHasMessages(true);
    flushFrames();
    view.grow(600);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledOnce();
    expect(view.element.scrollTop).toBe(400);
    controller.dispose();
  });

  describe("with rows skipped by content-visibility", () => {
    const REAL_HEIGHT = 300;
    const skippedRows = (count: number, autoScroll = false) => {
      vi.stubGlobal("getComputedStyle", () => ({ contentVisibility: "auto" }));
      const element = document.createElement("div");
      const shown = new Set<Element>();
      const rows: HTMLElement[] = Array.from({ length: count }, (_, index) => {
        const row = document.createElement("div");
        row.dataset["messageId"] = `m${index}`;
        element.append(row);
        return row;
      });
      const isReal = (row: HTMLElement) =>
        shown.has(row) || row.style.contentVisibility === "visible";
      const heightOf = (row: HTMLElement) => (isReal(row) ? REAL_HEIGHT : 200);
      const contentHeight = () =>
        rows.reduce((sum, row) => sum + heightOf(row), 0);
      let top = 0;
      Object.defineProperties(element, {
        clientHeight: { get: () => 500 },
        scrollHeight: { get: contentHeight },
        scrollTop: {
          get: () => top,
          set: (value: number) => {
            top = Math.max(0, Math.min(value, contentHeight() - 500));
          },
        },
      });
      element.scrollTo = ((options: ScrollToOptions) => {
        element.scrollTop = options.top!;
      }) as typeof element.scrollTo;
      const topOf = (row: HTMLElement) =>
        rows
          .slice(0, rows.indexOf(row))
          .reduce((sum, previous) => sum + heightOf(previous), -top);
      for (const row of rows) {
        row.getBoundingClientRect = () =>
          new DOMRect(0, topOf(row), 100, heightOf(row));
        Object.defineProperty(row, "offsetHeight", {
          get: () => heightOf(row),
        });
      }
      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({ ...options(), autoScroll }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(element);
      return {
        controller,
        element,
        rows,
        isReal,
        // The browser renders the rows on screen and remembers their height.
        paint: () => {
          for (const row of rows) {
            if (topOf(row) < 500 && topOf(row) + heightOf(row) > 0)
              shown.add(row);
            if (row.style.contentVisibility === "visible") shown.add(row);
          }
        },
        gap: () => contentHeight() - top - 500,
      };
    };
    type View = ReturnType<typeof skippedRows>;

    it.each<[string, (view: View) => void]>([
      ["initialization", ({ controller }) => controller.setHasMessages(true)],
      ["a thread switch", ({ controller }) => controller.threadSwitched()],
      ["a requested scroll", ({ controller }) => controller.scrollToBottom()],
    ])("%s stays at the bottom once the rows are painted", (_, land) => {
      const view = skippedRows(40);
      land(view);
      flushFrames();
      view.paint();
      expect(view.gap()).toBe(0);

      while (frames.size > 0) flushFrames();
      expect(view.gap()).toBe(0);
      expect(view.rows.some((row) => row.style.contentVisibility)).toBe(false);
      view.controller.dispose();
    });

    it("gives the rows their own inline styles back when it is disposed mid-scroll", () => {
      const view = skippedRows(4);
      const [plain, rewritten, , important] = view.rows.map((row) => row.style);
      important!.setProperty("content-visibility", "auto", "important");
      important!.setProperty("contain", "style");
      view.controller.scrollToBottom("instant");
      expect(important!.cssText).toBe(
        "content-visibility: visible; contain: content;",
      );
      rewritten!.setProperty("content-visibility", "hidden");
      rewritten!.setProperty("contain", "content", "important");

      view.controller.dispose();
      expect(important!.getPropertyPriority("content-visibility")).toBe(
        "important",
      );
      expect(important!.getPropertyValue("content-visibility")).toBe("auto");
      expect(important!.getPropertyValue("contain")).toBe("style");
      expect(rewritten!.cssText).toBe(
        "content-visibility: hidden; contain: content !important;",
      );
      expect(plain!.cssText).toBe("");
      expect(frames.size).toBe(0);
    });

    it("leaves the rows alone when the last screen is already rendered", () => {
      const view = skippedRows(40);
      for (const row of view.rows) {
        const child = row.appendChild(document.createElement("div"));
        child.checkVisibility = () => view.isReal(row);
      }
      view.controller.scrollToBottom("instant");
      view.paint();
      while (frames.size > 0) flushFrames();

      view.controller.scrollToBottom("instant");
      expect(view.rows.every((row) => row.style.cssText === "")).toBe(true);
      expect(view.gap()).toBe(0);
      view.controller.dispose();
    });

    it("renders only the rows near the bottom, with the messages nested in them", () => {
      const view = skippedRows(200);
      const nested = Array.from({ length: 30 }, () => {
        const row = document.createElement("div");
        row.dataset["messageId"] = "nested";
        view.rows.at(-1)!.append(row);
        return row;
      });
      view.controller.scrollToBottom("instant");
      for (const row of nested)
        expect(row.style.contentVisibility).toBe("visible");
      const rendered = view.rows.filter(
        (row) => row.style.contentVisibility === "visible",
      );
      expect(rendered.length).toBeGreaterThan(1);
      expect(rendered.length).toBeLessThan(20);
      expect(rendered.at(-1)).toBe(view.rows.at(-1));
      view.controller.dispose();
    });
  });

  it.each([
    ["scrolls down although the switch moved the viewport up", 0, 0, 800],
    [
      "leaves the viewport where a script jumped after the switch",
      300,
      100,
      100,
    ],
  ])("%s", (_, afterSwitch, atScroll, expected) => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    view.grow(900);
    view.element.scrollTop = afterSwitch;
    controller.threadSwitched();
    view.setTop(atScroll);
    flushFrames();
    expect(view.element.scrollTop).toBe(expected);
    controller.dispose();
  });

  it("retains bottom intent until content overflows the footer inset", () => {
    const view = geometry(150, 100);
    view.scrollTo.mockImplementation(({ top }) => {
      view.element.scrollTop = Math.min(
        top ?? 0,
        view.element.scrollHeight - 100,
      );
    });
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.setContentInset(50);
    controller.attach(view.element);
    controller.scrollToBottom("instant");
    view.grow(200);
    observers[0]!.trigger();
    expect(view.element.scrollTop).toBe(100);
    view.grow(250);
    observers[0]!.trigger();
    expect(view.element.scrollTop).toBe(100);
    controller.dispose();
  });

  it("retains smooth bottom intent while the requested scroll is in flight", () => {
    const view = geometry(500, 100);
    view.scrollTo.mockImplementation(() => {});
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.scrollToBottom("smooth");
    view.setTop(200);
    view.grow(600);
    observers[0]!.trigger();
    expect(view.scrollTo).toHaveBeenLastCalledWith({
      top: 600,
      behavior: "smooth",
    });
    view.setTop(500);
    view.scrollTo.mockClear();
    view.grow(700);
    observers[0]!.trigger();
    expect(view.scrollTo).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("keeps the reader in place when autoScroll is enabled after unfollowed growth", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    let autoScroll = false;
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({
        ...options(),
        autoScroll,
        scrollToBottomOnInitialize: false,
      }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.grow(1500);
    observers[0]!.trigger();
    expect(controller.isAtBottom).toBe(false);

    autoScroll = true;
    view.grow(1600);
    observers[0]!.trigger();
    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(400);

    view.setTop(1500);
    view.grow(1700);
    observers[0]!.trigger();
    expect(view.element.scrollTop).toBe(1600);
    controller.dispose();
  });

  it("stays unpinned when the reader scrolls upward during content growth", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    view.grow(600);
    view.setTop(300);
    expect(controller.isAtBottom).toBe(false);
    observers[0]!.trigger();
    view.grow(700);
    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(300);
    controller.dispose();
  });

  it("keeps following after a content-growth burst undershoots the bottom", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    view.grow(664);
    view.setTop(506);
    view.element.dispatchEvent(new Event("scroll"));
    expect(view.element.scrollTop).toBeLessThan(564);

    view.grow(864);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 864,
      behavior: "instant",
    });
    expect(view.element.scrollTop).toBe(764);
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it.each([undefined, "false"])(
    "pauses bottom follow after opening a collapsed disclosure with aria-haspopup=%s",
    (popup) => {
      const view = geometry(500, 100);
      view.setTop(400);
      const message = document.createElement("div");
      message.setAttribute("data-message-id", "m1");
      const disclosure = document.createElement("button");
      disclosure.setAttribute("aria-expanded", "false");
      if (popup !== undefined) disclosure.setAttribute("aria-haspopup", popup);
      message.append(disclosure);
      view.element.append(message);

      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      observers[0]!.trigger();
      view.scrollTo.mockClear();

      disclosure.click();
      view.grow(600);
      observers[0]!.trigger();

      expect(view.scrollTo).not.toHaveBeenCalled();
      expect(view.element.scrollTop).toBe(400);
      expect(controller.isAtBottom).toBe(false);
      controller.dispose();
    },
  );

  it("pauses when opening a closed details summary", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const message = document.createElement("div");
    message.setAttribute("data-message-id", "m1");
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    details.append(summary);
    message.append(details);
    view.element.append(message);

    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    summary.click();
    view.grow(600);
    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("keeps following when closing an open details summary", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const message = document.createElement("div");
    message.setAttribute("data-message-id", "m1");
    const details = document.createElement("details");
    details.setAttribute("open", "");
    const summary = document.createElement("summary");
    details.append(summary);
    message.append(details);
    view.element.append(message);

    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    summary.click();
    view.grow(600);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    controller.dispose();
  });

  it.each([
    { label: "an expanded control", attrs: { "aria-expanded": "true" } },
    {
      label: "a dialog trigger",
      attrs: { "aria-expanded": "false", "aria-haspopup": "dialog" },
    },
    {
      label: "a menu trigger",
      attrs: { "aria-expanded": "false", "aria-haspopup": "menu" },
    },
    {
      label: "a combobox",
      attrs: { "aria-expanded": "false", role: "combobox" },
    },
    { label: "a plain control", attrs: {} },
  ])("keeps following after clicking $label", ({ attrs }) => {
    const view = geometry(500, 100);
    view.setTop(400);
    const message = document.createElement("div");
    message.setAttribute("data-message-id", "m1");
    const control = document.createElement("button");
    for (const [name, value] of Object.entries(attrs))
      control.setAttribute(name, value);
    message.append(control);
    view.element.append(message);

    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    control.click();
    view.grow(600);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    controller.dispose();
  });

  it("keeps following after clicking a collapsed disclosure outside a message", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const disclosure = document.createElement("button");
    disclosure.setAttribute("aria-expanded", "false");
    view.element.append(disclosure);

    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    disclosure.click();
    view.grow(600);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    controller.dispose();
  });

  it("keeps a disclosure pause through a fitting resize and later growth", () => {
    const view = geometry(100, 100);
    const message = document.createElement("div");
    message.setAttribute("data-message-id", "m1");
    const disclosure = document.createElement("button");
    disclosure.setAttribute("aria-expanded", "false");
    message.append(disclosure);
    view.element.append(message);

    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    disclosure.click();
    view.resize(110);
    observers[0]!.trigger();
    view.grow(200);
    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    controller.dispose();
  });

  it.each(["wheel", " ", "End"])(
    "resumes after %s reaches the overflowing bottom",
    (gesture) => {
      const view = geometry(500, 100);
      view.setTop(400);
      const message = document.createElement("div");
      message.setAttribute("data-message-id", "m1");
      const disclosure = document.createElement("button");
      disclosure.setAttribute("aria-expanded", "false");
      message.append(disclosure);
      view.element.append(message);

      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      observers[0]!.trigger();
      view.scrollTo.mockClear();

      disclosure.click();
      view.grow(600);
      observers[0]!.trigger();
      expect(view.scrollTo).not.toHaveBeenCalled();

      view.element.dispatchEvent(
        gesture === "wheel"
          ? new WheelEvent("wheel")
          : new KeyboardEvent("keydown", { key: gesture }),
      );
      view.setTop(500);
      view.grow(700);
      observers[0]!.trigger();

      expect(view.scrollTo).toHaveBeenCalledWith({
        top: 700,
        behavior: "instant",
      });
      controller.dispose();
    },
  );

  it("resumes when the reader explicitly scrolls to the bottom", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const message = document.createElement("div");
    message.setAttribute("data-message-id", "m1");
    const disclosure = document.createElement("button");
    disclosure.setAttribute("aria-expanded", "false");
    message.append(disclosure);
    view.element.append(message);

    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    disclosure.click();
    view.grow(600);
    observers[0]!.trigger();
    expect(view.scrollTo).not.toHaveBeenCalled();

    controller.scrollToBottom("instant");
    view.scrollTo.mockClear();
    view.grow(700);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 700,
      behavior: "instant",
    });
    controller.dispose();
  });

  it.each([
    ["a run start", "runStarted"],
    ["a thread switch", "threadSwitched"],
  ] as const)(
    "clears the pause on %s when its scroll is disabled",
    (_, reset) => {
      const view = geometry(500, 100);
      view.setTop(400);
      const message = document.createElement("div");
      message.setAttribute("data-message-id", "m1");
      const disclosure = document.createElement("button");
      disclosure.setAttribute("aria-expanded", "false");
      message.append(disclosure);
      view.element.append(message);

      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({
          ...options(),
          scrollToBottomOnInitialize: false,
          scrollToBottomOnRunStart: false,
          scrollToBottomOnThreadSwitch: false,
        }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      observers[0]!.trigger();
      view.scrollTo.mockClear();

      disclosure.click();
      view.grow(600);
      observers[0]!.trigger();
      expect(view.scrollTo).not.toHaveBeenCalled();

      controller[reset]();
      view.grow(700);
      observers[0]!.trigger();

      expect(view.scrollTo).toHaveBeenCalledWith({
        top: 700,
        behavior: "instant",
      });
      controller.dispose();
    },
  );

  it("restarts element bookkeeping and initialization on each attachment", () => {
    const first = geometry();
    const second = geometry();
    const onAtBottomChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange,
    });
    controller.setHasMessages(true);
    const detach = controller.attach(first.element);
    flushFrames();
    first.grow(1000);
    observers[0]!.trigger();
    first.setTop(100);
    expect(controller.isAtBottom).toBe(false);
    detach();

    const detachNext = controller.attach(second.element);
    expect(controller.isAtBottom).toBe(true);
    detach();
    expect(frames.size).toBe(1);
    flushFrames();
    expect(second.scrollTo).toHaveBeenCalledWith({
      top: 500,
      behavior: "instant",
    });
    expect(onAtBottomChange.mock.calls.map(([value]) => value)).toEqual([
      false,
      true,
    ]);
    detachNext();
  });

  it.each(["pointerdown", "wheel", "touchstart"])(
    "cancels scheduled intent on %s",
    (gesture) => {
      const view = geometry();
      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({ ...options(), autoScroll: false }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      controller.runStarted();
      expect(frames.size).toBe(1);
      view.element.dispatchEvent(new Event(gesture));
      expect(frames.size).toBe(0);
      view.grow(1000);
      observers[0]!.trigger();
      flushFrames();
      expect(view.scrollTo).not.toHaveBeenCalled();
      controller.dispose();
    },
  );

  it.each(["wheel", "touchstart"])(
    "cancels retained intent on %s",
    (gesture) => {
      const view = geometry(100, 100);
      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({
          ...options(),
          autoScroll: false,
          scrollToBottomOnInitialize: false,
        }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      controller.runStarted();
      flushFrames();
      view.scrollTo.mockClear();

      view.element.dispatchEvent(new Event(gesture));
      view.grow(200);
      observers[0]!.trigger();

      expect(view.scrollTo).not.toHaveBeenCalled();
      controller.dispose();
    },
  );

  it("keeps following after cancelling intent during a stationary undershoot gesture", () => {
    const view = geometry(500, 100);
    view.setTop(300);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.runStarted();

    view.element.dispatchEvent(new Event("pointerdown"));
    view.grow(600);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    controller.dispose();
  });

  it("does not read viewport geometry on a wheel without pending intent", () => {
    const view = geometry();
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({
        ...options(),
        scrollToBottomOnInitialize: false,
      }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    const scrollTop = vi.spyOn(view.element, "scrollTop", "get");
    const scrollHeight = vi.spyOn(view.element, "scrollHeight", "get");
    const clientHeight = vi.spyOn(view.element, "clientHeight", "get");

    view.element.dispatchEvent(new WheelEvent("wheel"));

    expect(scrollTop).not.toHaveBeenCalled();
    expect(scrollHeight).not.toHaveBeenCalled();
    expect(clientHeight).not.toHaveBeenCalled();
    controller.dispose();
  });

  it.each([
    "Enter",
    " ",
    "ArrowUp",
    "ArrowDown",
    "PageUp",
    "PageDown",
    "Home",
    "End",
  ])("cancels a queued bottom scroll on %s outside text entry", (key) => {
    const view = geometry();
    const button = document.createElement("button");
    view.element.append(button);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.runStarted();
    expect(frames.size).toBe(1);
    const [queued] = frames.keys();

    button.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    expect(frames.has(queued!)).toBe(false);
    view.grow(1000);
    observers[0]!.trigger();
    flushFrames();
    expect(view.scrollTo).not.toHaveBeenCalled();
    controller.dispose();
  });

  it.each([
    ["input", "Enter"],
    ["contenteditable", "Enter"],
    ["input", " "],
    ["contenteditable", "ArrowDown"],
  ] as const)("keeps a queued bottom scroll inside %s on %s", (entry, key) => {
    const view = geometry();
    const editable = document.createElement(
      entry === "input" ? "input" : "div",
    );
    if (entry === "contenteditable")
      editable.setAttribute("contenteditable", "true");
    const target =
      entry === "input"
        ? editable
        : editable.appendChild(document.createElement("span"));
    view.element.append(editable);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.runStarted();
    expect(frames.size).toBe(1);

    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    expect(frames.size).toBe(1);
    view.grow(1000);
    observers[0]!.trigger();
    flushFrames();
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 1000,
      behavior: "auto",
    });
    controller.dispose();
  });

  it("keeps a scheduled run-start behavior pending through content resize", () => {
    const view = geometry(500, 100);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.runStarted();
    view.grow(900);

    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    flushFrames();
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 900,
      behavior: "auto",
    });
    controller.dispose();
  });

  it("keeps following after a browser-clamped resize during a run", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.runStarted();

    view.resize(200);
    view.grow(600);
    observers[0]!.trigger();
    view.grow(700);
    observers[0]!.trigger();
    flushFrames();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 700,
      behavior: "auto",
    });
    expect(view.element.scrollTop).toBe(500);
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it.each([80, 200])(
    "keeps upward reader movement through a resize to %i pixels",
    (height) => {
      const view = geometry(500, 100);
      view.setTop(400);
      const controller = createThreadViewportAutoScroll({
        getOptions: options,
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      observers[0]!.trigger();
      view.scrollTo.mockClear();

      view.resize(height);
      view.grow(600);
      view.setTop(250);
      observers[0]!.trigger();
      view.grow(700);
      observers[0]!.trigger();

      expect(view.scrollTo).not.toHaveBeenCalled();
      expect(view.element.scrollTop).toBe(250);
      expect(controller.isAtBottom).toBe(false);
      controller.dispose();
    },
  );

  it("keeps a user scroll-up made in the frame the viewport grows", () => {
    const view = geometry(6, 3);
    view.setTop(3);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -2 }));
    view.resize(4);
    view.setTop(0);
    observers[0]!.trigger();

    expect(view.element.scrollTop).toBe(0);
    expect(controller.isAtBottom).toBe(false);
    expect(view.scrollTo).not.toHaveBeenCalled();
    controller.dispose();
  });

  const setupClampBand = () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    view.grow(600);
    view.resize(200);
    return { view, controller };
  };

  it("keeps a reader scroll-up inside the clamp band once input preceded it", () => {
    const { view, controller } = setupClampBand();
    view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -2 }));
    view.setTop(350);
    observers[0]!.trigger();
    view.grow(700);
    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(350);
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("keeps following through the same geometry without reader input", () => {
    const { view, controller } = setupClampBand();
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(view.element.scrollTop).toBe(400);
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it("keeps following when the wheel points down", () => {
    const { view, controller } = setupClampBand();
    view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: 2 }));
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it.each(["ArrowDown", "PageDown", "End"])(
    "keeps following when %s points down",
    (key) => {
      const view = geometry(500, 100);
      view.setTop(400);
      const controller = createThreadViewportAutoScroll({
        getOptions: options,
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      observers[0]!.trigger();
      view.scrollTo.mockClear();

      view.grow(600);
      view.resize(200);
      view.element.dispatchEvent(new KeyboardEvent("keydown", { key }));
      view.setTop(350);
      observers[0]!.trigger();

      expect(view.scrollTo).toHaveBeenCalledWith({
        top: 600,
        behavior: "instant",
      });
      expect(controller.isAtBottom).toBe(true);
      controller.dispose();
    },
  );

  it("keeps a reader scroll-up that a scroll key preceded", () => {
    const { view, controller } = setupClampBand();
    view.element.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp" }));
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(350);
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("keeps following when an upward key goes to a text field", () => {
    const view = geometry(500, 100);
    const textarea = document.createElement("textarea");
    view.element.append(textarea);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    view.grow(600);
    view.resize(200);
    textarea.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
    );
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it("keeps a reader scroll-up whose first scroll event lands a frame after the input", () => {
    const { view, controller } = setupClampBand();
    view.element.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp" }));
    flushFrames();
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(350);
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("keeps following when upward input from two frames earlier scrolled nothing", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -2 }));
    flushFrames();
    flushFrames();
    view.grow(600);
    view.resize(200);
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it("keeps following when input precedes a scroll onto the clamp point", () => {
    const { view, controller } = setupClampBand();
    view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -2 }));
    view.setTop(300);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it.each([
    [
      "a thread switch",
      (controller: ReturnType<typeof createThreadViewportAutoScroll>) =>
        controller.threadSwitched(),
    ],
    [
      "a reattach",
      (
        controller: ReturnType<typeof createThreadViewportAutoScroll>,
        element: HTMLElement,
      ) => {
        controller.attach(element);
        observers.at(-1)!.trigger();
      },
    ],
  ] as const)("drops pending upward input on %s", (_, reset) => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnThreadSwitch: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();

    view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -2 }));
    reset(controller, view.element);
    view.scrollTo.mockClear();
    view.grow(600);
    view.resize(200);
    view.setTop(350);
    observers.at(-1)!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it.each([
    ["keeps following when a nested scroller takes", 50, true],
    [
      "keeps a reader scroll-up when a nested scroller at its top chains",
      0,
      false,
    ],
  ] as const)(
    "%s upward input beside a resize clamp",
    (_, nestedTop, follows) => {
      const view = geometry(500, 100);
      const nested = document.createElement("pre");
      nested.style.overflowY = "auto";
      Object.defineProperty(nested, "scrollTop", { value: nestedTop });
      view.element.append(nested);
      document.body.append(view.element);
      view.setTop(400);
      const controller = createThreadViewportAutoScroll({
        getOptions: options,
        onAtBottomChange: vi.fn(),
      });
      try {
        controller.attach(view.element);
        observers[0]!.trigger();
        view.scrollTo.mockClear();

        nested.dispatchEvent(
          new WheelEvent("wheel", { deltaY: -2, bubbles: true }),
        );
        view.grow(550);
        view.resize(200);
        view.grow(600);
        view.setTop(view.element.scrollTop);
        observers[0]!.trigger();

        expect(view.scrollTo).toHaveBeenCalledTimes(follows ? 1 : 0);
        expect(controller.isAtBottom).toBe(follows);
      } finally {
        controller.dispose();
        view.element.remove();
      }
    },
  );

  it("keeps following when a drag scrolls down", () => {
    const { view, controller } = setupClampBand();
    dispatchTouch(view.element, "touchstart", 200);
    dispatchTouch(view.element, "touchmove", 180);
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it("keeps a reader scroll-up that a drag preceded", () => {
    const { view, controller } = setupClampBand();
    dispatchTouch(view.element, "touchstart", 200);
    dispatchTouch(view.element, "touchmove", 220);
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(350);
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("keeps following when a pointer press preceded the clamp", () => {
    const { view, controller } = setupClampBand();
    view.element.dispatchEvent(new Event("pointerdown"));
    view.setTop(350);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it("leaves a reader inside the footer inset in place on a subtree mutation", async () => {
    const mutationCallback = vi.fn();
    vi.stubGlobal(
      "MutationObserver",
      class extends NativeMutationObserver {
        constructor(callback: MutationCallback) {
          super((records, observer) => {
            mutationCallback();
            callback(records, observer);
          });
        }
      },
    );
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    const content = document.createElement("div");
    view.element.append(content);
    controller.attach(view.element);
    observers[0]!.trigger();
    controller.setContentInset(50);
    view.setTop(370);
    expect(controller.isAtBottom).toBe(true);
    view.scrollTo.mockClear();

    content.append(document.createTextNode("updated"));
    await Promise.resolve();
    flushFrames();
    observers[0]!.trigger();

    expect(mutationCallback).toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(370);
    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(controller.isAtBottom).toBe(true);
    controller.dispose();
  });

  it("leaves a focus scroll in place when tooltip state mutates before the scroll event", async () => {
    vi.stubGlobal("MutationObserver", NativeMutationObserver);
    const view = geometry(500, 100);
    view.setTop(400);
    const message = document.createElement("div");
    message.dataset["messageId"] = "earlier";
    const button = document.createElement("button");
    button.dataset["state"] = "closed";
    message.append(button);
    view.element.append(message);
    document.body.append(view.element);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    try {
      button.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey: true,
          bubbles: true,
        }),
      );
      button.focus();
      view.element.scrollTop = 200;
      button.dataset["state"] = "delayed-open";
      await Promise.resolve();
      expect(document.activeElement).toBe(button);
      expect(view.element.scrollTop).toBe(200);

      view.element.dispatchEvent(new Event("scroll"));
      flushFrames();
      observers[0]!.trigger();

      expect(view.element.scrollTop).toBe(200);
      expect(view.scrollTo).not.toHaveBeenCalled();
      expect(controller.isAtBottom).toBe(false);
    } finally {
      controller.dispose();
      view.element.remove();
    }
  });

  it("cancels a queued bottom scroll when the user scrolls up", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.runStarted();
    expect(frames.size).toBe(1);

    view.setTop(200);
    expect(controller.isAtBottom).toBe(false);
    flushFrames();
    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("follows inset growth and leaves scroll position alone on shrink", () => {
    const view = geometry(600, 100);
    view.setTop(500);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.setContentInset(30);
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });
    view.scrollTo.mockClear();
    controller.setContentInset(10);
    expect(view.scrollTo).not.toHaveBeenCalled();
    controller.dispose();
  });

  it.each(["inset update", "resize observer remeasurement"] as const)(
    "keeps a reader's scroll-up when the footer shrinks through %s",
    (path) => {
      const view = geometry(7, 3);
      let footerHeight = 2;
      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({
          ...options(),
          scrollToBottomOnInitialize: false,
        }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      const footer = controller.registerContentInset(
        path === "resize observer remeasurement"
          ? () => footerHeight
          : undefined,
      );
      footer.setHeight(2);
      observers[0]!.trigger();
      expect(view.element.scrollTop).toBe(4);

      view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -2 }));
      view.grow(5);
      view.setTop(0);
      if (path === "inset update") {
        footer.setHeight(0);
        observers[0]!.trigger();
      } else {
        footerHeight = 0;
        observers[0]!.trigger();
      }

      expect(view.element.scrollTop).toBe(0);
      expect(controller.isAtBottom).toBe(false);
      controller.dispose();
    },
  );

  it("rechecks at-bottom after footer growth and a compensating content shrink", () => {
    const view = geometry(5, 3);
    view.setTop(2);
    const onAtBottomChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange,
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.setTop(0);
    expect(controller.isAtBottom).toBe(false);

    const footer = controller.registerContentInset();
    view.grow(6);
    footer.setHeight(1);
    expect(controller.isAtBottom).toBe(false);

    view.grow(5);
    observers[0]!.trigger();

    expect(controller.isAtBottom).toBe(true);
    expect(onAtBottomChange).toHaveBeenLastCalledWith(true);
    controller.dispose();
  });

  it("rechecks at-bottom when the footer and content both return to their observed sizes", () => {
    const view = geometry(5, 3);
    const onAtBottomChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange,
    });
    controller.attach(view.element);
    const footer = controller.registerContentInset();
    footer.setHeight(1);
    observers[0]!.trigger();
    expect(controller.isAtBottom).toBe(true);

    view.grow(7);
    footer.setHeight(2);
    footer.setHeight(1);
    expect(controller.isAtBottom).toBe(false);

    view.grow(5);
    observers[0]!.trigger();

    expect(controller.isAtBottom).toBe(true);
    expect(onAtBottomChange).toHaveBeenLastCalledWith(true);
    controller.dispose();
  });

  it("holds a prepended row when content above it settles as the footer shrinks", () => {
    const view = geometry(320, 100);
    const heights = Array<number>(8).fill(80);
    const messages = heights.map((_, index) => {
      const message = document.createElement("div");
      message.dataset["messageId"] = `message-${index}`;
      message.getBoundingClientRect = () => {
        let top = 40 - view.element.scrollTop;
        for (const sibling of view.element.children) {
          if (sibling === message) break;
          top += heights[messages.indexOf(sibling as HTMLDivElement)]!;
        }
        return new DOMRect(0, top, 100, heights[index]!);
      };
      return message;
    });
    view.element.getBoundingClientRect = () => new DOMRect(0, 40, 100, 100);
    view.element.append(...messages.slice(4));
    const updateHeight = () =>
      view.grow(
        [...view.element.children].reduce(
          (total, message) =>
            total + heights[messages.indexOf(message as HTMLDivElement)]!,
          0,
        ),
      );
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({
        ...options(),
        autoScroll: false,
        scrollToBottomOnInitialize: false,
      }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    const footer = controller.registerContentInset();
    footer.setHeight(20);
    view.setTop(0);
    const observer = observers[0]!;
    view.element.prepend(...messages.slice(0, 4));
    updateHeight();
    controller.messagesPrepended("message-4");
    observer.trigger();
    expect(view.element.scrollTop).toBe(320);

    heights[3] = 120;
    updateHeight();
    footer.setHeight(10);
    observer.trigger();

    expect(view.element.scrollTop).toBe(360);
    controller.dispose();
  });

  it("retargets an in-flight smooth scroll when content grows as the footer shrinks", () => {
    const view = geometry(500, 100);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), scrollToBottomOnInitialize: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    const footer = controller.registerContentInset();
    footer.setHeight(50);
    view.setTop(200);
    view.scrollTo.mockImplementation(() => {});
    controller.scrollToBottom("smooth");
    view.scrollTo.mockClear();

    view.grow(600);
    footer.setHeight(30);
    observers[0]!.trigger();

    expect(view.scrollTo).toHaveBeenCalledExactlyOnceWith({
      top: 600,
      behavior: "smooth",
    });
    controller.dispose();
  });

  it("remeasures registered insets even when viewport metrics are unchanged", () => {
    const view = geometry(100, 100);
    const onContentInsetChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
      onContentInsetChange,
    });
    controller.attach(view.element);
    let height = 80;
    const measure = vi.fn(() => height);
    const inset = controller.registerContentInset(measure);
    inset.setHeight(80);
    observers[0]!.trigger();
    onContentInsetChange.mockClear();
    height = 40;
    observers[0]!.trigger();
    expect(measure).toHaveBeenCalledTimes(2);
    expect(onContentInsetChange).toHaveBeenCalledExactlyOnceWith(40);
    controller.dispose();
  });

  it("does not notify for an unchanged inset measurement", () => {
    const view = geometry();
    const onContentInsetChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
      onContentInsetChange,
    });
    controller.attach(view.element);
    const measure = vi.fn(() => 40);
    controller.registerContentInset(measure).setHeight(40);
    onContentInsetChange.mockClear();
    observers[0]!.trigger();
    expect(measure).toHaveBeenCalledOnce();
    expect(onContentInsetChange).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("does not measure an unregistered inset", () => {
    const view = geometry();
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    const measure = vi.fn(() => 40);
    controller.registerContentInset(measure).unregister();
    observers[0]!.trigger();
    expect(measure).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("sums registered insets and removes them on unregister", () => {
    const view = geometry(600, 100);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    const first = controller.registerContentInset();
    const second = controller.registerContentInset();
    first.setHeight(20);
    second.setHeight(30);

    view.setTop(455);
    expect(controller.isAtBottom).toBe(true);

    second.unregister();
    expect(controller.isAtBottom).toBe(false);
    first.setHeight(45);
    expect(controller.isAtBottom).toBe(true);

    first.unregister();
    expect(controller.isAtBottom).toBe(false);
    second.setHeight(100);
    second.unregister();
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("re-follows a pinned viewport when a registered inset grows", () => {
    const view = geometry(600, 100);
    view.setTop(500);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    const inset = controller.registerContentInset();
    inset.setHeight(20);
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });

    view.scrollTo.mockClear();
    inset.setHeight(20);
    expect(view.scrollTo).not.toHaveBeenCalled();
    inset.setHeight(40);
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 600,
      behavior: "instant",
    });

    view.setTop(300);
    view.scrollTo.mockClear();
    inset.setHeight(50);
    expect(view.scrollTo).not.toHaveBeenCalled();
    controller.dispose();
  });

  it("adds registered insets to the direct content inset", () => {
    const view = geometry(600, 100);
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.setContentInset(15);
    const inset = controller.registerContentInset();
    inset.setHeight(20);

    view.setTop(470);
    expect(controller.isAtBottom).toBe(true);
    controller.setContentInset(5);
    expect(controller.isAtBottom).toBe(false);

    view.setTop(480);
    expect(controller.isAtBottom).toBe(true);
    inset.unregister();
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("reads the initialize, run start, and thread switch gates live", () => {
    const view = geometry();
    let current = { ...options(), scrollToBottomOnInitialize: false };
    const controller = createThreadViewportAutoScroll({
      getOptions: () => current,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.setHasMessages(true);
    expect(frames.size).toBe(0);
    current = { ...current, scrollToBottomOnInitialize: true };
    controller.setHasMessages(true);
    flushFrames();
    expect(view.scrollTo).toHaveBeenCalledWith({
      top: 500,
      behavior: "instant",
    });
    view.scrollTo.mockClear();
    controller.setHasMessages(true);
    expect(frames.size).toBe(0);
    controller.setHasMessages(false);
    view.element.dispatchEvent(new Event("pointerdown"));
    controller.setHasMessages(true);
    expect(frames.size).toBe(1);
    flushFrames();

    current = { ...current, scrollToBottomOnRunStart: false };
    controller.runStarted();
    expect(frames.size).toBe(0);
    current = { ...current, scrollToBottomOnRunStart: true };
    controller.runStarted();
    flushFrames();
    expect(view.scrollTo).toHaveBeenLastCalledWith({
      top: 500,
      behavior: "auto",
    });

    current = { ...current, scrollToBottomOnThreadSwitch: false };
    controller.threadSwitched();
    expect(frames.size).toBe(0);
    current = { ...current, scrollToBottomOnThreadSwitch: true };
    controller.threadSwitched();
    flushFrames();
    expect(view.scrollTo).toHaveBeenLastCalledWith({
      top: 500,
      behavior: "instant",
    });
    controller.scrollToBottom();
    expect(view.scrollTo).toHaveBeenLastCalledWith({
      top: 500,
      behavior: "auto",
    });
    controller.dispose();
  });

  it("detaches listeners and observer, and cancels a pending frame", () => {
    const view = geometry(1000, 500);
    const onAtBottomChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange,
    });
    const removeListener = vi.spyOn(view.element, "removeEventListener");
    const detach = controller.attach(view.element);
    onAtBottomChange.mockClear();
    controller.runStarted();
    detach();
    expect(observers[0]!.disconnect).toHaveBeenCalledOnce();
    expect(removeListener).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(removeListener).toHaveBeenCalledWith(
      "pointerdown",
      expect.any(Function),
    );
    expect(removeListener).toHaveBeenCalledWith("wheel", expect.any(Function));
    expect(removeListener).toHaveBeenCalledWith(
      "touchstart",
      expect.any(Function),
    );
    expect(frames.size).toBe(0);
    view.setTop(200);
    observers[0]!.trigger();
    expect(onAtBottomChange).not.toHaveBeenCalled();
    expect(view.scrollTo).not.toHaveBeenCalled();
    const replacement = geometry(1000, 500);
    controller.attach(replacement.element);
    controller.runStarted();
    view.element.dispatchEvent(new Event("wheel"));
    flushFrames();
    expect(replacement.element.scrollTop).toBe(500);
    expect(replacement.scrollTo).toHaveBeenCalledExactlyOnceWith({
      top: 1000,
      behavior: "auto",
    });
    controller.dispose();
  });

  it("keeps a coalesced user scroll-up after a programmatic bottom scroll", () => {
    const view = geometry(500, 100);
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    view.setTop(0);
    view.scrollTo.mockImplementation(({ top }) => {
      view.element.scrollTop = Math.min(top ?? 0, 400);
    });

    controller.scrollToBottom("instant");
    view.setTop(320);
    view.grow(700);
    observers[0]!.trigger();

    expect(view.element.scrollTop).toBe(320);
    expect(view.scrollTo).toHaveBeenCalledOnce();
    expect(controller.isAtBottom).toBe(false);
    controller.dispose();
  });

  it("defers follow while holdFollow is live and resumes after it clears", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    let holdFollow = false;
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), holdFollow }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    observers[0]!.trigger();
    view.scrollTo.mockClear();

    holdFollow = true;
    view.grow(600);
    observers[0]!.trigger();
    controller.setContentInset(20);
    expect(view.element.scrollTop).toBe(400);
    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(controller.isAtBottom).toBe(false);

    holdFollow = false;
    view.grow(700);
    observers[0]!.trigger();
    expect(view.element.scrollTop).toBe(600);
    controller.dispose();
  });

  it("preserves follow while held with autoScroll disabled", () => {
    const view = geometry(500, 100);
    view.setTop(400);
    let current = { ...options(), autoScroll: false, holdFollow: true };
    const controller = createThreadViewportAutoScroll({
      getOptions: () => current,
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    view.grow(600);
    observers[0]!.trigger();
    expect(view.element.scrollTop).toBe(400);

    current = { ...current, autoScroll: true, holdFollow: false };
    view.grow(700);
    observers[0]!.trigger();
    expect(view.element.scrollTop).toBe(600);
    controller.dispose();
  });

  it("drops pending bottom intent on resize while holdFollow is true", () => {
    const view = geometry(100, 100);
    let holdFollow = false;
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false, holdFollow }),
      onAtBottomChange: vi.fn(),
    });
    controller.attach(view.element);
    controller.scrollToBottom("smooth");
    view.scrollTo.mockClear();

    holdFollow = true;
    view.grow(200);
    observers[0]!.trigger();
    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(controller.isAtBottom).toBe(false);

    holdFollow = false;
    view.grow(300);
    observers[0]!.trigger();
    expect(view.scrollTo).not.toHaveBeenCalled();
    expect(view.element.scrollTop).toBe(0);
    controller.dispose();
  });

  it("reports the summed content inset only when it changes", () => {
    const onContentInsetChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: options,
      onAtBottomChange: vi.fn(),
      onContentInsetChange,
    });
    const first = controller.registerContentInset();
    const second = controller.registerContentInset();
    controller.setContentInset(10);
    first.setHeight(20);
    second.setHeight(30);
    controller.attach(geometry().element);
    second.setHeight(30);
    controller.setContentInset(10);
    controller.setContentInset(5);
    first.unregister();
    first.setHeight(100);
    first.unregister();
    second.unregister();
    controller.setContentInset(0);

    expect(onContentInsetChange.mock.calls).toEqual([
      [10],
      [30],
      [60],
      [55],
      [35],
      [5],
      [0],
    ]);
    controller.dispose();
  });

  it("publishes downward scrolling short of the bottom without pending intent", () => {
    const view = geometry(500, 100);
    const onAtBottomChange = vi.fn();
    const controller = createThreadViewportAutoScroll({
      getOptions: () => ({ ...options(), autoScroll: false }),
      onAtBottomChange,
    });
    controller.attach(view.element);
    expect(controller.isAtBottom).toBe(true);

    view.setTop(100);

    expect(controller.isAtBottom).toBe(false);
    expect(onAtBottomChange).toHaveBeenCalledExactlyOnceWith(false);

    view.setTop(400);
    view.grow(600);
    view.scrollTo.mockImplementation(() => {});
    controller.scrollToBottom("smooth");
    onAtBottomChange.mockClear();
    view.setTop(450);
    expect(controller.isAtBottom).toBe(true);
    expect(onAtBottomChange).not.toHaveBeenCalled();
    view.element.dispatchEvent(new WheelEvent("wheel"));
    expect(controller.isAtBottom).toBe(false);
    expect(onAtBottomChange).toHaveBeenCalledExactlyOnceWith(false);
    controller.dispose();
  });

  describe("earlier messages", () => {
    const pagedViewport = (
      scrollTop = 0,
      autoScroll = false,
      clientHeight = 100,
      overrides: () => Partial<ThreadViewportAutoScrollOptions> = () => ({}),
    ) => {
      const view = geometry(320, clientHeight);
      const heights = Array<number>(8).fill(80);
      let growthBelow = 0;
      const messages = heights.map((_, index) => {
        const message = document.createElement("div");
        message.dataset["messageId"] = `message-${index}`;
        message.getBoundingClientRect = () => {
          let top = 40 - view.element.scrollTop;
          for (const sibling of view.element.children) {
            if (sibling === message) break;
            top += heights[messages.indexOf(sibling as HTMLDivElement)]!;
          }
          return new DOMRect(0, top, 100, heights[index]!);
        };
        return message;
      });
      view.element.getBoundingClientRect = () =>
        new DOMRect(0, 40, 100, view.element.clientHeight);
      view.element.append(...messages.slice(4));
      const updateHeight = () => {
        view.grow(
          [...view.element.children].reduce(
            (total, message) =>
              total + heights[messages.indexOf(message as HTMLDivElement)]!,
            growthBelow,
          ),
        );
      };
      const controller = createThreadViewportAutoScroll({
        getOptions: () => ({
          ...options(),
          autoScroll,
          scrollToBottomOnInitialize: false,
          scrollToBottomOnRunStart: false,
          scrollToBottomOnThreadSwitch: false,
          ...overrides(),
        }),
        onAtBottomChange: vi.fn(),
      });
      controller.attach(view.element);
      view.setTop(scrollTop);
      const resizeObserver = observers.at(-1)!;
      return {
        ...view,
        controller,
        messages,
        prepend: (extraGrowth = 0, previousFirstMessageId = "message-4") => {
          growthBelow = extraGrowth;
          view.element.prepend(...messages.slice(0, 4));
          updateHeight();
          controller.messagesPrepended(previousFirstMessageId);
          resizeObserver.trigger();
        },
        settle: (index: number) => {
          heights[index] = 120;
          updateHeight();
          resizeObserver.trigger();
        },
      };
    };

    it("keeps the rows a reader scrolled to in place when an earlier page is prepended", () => {
      const view = pagedViewport();
      view.prepend();
      expect(view.element.scrollTop).toBe(320);
      view.controller.dispose();
    });

    it("keeps a reader at the bottom at the bottom with auto-follow off and on", () => {
      for (const autoScroll of [false, true]) {
        const view = pagedViewport(220, autoScroll);
        view.prepend();
        expect(view.element.scrollTop).toBe(540);
        view.controller.dispose();
      }
    });

    it("keeps the reader in place after scrolling within the footer inset following a prepend", () => {
      const view = pagedViewport(30, true, 290);
      view.controller.registerContentInset().setHeight(40);
      view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -30 }));
      view.setTop(0);
      view.prepend();
      expect(view.element.scrollTop).toBe(320);

      view.setTop(315);
      expect(view.controller.isAtBottom).toBe(true);
      view.grow(680);
      observers.at(-1)!.trigger();

      expect(view.element.scrollTop).toBe(315);
      view.controller.dispose();
    });

    it("keeps follow off after a prepend restored by distance from the bottom", () => {
      const view = pagedViewport(30, true, 290);
      view.controller.registerContentInset().setHeight(40);
      view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -30 }));
      view.setTop(0);
      view.prepend(0, "message-unknown");
      const held = view.element.scrollTop;
      view.element.dispatchEvent(new Event("scroll"));

      view.grow(680);
      observers.at(-1)!.trigger();

      expect(view.element.scrollTop).toBe(held);
      view.controller.dispose();
    });

    it("follows growth below once the held rows reach the bottom", () => {
      const view = pagedViewport(220, true);
      view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -220 }));
      view.setTop(0);
      view.prepend();
      expect(view.element.scrollTop).toBe(320);

      view.resize(320);
      observers.at(-1)!.trigger();
      view.grow(680);
      observers.at(-1)!.trigger();

      expect(view.element.scrollTop).toBe(360);
      view.controller.dispose();
    });

    it("follows growth below in the same frame as rows held at the bottom", () => {
      const view = pagedViewport(220, true);
      view.element.dispatchEvent(new WheelEvent("wheel", { deltaY: -220 }));
      view.setTop(0);
      view.resize(320);
      view.element.prepend(...view.messages.slice(0, 4));
      view.grow(640);
      view.controller.messagesPrepended("message-4");
      expect(view.element.scrollTop).toBe(320);

      view.grow(680);
      observers.at(-1)!.trigger();

      expect(view.element.scrollTop).toBe(360);
      view.controller.dispose();
    });

    it.each([true, false])(
      "resumes a held follow after a page prepends while follow is on hold (autoScroll %s during the hold)",
      (autoScrollDuringHold) => {
        let holdFollow = true;
        let autoScroll = autoScrollDuringHold;
        const view = pagedViewport(220, true, 100, () => ({
          autoScroll,
          holdFollow,
        }));
        view.grow(340);
        observers.at(-1)!.trigger();
        view.prepend(20);

        holdFollow = false;
        autoScroll = true;
        view.grow(680);
        observers.at(-1)!.trigger();

        expect(view.element.scrollTop).toBe(580);
        view.controller.dispose();
      },
    );

    it("holds the rows at the bottom while an opened disclosure pauses follow", () => {
      const view = pagedViewport(220, true);
      const toggle = document.createElement("button");
      toggle.setAttribute("aria-expanded", "false");
      view.messages[7]!.append(toggle);
      toggle.click();
      view.prepend();
      expect(view.element.scrollTop).toBe(540);

      view.settle(3);
      expect(view.element.scrollTop).toBe(580);
      view.controller.dispose();
    });

    it("keeps a following reader at the bottom when the viewport shrinks in the same update", () => {
      const view = pagedViewport(30, true, 290);
      view.resize(270);
      view.prepend();
      expect(view.element.scrollTop).toBe(370);
      view.controller.dispose();
    });

    it("does not count growth below the reader in the same update as part of the page", () => {
      const view = pagedViewport(100);
      view.prepend(40);
      expect(view.element.scrollTop).toBe(420);
      view.controller.dispose();
    });

    it.each(["pointerdown", "wheel", "touchstart", "keydown"])(
      "holds the rows while the page above settles until the reader's next %s",
      (gesture) => {
        const view = pagedViewport();
        view.prepend();
        expect(view.element.scrollTop).toBe(320);

        view.settle(3);
        expect(view.element.scrollTop).toBe(360);
        view.element.dispatchEvent(
          gesture === "keydown"
            ? new KeyboardEvent("keydown", { key: "ArrowDown" })
            : new Event(gesture),
        );
        view.settle(2);
        expect(view.element.scrollTop).toBe(360);
        view.controller.dispose();
      },
    );

    it("lets go of the held rows when a run starts, so the new turn can take the viewport", () => {
      const view = pagedViewport();
      view.prepend();
      expect(view.element.scrollTop).toBe(320);

      view.controller.runStarted();
      view.settle(3);
      expect(view.element.scrollTop).toBe(320);
      view.controller.dispose();
    });

    it("lets go of the held rows once something else scrolls the viewport", () => {
      const view = pagedViewport();
      view.prepend();
      expect(view.element.scrollTop).toBe(320);

      view.setTop(100);
      view.settle(3);
      expect(view.element.scrollTop).toBe(100);
      view.controller.dispose();
    });

    it("holds the row the reader sees while content between it and the old first message settles", () => {
      const view = pagedViewport(100);
      view.prepend();
      expect(view.element.scrollTop).toBe(420);

      view.settle(4);
      expect(view.element.scrollTop).toBe(460);
      view.controller.dispose();
    });

    it("lets go of held rows on a thread switch even when the new thread repeats the messages", () => {
      const view = pagedViewport();
      view.prepend();
      expect(view.element.scrollTop).toBe(320);

      view.controller.threadSwitched();
      view.settle(3);
      expect(view.element.scrollTop).toBe(320);
      view.controller.dispose();
    });

    it("falls back to total growth when message roots have no IDs", () => {
      const view = pagedViewport(100);
      for (const message of view.messages)
        message.removeAttribute("data-message-id");
      view.setTop(100);

      view.prepend(40);

      expect(view.element.scrollTop).toBe(460);
      view.controller.dispose();
    });
  });
});
