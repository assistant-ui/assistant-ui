const findScrollableAncestor = (element: HTMLElement | null | undefined) => {
  let current = element;
  while (current) {
    const { overflowY } = getComputedStyle(current);
    if (overflowY === "scroll" || overflowY === "auto") return current;
    current = current.parentElement;
  }
  return null;
};

const scrollLocks = new WeakMap<
  HTMLElement,
  { count: number; restore: () => void }
>();

const lockScroller = (scrollContainer: HTMLElement) => {
  const ownerDocument = scrollContainer.ownerDocument;
  // A body scrolls the viewport only while the root leaves overflow visible;
  // otherwise its overflow does not propagate and it owns its scroll box.
  const rootStyle = getComputedStyle(ownerDocument.documentElement);
  const rootClips = (value: string) => value !== "" && value !== "visible";
  const isViewportScroller =
    scrollContainer === ownerDocument.documentElement ||
    scrollContainer === ownerDocument.scrollingElement ||
    (scrollContainer === ownerDocument.body &&
      !rootClips(rootStyle.overflowX) &&
      !rootClips(rootStyle.overflowY));
  const positionElement = isViewportScroller
    ? (ownerDocument.scrollingElement ?? ownerDocument.documentElement)
    : scrollContainer;
  const scrollPosition = positionElement.scrollTop;
  const scrollbarWidth = scrollContainer.style.scrollbarWidth;
  const computed = getComputedStyle(scrollContainer);
  const paddingSide =
    computed.direction === "rtl" ? "paddingLeft" : "paddingRight";
  const previousPadding = scrollContainer.style[paddingSide];
  const elementScrollbarSize =
    scrollContainer.offsetWidth -
    scrollContainer.clientWidth -
    parseFloat(computed.borderLeftWidth) -
    parseFloat(computed.borderRightWidth);
  // Root offsetWidth excludes the viewport scrollbar, so use the viewport
  // width only when the element's own gutter is absent.
  const scrollbarSize =
    isViewportScroller && elementScrollbarSize <= 0
      ? (ownerDocument.defaultView?.innerWidth ?? 0) -
        ownerDocument.documentElement.clientWidth
      : elementScrollbarSize;

  scrollContainer.style.scrollbarWidth = "none";
  if (scrollbarSize > 0) {
    scrollContainer.style[paddingSide] = `${
      parseFloat(computed[paddingSide]) + scrollbarSize
    }px`;
  }

  const resetPosition = () =>
    positionElement.scrollTo({ top: scrollPosition, behavior: "instant" });
  // Viewport scroll events target the document, not the root element.
  const scrollEventTarget = isViewportScroller
    ? ownerDocument
    : scrollContainer;
  scrollEventTarget.addEventListener("scroll", resetPosition);

  return () => {
    scrollEventTarget.removeEventListener("scroll", resetPosition);
    scrollContainer.style.scrollbarWidth = scrollbarWidth;
    scrollContainer.style[paddingSide] = previousPadding;
  };
};

export const acquireScrollLock = (target: HTMLElement | null | undefined) => {
  const scroller = findScrollableAncestor(target);
  if (!scroller) return null;

  let lock = scrollLocks.get(scroller);
  if (!lock) {
    lock = { count: 0, restore: lockScroller(scroller) };
    scrollLocks.set(scroller, lock);
  }
  lock.count++;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--lock.count === 0) {
      lock.restore();
      scrollLocks.delete(scroller);
    }
  };
};
