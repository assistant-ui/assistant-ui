import { createComponent, merge, onCleanup, omit } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { callEventHandler } from "./callEventHandler";

/** A wrapper element for one message. Sets `data-message-id` and tracks pointer hover into `s.message.isHovering`, including an element already under the pointer when it mounts. */
export const MessagePrimitiveRoot = (
  props: JSX.HTMLAttributes<HTMLDivElement>,
): JSX.Element => {
  const rest = omit(props, "onMouseEnter", "onMouseLeave", "ref");
  const aui = useAui();
  const messageId = useAuiState((s) => s.message.id);
  let active = true;
  let hovering = false;
  onCleanup(() => {
    active = false;
    if (hovering) aui.message.setIsHovering(false);
  });
  return createComponent(
    Dynamic,
    merge(rest, {
      component: "div",
      get "data-message-id"() {
        return messageId();
      },
      ref: [
        (element: HTMLDivElement) => {
          queueMicrotask(() => {
            if (active && element.matches(":hover")) {
              hovering = true;
              aui.message.setIsHovering(true);
            }
          });
        },
        props.ref,
      ],
      onMouseEnter: (
        event: MouseEvent & { currentTarget: HTMLDivElement; target: Element },
      ) => {
        callEventHandler(props.onMouseEnter, event);
        if (!active) return;
        hovering = true;
        aui.message.setIsHovering(true);
      },
      onMouseLeave: (
        event: MouseEvent & { currentTarget: HTMLDivElement; target: Element },
      ) => {
        callEventHandler(props.onMouseLeave, event);
        if (!active) return;
        hovering = false;
        aui.message.setIsHovering(false);
      },
    }),
  );
};
