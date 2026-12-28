import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import { useScrollLock } from "./useScrollLock";

const scopes: ReturnType<typeof effectScope>[] = [];

afterEach(() => {
  scopes.forEach((scope) => scope.stop());
  scopes.length = 0;
  vi.useRealTimers();
  document.body.replaceChildren();
});

function createLock(animated: HTMLElement) {
  const scope = effectScope();
  scopes.push(scope);
  const lock = scope.run(() => useScrollLock(ref(animated), 200))!;
  return { lock, dispose: () => scope.stop() };
}

function createSharedScroller() {
  const scroller = document.createElement("div");
  scroller.style.overflowY = "auto";
  document.body.appendChild(scroller);
  const first = document.createElement("div");
  const second = document.createElement("div");
  scroller.append(first, second);
  return { scroller, first: createLock(first), second: createLock(second) };
}

describe("useScrollLock", () => {
  it("keeps overlapping animations locked until the last one finishes", () => {
    vi.useFakeTimers();
    const { scroller, first, second } = createSharedScroller();

    first.lock();
    vi.advanceTimersByTime(100);
    second.lock();
    expect(scroller.style.scrollbarWidth).toBe("none");

    vi.advanceTimersByTime(100);
    expect(scroller.style.scrollbarWidth).toBe("none");

    vi.advanceTimersByTime(100);
    expect(scroller.style.scrollbarWidth).toBe("");
  });

  it.each(["first", "second"] as const)(
    "preserves a restarted shared lock when the %s owner is disposed first",
    (disposedFirst) => {
      vi.useFakeTimers();
      const shared = createSharedScroller();
      const { scroller, first, second } = shared;
      first.lock();
      second.lock();
      vi.advanceTimersByTime(100);
      first.lock();

      shared[disposedFirst].dispose();
      expect(scroller.style.scrollbarWidth).toBe("none");

      shared[disposedFirst === "first" ? "second" : "first"].dispose();
      expect(scroller.style.scrollbarWidth).toBe("");
      scroller.style.scrollbarWidth = "thin";
      vi.advanceTimersByTime(200);
      expect(scroller.style.scrollbarWidth).toBe("thin");
    },
  );

  it("locks the current scroll container after the element is reparented", () => {
    vi.useFakeTimers();
    const first = document.createElement("div");
    const second = document.createElement("div");
    first.style.overflowY = "auto";
    second.style.overflowY = "auto";
    document.body.append(first, second);

    const animated = document.createElement("div");
    first.appendChild(animated);
    const { lock, dispose } = createLock(animated);

    lock();
    expect(first.style.scrollbarWidth).toBe("none");

    second.appendChild(animated);
    lock();

    expect(first.style.scrollbarWidth).toBe("");
    expect(second.style.scrollbarWidth).toBe("none");

    dispose();
    expect(second.style.scrollbarWidth).toBe("");
  });

  it("releases and forgets the old lock after moving outside a scroll container", () => {
    const scroller = document.createElement("div");
    const plainContainer = document.createElement("div");
    scroller.style.overflowY = "auto";
    document.body.append(scroller, plainContainer);

    const animated = document.createElement("div");
    scroller.appendChild(animated);
    const { lock, dispose } = createLock(animated);

    lock();
    expect(scroller.style.scrollbarWidth).toBe("none");

    plainContainer.appendChild(animated);
    lock();
    expect(scroller.style.scrollbarWidth).toBe("");
    scroller.style.scrollbarWidth = "thin";

    dispose();

    expect(scroller.style.scrollbarWidth).toBe("thin");
  });
});
