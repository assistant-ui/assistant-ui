import { MESSAGE_SELECTOR } from "./thread-viewport-anchor";

const ROWS_PER_LAYOUT = 8;
// Chromium also renders rows up to one and a half screens above the visible ones.
const SCREENS = 3;

/** The laid out messages of this thread, without those nested inside a message. */
const outerRows = (viewport: HTMLElement) =>
  [...viewport.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR)].filter(
    (row) => {
      const parentRow = row.parentElement!.closest(MESSAGE_SELECTOR);
      return (
        (!parentRow || !viewport.contains(parentRow)) &&
        row.getClientRects().length > 0
      );
    },
  );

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
  for (let end = rows.length; end > 0; end -= ROWS_PER_LAYOUT) {
    const batch = rows.slice(Math.max(0, end - ROWS_PER_LAYOUT), end);
    const skippable = batch
      .flatMap((row) => [
        row,
        ...row.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR),
      ])
      .filter((row) => getComputedStyle(row).contentVisibility === "auto");
    for (const { style } of skippable) {
      const { contentVisibility, contain } = style;
      restore.push(() => Object.assign(style, { contentVisibility, contain }));
      style.contentVisibility = "visible";
      // `auto` contains a rendered row as well, which keeps its margins inside.
      style.contain = "content";
    }
    const height =
      rows.at(-1)!.getBoundingClientRect().bottom -
      batch[0]!.getBoundingClientRect().top;
    if (height >= viewport.clientHeight * SCREENS) break;
  }
  if (restore.length === 0) return null;
  return () => {
    for (const restoreRow of restore) restoreRow();
  };
};
