import { createComponent, merge, onSettled, omit, useContext } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { ViewportContext } from "./viewportContext";

/**
 * A footer container that measures its height into the viewport's content inset. Positions within the summed inset of the native bottom count as at bottom, and a growing inset re-follows a pinned viewport. Multiple footers sum. Typically used with `class="sticky bottom-0"`.
 */
export const ThreadPrimitiveViewportFooter = (
  props: JSX.HTMLAttributes<HTMLDivElement>,
): JSX.Element => {
  const rest = omit(props, "ref");
  const viewport = useContext(ViewportContext);
  let div!: HTMLDivElement;

  onSettled(() => {
    if (!viewport) return;

    const measure = () => {
      const marginTop = Number.parseFloat(getComputedStyle(div).marginTop) || 0;
      return div.offsetHeight + marginTop;
    };
    const contentInset = viewport.registerContentInset(measure);
    const updateHeight = () => contentInset.setHeight(measure());
    updateHeight();

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(updateHeight);
      resizeObserver.observe(div);
    }

    let mutationObserver: MutationObserver | undefined;
    if (typeof MutationObserver !== "undefined") {
      mutationObserver = new MutationObserver(updateHeight);
      mutationObserver.observe(div, {
        attributes: true,
        attributeFilter: ["class", "style"],
      });
    }
    window.addEventListener("resize", updateHeight);

    return () => {
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      window.removeEventListener("resize", updateHeight);
      contentInset.unregister();
    };
  });

  return createComponent(
    Dynamic,
    merge(rest, {
      component: "div",
      ref: [
        (element: HTMLDivElement) => {
          div = element;
        },
        props.ref,
      ],
    }),
  );
};
