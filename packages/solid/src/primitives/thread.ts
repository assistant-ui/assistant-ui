import { createComponent, merge, onSettled, omit } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { isCompositionKey } from "@assistant-ui/core/internal";
import { useAui } from "../useAui";

// Native root handlers preserve the innermost root hidden by closed shadow trees.
const escapeEventThreadRoots = new WeakMap<Event, Element>();

/** A wrapper element for the thread. While mounted, an unhandled Escape inside this thread or outside every thread root stops its active speech synthesis run. Escape inside another thread or during IME composition is ignored. */
export const ThreadPrimitiveRoot = (
  props: JSX.HTMLAttributes<HTMLDivElement>,
): JSX.Element => {
  const rest = omit(props, "ref");
  const aui = useAui();
  let div!: HTMLDivElement;
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || isCompositionKey(event)) return;
    if (event.defaultPrevented || aui.thread.source === null) return;
    const eventThreadRoot =
      escapeEventThreadRoots.get(event) ??
      event
        .composedPath()
        .find(
          (target) =>
            target instanceof Element &&
            target.hasAttribute("data-aui-thread-root"),
        );
    if (eventThreadRoot && eventThreadRoot !== div) return;
    if (aui.thread.getState().speech == null) return;
    event.preventDefault();
    try {
      aui.thread.stopSpeaking();
    } catch (error) {
      if (
        !(error instanceof Error) ||
        error.message !== "No message is being spoken"
      ) {
        throw error;
      }
    }
  };
  onSettled(() => {
    // Document handlers, including Solid's delegated handlers, can veto Escape first.
    const markRoot = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !escapeEventThreadRoots.has(event))
        escapeEventThreadRoots.set(event, div);
    };
    div.addEventListener("keydown", markRoot);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      div.removeEventListener("keydown", markRoot);
      window.removeEventListener("keydown", handleKeyDown);
    };
  });
  return createComponent(
    Dynamic,
    merge(rest, {
      component: "div",
      "data-aui-thread-root": "",
      ref: [
        (element: HTMLDivElement) => {
          div = element;
        },
        props.ref,
      ],
    }),
  );
};
