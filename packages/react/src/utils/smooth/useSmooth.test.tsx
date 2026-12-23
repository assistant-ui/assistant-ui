/** @vitest-environment jsdom */
import { act, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  MessagePartState,
  ReasoningMessagePart,
  TextMessagePart,
} from "@assistant-ui/core";

const aui = vi.hoisted(() => ({ part: {} }));
vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => aui,
  useAuiState: (selector: () => unknown) => selector(),
}));
vi.mock("./SmoothContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./SmoothContext")>()),
  useSmoothStatusStore: () => null,
}));

import { useSmooth, type SmoothOptions } from "./useSmooth";

const textState = (text: string) =>
  ({
    type: "text",
    text,
    status: { type: "complete", reason: "stop" },
  }) as MessagePartState & TextMessagePart;

const reasoningState = (text: string) =>
  ({
    type: "reasoning",
    text,
    status: { type: "complete", reason: "stop" },
  }) as MessagePartState & ReasoningMessagePart;

const runningState = (text: string) =>
  ({
    type: "text",
    text,
    status: { type: "running" },
  }) as MessagePartState & TextMessagePart;

const setReducedMotion = (matches: boolean) => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
};

const driveAndCount = (minCommitMs: number) => {
  const raf: FrameRequestCallback[] = [];
  const rafSpy = vi
    .spyOn(globalThis, "requestAnimationFrame")
    .mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
  const cafSpy = vi
    .spyOn(globalThis, "cancelAnimationFrame")
    .mockImplementation(() => {});
  let now = 1000;
  const nowSpy = vi.spyOn(performance, "now").mockImplementation(() => now);

  const state = runningState("0123456789");
  const { result, unmount } = renderHook(() =>
    useSmooth(state, {
      minCommitMs,
      maxCharsPerFrame: 1,
      maxCharIntervalMs: 1,
    }),
  );

  const seen = new Set<string>();
  let guard = 0;
  while (raf.length > 0 && guard < 100) {
    guard++;
    const cb = raf.shift()!;
    now += 16;
    act(() => {
      cb(now);
    });
    seen.add(result.current.text);
  }

  const final = result.current.text;
  unmount();
  rafSpy.mockRestore();
  cafSpy.mockRestore();
  nowSpy.mockRestore();
  return { final, commits: seen.size };
};

describe("useSmooth", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("does not read the wall clock during server render", () => {
    const nowSpy = vi.spyOn(Date, "now");
    const Probe = () => (
      <span>{useSmooth(runningState("streaming"), true).text}</span>
    );

    expect(renderToString(<Probe />)).toBe("<span></span>");
    expect(nowSpy).not.toHaveBeenCalled();
  });

  it("returns the input state unchanged when disabled", () => {
    const state = textState("hello");
    const { result } = renderHook(() => useSmooth(state, false));
    expect(result.current).toBe(state);
  });

  it("returns the full text immediately for settled parts when enabled", () => {
    const state = textState("hello");
    const { result } = renderHook(() => useSmooth(state, true));
    expect(result.current.text).toBe("hello");
    expect(result.current.status).toBe(state.status);
  });

  it("preserves the part type for reasoning parts", () => {
    const state = reasoningState("thinking...");
    const { result } = renderHook(() => useSmooth(state, true));
    expect(result.current.type).toBe("reasoning");
    expect(result.current.text).toBe("thinking...");
  });

  it("tolerates null as disabled", () => {
    const state = textState("hello");
    const { result } = renderHook(() =>
      useSmooth(state, null as unknown as boolean),
    );
    expect(result.current).toBe(state);
  });

  it("disables the reveal under prefers-reduced-motion", () => {
    setReducedMotion(true);
    const state = runningState("streaming");
    const { result } = renderHook(() => useSmooth(state, true));
    expect(result.current).toBe(state);
    expect(result.current.text).toBe("streaming");
  });

  it("starts from an empty reveal for running parts when enabled", () => {
    const state = {
      type: "text",
      text: "streaming",
      status: { type: "running" },
    } as MessagePartState & TextMessagePart;
    const { result } = renderHook(() => useSmooth(state, true));
    expect(result.current.text).toBe("");
    expect(result.current.status.type).toBe("running");
  });

  it("keeps completed text visible when smoothing is enabled", () => {
    vi.spyOn(performance, "now").mockReturnValue(1000);
    vi.spyOn(globalThis, "requestAnimationFrame").mockReturnValue(1);
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    const { result, rerender } = renderHook(
      ({ state, smooth }) => useSmooth(state, smooth),
      { initialProps: { state: textState("Hello"), smooth: false } },
    );
    rerender({ state: runningState("Hello world"), smooth: false });
    rerender({ state: textState("Hello world"), smooth: false });
    expect(result.current.text).toBe("Hello world");

    rerender({ state: textState("Hello world"), smooth: true });
    expect(result.current.text).toBe("Hello world");
    expect(result.current.status.type).toBe("complete");
  });

  it("starts a new part from its own cursor when enabling smoothing in the same update", () => {
    let now = 1000;
    let queued: FrameRequestCallback | undefined;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      queued = cb;
      return 1;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {
      queued = undefined;
    });
    const { result, rerender } = renderHook(
      ({ state, smooth }) => useSmooth(state, smooth),
      {
        initialProps: {
          state: runningState("Hello"),
          smooth: false as boolean | SmoothOptions,
        },
      },
    );
    expect(result.current.text).toBe("Hello");

    aui.part = {};
    rerender({
      state: runningState("Hello world"),
      smooth: { maxCharsPerFrame: 1 },
    });
    expect(result.current.text).toBe("");
    act(() => {
      now += 16;
      const callback = queued;
      queued = undefined;
      callback?.(now);
    });
    expect(result.current.text).toBe("H");
  });

  it.each([false, true])(
    "animates only new text after reduced motion is disabled, with a part switch: %s",
    (switchPart) => {
      let now = 1000;
      let queued: FrameRequestCallback | undefined;
      vi.spyOn(performance, "now").mockImplementation(() => now);
      vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
        queued = cb;
        return 1;
      });
      vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {
        queued = undefined;
      });
      const listeners = new Set<() => void>();
      const media = {
        matches: true,
        addEventListener: (_event: string, listener: () => void) =>
          listeners.add(listener),
        removeEventListener: (_event: string, listener: () => void) =>
          listeners.delete(listener),
      };
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: () => media,
      });
      const { result, rerender } = renderHook(
        (state) => useSmooth(state, { maxCharsPerFrame: 1 }),
        { initialProps: runningState("Hello") },
      );
      if (switchPart) aui.part = {};
      rerender(runningState("Hello world"));
      expect(result.current.text).toBe("Hello world");

      act(() => {
        media.matches = false;
        for (const listener of listeners) listener();
      });
      expect(result.current.text).toBe("Hello world");

      rerender(runningState("Hello world!"));
      expect(result.current.text).toBe("Hello world");
      act(() => {
        now += 16;
        const callback = queued;
        queued = undefined;
        callback?.(now);
      });
      expect(result.current.text).toBe("Hello world!");
      rerender(textState("Hello world!"));
      expect(result.current.status.type).toBe("complete");
    },
  );

  it.each([
    { name: "negative drain time", options: { drainMs: -1 } },
    { name: "NaN character interval", options: { maxCharIntervalMs: NaN } },
    { name: "zero frame cap", options: { maxCharsPerFrame: 0 } },
  ])("uses default animation timing for $name", ({ options }) => {
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrame = 0;
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(
      (callback) => {
        const id = ++nextFrame;
        frames.set(id, callback);
        return id;
      },
    );
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation((id) => {
      frames.delete(id);
    });
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const frame = (time: number) => {
      now = time;
      const queued = [...frames.values()];
      frames.clear();
      act(() => queued.forEach((callback) => callback(now)));
    };

    const { result, unmount } = renderHook(() =>
      useSmooth(runningState("hello"), options),
    );
    try {
      expect(result.current.text).toBe("");
      frame(16);
      expect(result.current.text).toBe("hel");
      frame(32);
      expect(result.current.text).toBe("hello");
    } finally {
      unmount();
    }
  });

  it("accepts a SmoothOptions object as the enabled form", () => {
    const options: SmoothOptions = { drainMs: 500, maxCharsPerFrame: 30 };
    const state = textState("hello");
    const { result } = renderHook(() => useSmooth(state, options));
    expect(result.current.text).toBe("hello");
    expect(result.current.status).toBe(state.status);
  });

  it("commits fewer times under minCommitMs without losing characters", () => {
    const everyFrame = driveAndCount(0);
    const floored = driveAndCount(50);

    expect(everyFrame.final).toBe("0123456789");
    expect(floored.final).toBe("0123456789");
    expect(floored.commits).toBeLessThan(everyFrame.commits);
  });

  it("commits the first frame after a discontinuity without waiting out minCommitMs", () => {
    const raf: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);

    const frame = () => {
      if (raf.length === 0) return;
      const cb = raf.shift()!;
      now += 16;
      act(() => {
        cb(now);
      });
    };

    const options: SmoothOptions = {
      minCommitMs: 10000,
      maxCharsPerFrame: 1,
      maxCharIntervalMs: 1,
    };
    const { result, rerender } = renderHook(
      (part) => useSmooth(part, options),
      {
        initialProps: runningState("aaaaaaaaaa"),
      },
    );

    frame();
    expect(result.current.text).toBe("a");
    frame();
    expect(result.current.text).toBe("a");

    rerender(runningState("zzzzzzzzzz"));
    frame();
    expect(result.current.text).toBe("z");
  });

  it("drains completed text when a queued frame never runs", () => {
    vi.spyOn(globalThis, "requestAnimationFrame").mockReturnValue(1);
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});

    const { result, rerender } = renderHook((state) => useSmooth(state, true), {
      initialProps: runningState(""),
    });

    rerender(runningState("hello"));
    rerender(textState("hello"));

    expect(result.current.text).toBe("hello");
    expect(result.current.status.type).toBe("complete");
  });

  it("keeps draining after the source settles when frames are flowing", () => {
    const raf: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);

    const frame = () => {
      if (raf.length === 0) return;
      const cb = raf.shift()!;
      now += 16;
      act(() => {
        cb(now);
      });
    };

    const { result, rerender } = renderHook(
      (state) =>
        useSmooth(state, {
          maxCharsPerFrame: 1,
          maxCharIntervalMs: 1,
          drainMs: 250,
        }),
      { initialProps: runningState("hello") },
    );

    frame();
    const mid = result.current.text;
    expect(mid.length).toBeGreaterThan(0);
    expect(mid.length).toBeLessThan("hello".length);
    expect(result.current.status.type).toBe("running");

    rerender(textState("hello"));
    expect(result.current.text).toBe(mid);
    expect(result.current.status.type).toBe("running");

    frame();
    expect(result.current.text.length).toBeGreaterThan(mid.length);

    let guard = 0;
    while (result.current.text !== "hello" && guard < 20) {
      guard++;
      frame();
    }
    expect(result.current.text).toBe("hello");
    expect(result.current.status.type).toBe("complete");
  });

  it("snaps when a settled part replaces the text instead of looping the animator", () => {
    const raf: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);

    const frame = () => {
      if (raf.length === 0) return;
      const cb = raf.shift()!;
      now += 16;
      act(() => {
        cb(now);
      });
    };

    const { result, rerender } = renderHook(
      (state) =>
        useSmooth(state, {
          maxCharsPerFrame: 1,
          maxCharIntervalMs: 1,
          drainMs: 250,
        }),
      { initialProps: runningState("hello world") },
    );

    frame();
    expect(result.current.text.length).toBeGreaterThan(0);
    const queued = raf.length;

    rerender(textState("hi"));
    expect(result.current.text).toBe("hi");
    expect(result.current.status.type).toBe("complete");
    expect(raf.length).toBeLessThanOrEqual(queued);

    const after = raf.length;
    frame();
    expect(result.current.text).toBe("hi");
    expect(raf.length).toBeLessThanOrEqual(after);
  });

  it("reveals a surrogate pair together so no frame ends in half an emoji", () => {
    const raf: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);

    const frame = () => {
      const cb = raf.shift();
      if (!cb) return;
      now += 16;
      act(() => {
        cb(now);
      });
    };

    const { result } = renderHook(() =>
      useSmooth(runningState("a😀b"), {
        maxCharsPerFrame: 1,
        maxCharIntervalMs: 1,
        drainMs: 250,
      }),
    );

    const revealed: string[] = [];
    let guard = 0;
    while (raf.length > 0 && guard < 20) {
      guard++;
      frame();
      revealed.push(result.current.text);
    }
    expect(revealed).toEqual(["a", "a😀", "a😀b"]);
  });

  it("holds a trailing high surrogate until its low surrogate arrives", () => {
    const raf: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);

    const frame = () => {
      const cb = raf.shift();
      if (!cb) return;
      now += 16;
      act(() => {
        cb(now);
      });
    };

    const options: SmoothOptions = {
      maxCharsPerFrame: 1,
      maxCharIntervalMs: 1,
      drainMs: 250,
    };
    const { result, rerender } = renderHook(
      (state) => useSmooth(state, options),
      { initialProps: runningState("a\uD83D") },
    );

    let guard = 0;
    while (raf.length > 0 && guard < 20) {
      guard++;
      frame();
    }
    expect(result.current.text).toBe("a");
    expect(raf.length).toBe(0);
    expect(result.current.status.type).toBe("running");

    rerender(runningState("a\uD83D\uDE00"));
    guard = 0;
    while (raf.length > 0 && guard < 20) {
      guard++;
      frame();
    }
    expect(result.current.text).toBe("a😀");
  });

  it("releases a held trailing high surrogate once the source settles", () => {
    const raf: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);

    const frame = () => {
      const cb = raf.shift();
      if (!cb) return;
      now += 16;
      act(() => {
        cb(now);
      });
    };

    const options: SmoothOptions = {
      maxCharsPerFrame: 1,
      maxCharIntervalMs: 1,
      drainMs: 250,
    };
    const { result, rerender } = renderHook(
      (state) => useSmooth(state, options),
      { initialProps: runningState("a\uD83D") },
    );

    let guard = 0;
    while (raf.length > 0 && guard < 20) {
      guard++;
      frame();
    }
    expect(result.current.text).toBe("a");

    rerender(textState("a\uD83D"));
    guard = 0;
    while (raf.length > 0 && guard < 20) {
      guard++;
      frame();
    }
    expect(result.current.text).toBe("a\uD83D");
    expect(result.current.status.type).toBe("complete");
  });

  it("flushes throttled text when holding a trailing high surrogate under minCommitMs", () => {
    const raf: FrameRequestCallback[] = [];
    vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((cb) => {
      raf.push(cb);
      return raf.length;
    });
    vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => {});
    let now = 1000;
    vi.spyOn(performance, "now").mockImplementation(() => now);

    const frame = () => {
      const cb = raf.shift();
      if (!cb) return;
      now += 16;
      act(() => {
        cb(now);
      });
    };

    const { result } = renderHook(() =>
      useSmooth(runningState("ab\uD83D"), {
        maxCharsPerFrame: 1,
        maxCharIntervalMs: 1,
        drainMs: 250,
        minCommitMs: 100,
      }),
    );

    let guard = 0;
    while (raf.length > 0 && guard < 20) {
      guard++;
      frame();
    }
    expect(result.current.text).toBe("ab");
    expect(raf.length).toBe(0);
    expect(result.current.status.type).toBe("running");
  });
});
