import type { MouseEvent } from "react";

// Popover keyboard navigation runs from the composer input's keydown handler,
// so a click on a popover button must not move focus out of the input.
export const keepComposerFocus = (event: MouseEvent) => {
  event.preventDefault();
};
