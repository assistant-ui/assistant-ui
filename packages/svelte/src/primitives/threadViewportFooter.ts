import { measureContentInsetHeight } from "@assistant-ui/core/internal";
import type { threadViewport } from "./threadViewport";

/**
 * Builder for a footer whose height contributes to a viewport's content
 * inset. Call during component initialization and attach to the footer
 * element with `{@attach footer.attach}`.
 */
export const threadViewportFooter = (options: {
  viewport: ReturnType<typeof threadViewport>;
}) => {
  const { viewport } = options;
  return {
    attach: (el: HTMLElement) => {
      const contentInset = viewport.registerContentInset();
      const updateHeight = () =>
        contentInset.setHeight(measureContentInsetHeight(el));
      updateHeight();

      const resizeObserver =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(updateHeight)
          : undefined;
      resizeObserver?.observe(el);

      return () => {
        resizeObserver?.disconnect();
        contentInset.unregister();
      };
    },
  };
};
