// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { acquireScrollLock } from "./acquireScrollLock";

describe("acquireScrollLock", () => {
  it("skips missing targets and elements outside a scroll container", () => {
    expect(acquireScrollLock(undefined)).toBeNull();
    expect(acquireScrollLock(null)).toBeNull();
    expect(acquireScrollLock(document.body)).toBeNull();
  });

  it("ignores a repeated release while another holder keeps the lock", () => {
    const scroller = document.createElement("div");
    const target = document.createElement("div");
    document.body.append(scroller);
    scroller.append(target);
    scroller.style.overflowY = "auto";

    const releaseFirst = acquireScrollLock(target)!;
    const releaseSecond = acquireScrollLock(target)!;
    releaseFirst();
    releaseFirst();
    expect(scroller.style.scrollbarWidth).toBe("none");

    releaseSecond();
    expect(scroller.style.scrollbarWidth).toBe("");
    scroller.remove();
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

  it.each([
    { gutter: 6, padding: "10px" },
    { gutter: 0, padding: "4px" },
  ])(
    "pads an element scroller by its $gutter px gutter",
    ({ gutter, padding }) => {
      const scroller = document.createElement("div");
      document.body.append(scroller);
      scroller.style.cssText =
        "overflow-y: auto; border-width: 0px; padding-right: 4px";
      Object.defineProperties(scroller, {
        offsetWidth: { value: 300 + gutter },
        clientWidth: { value: 300 },
      });

      const release = acquireScrollLock(scroller)!;
      expect(scroller.style.paddingRight).toBe(padding);
      release();
      expect(scroller.style.paddingRight).toBe("4px");
      scroller.remove();
    },
  );

  it.each([
    { rootOverflow: "visible", bodyGutter: 6, padding: "6px" },
    { rootOverflow: "visible", bodyGutter: 0, padding: "15px" },
    { rootOverflow: "hidden", bodyGutter: 0, padding: "" },
  ])(
    "restores a $bodyGutter px body gutter with $rootOverflow root overflow",
    ({ rootOverflow, bodyGutter, padding }) => {
      const frame = document.createElement("iframe");
      document.body.append(frame);
      const doc = frame.contentDocument!;
      const root = doc.documentElement;
      const body = doc.body;
      root.style.overflowX = rootOverflow;
      root.style.overflowY = rootOverflow;
      body.style.cssText = "overflow-y: auto; border-width: 0px";
      Object.defineProperty(doc, "scrollingElement", { value: root });
      const width = frame.contentWindow!.innerWidth - 15;
      Object.defineProperties(root, {
        offsetWidth: { value: width },
        clientWidth: { value: width },
      });
      Object.defineProperties(body, {
        offsetWidth: { value: width + bodyGutter },
        clientWidth: { value: width },
      });

      const release = acquireScrollLock(body)!;
      expect(body.style.paddingRight).toBe(padding);
      release();
      expect(body.style.paddingRight).toBe("");
      frame.remove();
    },
  );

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

  it.each([
    { overflowX: "visible", owner: "viewport", top: 80 },
    { overflowX: "hidden", owner: "body", top: 30 },
  ])(
    "locks the $owner when body scrolls and root overflow-x is $overflowX",
    ({ overflowX, owner, top }) => {
      const frame = document.createElement("iframe");
      document.body.append(frame);
      const doc = frame.contentDocument!;
      const root = doc.documentElement;
      const body = doc.body;
      root.style.overflowX = overflowX;
      root.style.overflowY = "visible";
      body.style.overflowY = "auto";
      Object.defineProperty(doc, "scrollingElement", { value: root });
      root.scrollTop = 80;
      body.scrollTop = 30;
      root.scrollTo = vi.fn();
      body.scrollTo = vi.fn();

      const [eventTarget, otherTarget, scroller] =
        owner === "viewport"
          ? ([doc, body, root] as const)
          : ([body, doc, body] as const);
      const release = acquireScrollLock(body)!;
      expect(body.style.scrollbarWidth).toBe("none");
      otherTarget.dispatchEvent(new Event("scroll"));
      expect(root.scrollTo).not.toHaveBeenCalled();
      expect(body.scrollTo).not.toHaveBeenCalled();
      eventTarget.dispatchEvent(new Event("scroll"));
      expect(scroller.scrollTo).toHaveBeenCalledExactlyOnceWith({
        top,
        behavior: "instant",
      });
      release();
      expect(body.style.scrollbarWidth).toBe("");
      frame.remove();
    },
  );
});
