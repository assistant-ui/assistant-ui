import { MESSAGE_SELECTOR } from "./thread-viewport-anchor";

const ROWS_PER_LAYOUT = 8;
// Chromium also renders rows up to one and a half screens above the visible ones.
const SCREENS = 3;

/** The messages of this thread, without those nested inside a message. */
const outerRows = (viewport: HTMLElement) =>
  [...viewport.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR)].filter(
    (row) => {
      const parentRow = row.parentElement!.closest(MESSAGE_SELECTOR);
      return !parentRow || !viewport.contains(parentRow);
    },
  );

const withNestedRows = (row: HTMLElement) => [
  row,
  ...row.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR),
];

// The computed `content-visibility` is `auto` either way, and only what is inside
// a skipped row counts as not visible. Unknown means it has to be rendered.
const isSkipped = (row: HTMLElement) =>
  ![...row.children].some((child) =>
    child.checkVisibility?.({ contentVisibilityAuto: true }),
  );

const setStyle = (style: CSSStyleDeclaration, name: string, value: string) => {
  const previous = style.getPropertyValue(name);
  const priority = style.getPropertyPriority(name);
  style.setProperty(name, value);
  return () => {
    // Anything else was written by the app in the meantime.
    if (
      style.getPropertyValue(name) === value &&
      !style.getPropertyPriority(name)
    )
      style.setProperty(name, previous, priority);
  };
};

/**
 * A row under `content-visibility: auto` counts as its placeholder height until
 * it comes near the screen, so the bottom moves as soon as a scroll reaches it.
 * Gives the last rows their real height up front. The returned function hands
 * them back, by which time the browser remembers that height; it is null when
 * no row needed this.
 */
export const renderLastRows = (viewport: HTMLElement): (() => void) | null => {
  const rows = outerRows(viewport);
  const restore: (() => void)[] = [];
  const needsRendering = (row: HTMLElement) =>
    withNestedRows(row).some(isSkipped);
  const screensFromEnd = (row: HTMLElement) =>
    (viewport.scrollHeight -
      viewport.scrollTop -
      (row.getBoundingClientRect().top - viewport.getBoundingClientRect().top) +
      1) /
    viewport.clientHeight;

  let batch: HTMLElement[] = [];
  const render = () => {
    const skipped = batch
      .flatMap(withNestedRows)
      .filter(
        (row) =>
          isSkipped(row) && getComputedStyle(row).contentVisibility === "auto",
      );
    for (const { style } of skipped) {
      // `auto` contains a rendered row as well, which keeps its margins inside.
      restore.push(
        setStyle(style, "content-visibility", "visible"),
        setStyle(style, "contain", "content"),
      );
    }
    batch = [];
  };

  for (const row of rows.reverse()) {
    // A hidden row has no place to measure from. `getClientRects` would tell too,
    // but leaves WebKit slow at every later layout.
    if (row.offsetHeight === 0) continue;
    if (needsRendering(row)) {
      batch.push(row);
      if (batch.length < ROWS_PER_LAYOUT) continue;
      render();
      if (screensFromEnd(row) >= SCREENS) break;
    } else {
      // The browser renders rows near the reader, so with the whole last screen
      // known the scroll reveals nothing new.
      render();
      if (screensFromEnd(row) >= 1) break;
    }
  }
  render();
  if (restore.length === 0) return null;
  return () => {
    for (const restoreStyle of restore) restoreStyle();
  };
};
