import { createComponent, merge, onCleanup, omit } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import { useAui } from "../useAui";
import { useAuiState } from "../useAuiState";
import { callEventHandler } from "./callEventHandler";
import {
  useThreadListCollection,
  useThreadListItemFocus,
} from "./threadListFocusGroup";

/**
 * A button that switches to the current thread-list item's thread. Carries
 * `data-active` and `aria-current` while that thread is the main one, for
 * standalone use; when nested under `ThreadListItemPrimitiveRoot` the root
 * carries them too.
 */
export const ThreadListItemPrimitiveTrigger = (
  props: JSX.ButtonHTMLAttributes<HTMLButtonElement>,
): JSX.Element => {
  const rest = omit(props, "onClick", "ref");
  const aui = useAui();
  const active = useAuiState(
    (s) => s.threads.mainThreadId === s.threadListItem.id,
  );
  const collection = useThreadListCollection();
  const focus = useThreadListItemFocus();
  const key = Symbol();
  let trigger: HTMLButtonElement | null = null;
  let unregister: (() => void) | undefined;
  const setTrigger = (element: HTMLButtonElement) => {
    unregister?.();
    if (focus) focus.trigger = element;
    trigger = element;
    unregister = collection?.registerTrigger(key, element);
  };
  onCleanup(() => {
    unregister?.();
    if (focus?.trigger === trigger) focus.trigger = null;
  });
  return createComponent(
    Dynamic,
    merge(rest, {
      component: "button",
      ref: [setTrigger, props.ref],
      type: "button" as const,
      get "data-active"() {
        return active() ? "true" : undefined;
      },
      get "aria-current"() {
        return active() ? ("true" as const) : undefined;
      },
      onClick: (
        event: MouseEvent & {
          currentTarget: HTMLButtonElement;
          target: Element;
        },
      ) => {
        callEventHandler(props.onClick, event);
        if (event.defaultPrevented || rest.disabled) return;
        aui.threadListItem.switchTo();
      },
    }),
  );
};
