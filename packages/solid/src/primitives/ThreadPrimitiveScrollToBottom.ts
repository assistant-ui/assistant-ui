import { createComponent, createMemo, merge, omit, useContext } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { isDevelopment } from "@assistant-ui/core/store/internal";
import { callEventHandler } from "./callEventHandler";
import { ViewportContext } from "./viewportContext";

let warnedOutsideViewport = false;

/**
 * A button that scrolls the surrounding {@link ThreadPrimitiveViewport} to the bottom. Disabled while the viewport is already at the bottom, or when no viewport provides the channel.
 */
export const ThreadPrimitiveScrollToBottom = (
  props: JSX.ButtonHTMLAttributes<HTMLButtonElement> & {
    behavior?: ScrollBehavior;
  },
): JSX.Element => {
  const rest = omit(props, "behavior", "onClick");
  const viewport = useContext(ViewportContext);
  if (isDevelopment && !viewport && !warnedOutsideViewport) {
    warnedOutsideViewport = true;
    console.warn(
      "ThreadPrimitiveScrollToBottom: no surrounding ThreadPrimitiveViewport provides the scroll channel; the button stays disabled. Place it inside the viewport.",
    );
  }
  const disabled = createMemo(
    () => !viewport || viewport.isAtBottom() || rest.disabled,
  );

  return createComponent(
    Dynamic,
    merge(rest, {
      component: "button",
      type: "button" as const,
      get disabled() {
        return disabled();
      },
      onClick: (
        event: MouseEvent & {
          currentTarget: HTMLButtonElement;
          target: Element;
        },
      ) => {
        callEventHandler(props.onClick, event);
        if (event.defaultPrevented || !viewport || disabled()) return;
        viewport.scrollToBottom(props.behavior ?? "auto");
      },
    }),
  );
};
