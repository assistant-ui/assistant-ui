// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { acquireScrollLock } from "./acquireScrollLock";

describe("acquireScrollLock", () => {
  it("skips missing targets and elements outside a scroll container", () => {
    expect(acquireScrollLock(undefined)).toBeNull();
    expect(acquireScrollLock(null)).toBeNull();
    expect(acquireScrollLock(document.body)).toBeNull();
  });

  it("keeps the nearest RTL scroller's gutter and position until the last release", () => {
    const outer = document.createElement("div");
    const inner = document.createElement("div");
    const target = document.createElement("div");
    document.body.append(outer);
    outer.append(inner);
    inner.append(target);
    outer.style.overflowY = "auto";
    inner.style.cssText =
      "overflow-y: scroll; direction: rtl; border: 2px solid; padding-left: 3px; scrollbar-width: thin";
    Object.defineProperties(inner, {
      offsetWidth: { value: 320 },
      clientWidth: { value: 300 },
    });
    inner.scrollTop = 80;
    inner.scrollTo = vi.fn();

    const releaseFirst = acquireScrollLock(target)!;
    const releaseSecond = acquireScrollLock(inner)!;
    releaseFirst();
    expect(outer.style.scrollbarWidth).toBe("");
    expect(inner.style.scrollbarWidth).toBe("none");
    expect(inner.style.paddingLeft).toBe("19px");
    expect(inner.style.paddingRight).toBe("");
    inner.dispatchEvent(new Event("scroll"));
    expect(inner.scrollTo).toHaveBeenCalledExactlyOnceWith({
      top: 80,
      behavior: "instant",
    });

    releaseSecond();
    expect(inner.style.scrollbarWidth).toBe("thin");
    expect(inner.style.paddingLeft).toBe("3px");
    inner.dispatchEvent(new Event("scroll"));
    expect(inner.scrollTo).toHaveBeenCalledTimes(1);
    outer.remove();
  });

  it("uses the owning document's viewport gutter and scroll events", () => {
    const frame = document.createElement("iframe");
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const root = doc.documentElement;
    root.style.cssText = "overflow-y: auto; border: 0; padding-right: 4px";
    const width = frame.contentWindow!.innerWidth - 12;
    Object.defineProperties(root, {
      offsetWidth: { value: width },
      clientWidth: { value: width },
    });
    root.scrollTop = 60;
    root.scrollTo = vi.fn();

    const release = acquireScrollLock(doc.body)!;
    expect(root.style.paddingRight).toBe("16px");
    doc.dispatchEvent(new Event("scroll"));
    expect(root.scrollTo).toHaveBeenCalledExactlyOnceWith({
      top: 60,
      behavior: "instant",
    });

    release();
    expect(root.style.paddingRight).toBe("4px");
    doc.dispatchEvent(new Event("scroll"));
    expect(root.scrollTo).toHaveBeenCalledTimes(1);
    frame.remove();
  });
});
