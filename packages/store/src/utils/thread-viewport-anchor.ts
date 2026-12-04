export const MESSAGE_SELECTOR = "[data-message-id]";

type MessageOffset = { readonly id: string; readonly offset: number };

const offsetInViewport = (element: Element, viewport: Element) =>
  element.getBoundingClientRect().top - viewport.getBoundingClientRect().top;

const measureFirstMessage = (viewport: HTMLElement): MessageOffset | null => {
  const element = viewport.querySelector<HTMLElement>(MESSAGE_SELECTOR);
  const id = element?.dataset["messageId"];
  return element && id
    ? { id, offset: offsetInViewport(element, viewport) }
    : null;
};

const measureReaderMessage = (viewport: HTMLElement): MessageOffset | null => {
  const { top, bottom } = viewport.getBoundingClientRect();
  let spanning: MessageOffset | null = null;
  for (const element of viewport.querySelectorAll<HTMLElement>(
    MESSAGE_SELECTOR,
  )) {
    const rect = element.getBoundingClientRect();
    if (rect.bottom <= top) continue;
    if (rect.top >= bottom) break;
    const id = element.dataset["messageId"];
    if (!id) continue;
    if (rect.top >= top) return { id, offset: rect.top - top };
    spanning ??= { id, offset: rect.top - top };
  }
  return spanning;
};

const findMessage = (viewport: HTMLElement, id: string) => {
  for (const element of viewport.querySelectorAll<HTMLElement>(
    MESSAGE_SELECTOR,
  )) {
    if (element.dataset["messageId"] === id) return element;
  }
  return null;
};

export const createThreadViewportAnchor = () => {
  let firstMessage: MessageOffset | null = null;
  let prependAnchor: MessageOffset | null = null;
  let heldScrollTop = 0;

  const keepMessageAt = (element: HTMLElement, anchor: MessageOffset) => {
    const message = findMessage(element, anchor.id);
    if (!message) return false;
    const delta = offsetInViewport(message, element) - anchor.offset;
    heldScrollTop = element.scrollTop + delta;
    if (Math.abs(delta) >= 1) {
      element.scrollTo({ top: heldScrollTop, behavior: "instant" });
    }
    heldScrollTop = element.scrollTop;
    return true;
  };

  return {
    reset(element: HTMLElement) {
      firstMessage = null;
      prependAnchor = null;
      heldScrollTop = element.scrollTop;
    },
    release() {
      prependAnchor = null;
    },
    releaseIfScrolled(element: HTMLElement) {
      if (prependAnchor && Math.abs(element.scrollTop - heldScrollTop) >= 1)
        prependAnchor = null;
    },
    measure(element: HTMLElement) {
      firstMessage = measureFirstMessage(element);
    },
    restoreOnGrowth(element: HTMLElement | null) {
      if (prependAnchor && (!element || !keepMessageAt(element, prependAnchor)))
        prependAnchor = null;
    },
    restoreAfterPrepend(
      element: HTMLElement,
      previousFirstMessageId: string,
      lastScrollHeight: number,
      lastScrollTop: number,
    ) {
      const anchor = firstMessage;
      if (
        anchor?.id === previousFirstMessageId &&
        keepMessageAt(element, anchor)
      ) {
        prependAnchor = measureReaderMessage(element) ?? anchor;
      } else {
        const top = element.scrollHeight - (lastScrollHeight - lastScrollTop);
        if (Math.abs(element.scrollTop - top) >= 1)
          element.scrollTo({ top, behavior: "instant" });
      }
    },
  };
};
