import {
  createComponent,
  createEffect,
  createSignal,
  merge,
  onCleanup,
  onSettled,
  omit,
  untrack,
} from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";
import type {} from "@assistant-ui/core/store";
import { createThreadViewportAutoScroll } from "@assistant-ui/store/client";
import { useAuiEvent } from "../useAuiEvent";
import { useAuiState } from "../useAuiState";
import { ViewportContext } from "./viewportContext";

/**
 * A scrollable container that keeps the thread pinned to the bottom: content growth scrolls back down while the user sits at the bottom, a run start scrolls down, and scrolling up unpins until the user returns to the bottom.
 *
 * The four options mirror the React hook and are independent: `autoScroll` covers follow-on-content-growth, and the other three gate the first-messages, run-start, and thread-switch scrolls. Provides the scroll-to-bottom channel that {@link ThreadPrimitiveScrollToBottom} drives; the React viewport's top-anchor system stays in the React viewport store and is not ported.
 */
export const ThreadPrimitiveViewport = (
  props: JSX.HTMLAttributes<HTMLDivElement> & {
    autoScroll?: boolean;
    scrollToBottomOnInitialize?: boolean;
    scrollToBottomOnRunStart?: boolean;
    scrollToBottomOnThreadSwitch?: boolean;
  },
): JSX.Element => {
  const rest = omit(
    props,
    "ref",
    "autoScroll",
    "scrollToBottomOnInitialize",
    "scrollToBottomOnRunStart",
    "scrollToBottomOnThreadSwitch",
  );
  let div!: HTMLDivElement;
  const [isAtBottom, setIsAtBottom] = createSignal(true);
  const autoScroll = createThreadViewportAutoScroll({
    getOptions: () =>
      untrack(() => ({
        autoScroll: props.autoScroll ?? true,
        scrollToBottomOnInitialize: props.scrollToBottomOnInitialize ?? true,
        scrollToBottomOnRunStart: props.scrollToBottomOnRunStart ?? true,
        scrollToBottomOnThreadSwitch:
          props.scrollToBottomOnThreadSwitch ?? true,
      })),
    onAtBottomChange: setIsAtBottom,
  });

  let detach: (() => void) | undefined;
  onSettled(() => {
    detach = autoScroll.attach(div);
  });
  onCleanup(() => {
    detach?.();
    autoScroll.dispose();
  });

  const hasMessages = useAuiState((s) => s.thread.messages.length > 0);
  createEffect(
    () => [hasMessages(), props.scrollToBottomOnInitialize] as const,
    ([has]) => autoScroll.setHasMessages(has),
  );

  useAuiEvent("thread.runStart", () => autoScroll.runStarted());
  useAuiEvent("threads.selectionChanged", () => autoScroll.threadSwitched());

  return createComponent(ViewportContext, {
    value: {
      isAtBottom,
      scrollToBottom: (behavior: ScrollBehavior = "auto") =>
        autoScroll.scrollToBottom(behavior),
      registerContentInset: autoScroll.registerContentInset,
    },
    get children() {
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
    },
  });
};
