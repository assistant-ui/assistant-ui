"use client";

import {
  type ActionButtonElement,
  type ActionButtonProps,
  createActionButton,
} from "../../utils/createActionButton";
import { forwardRef, useRef, type MouseEvent } from "react";
import { useComposedRefs } from "radix-ui/internal";
import { useComposerCancel as useComposerCancelBehavior } from "@assistant-ui/core/react";
import { useIsomorphicLayoutEffect } from "../../utils/useIsomorphicLayoutEffect";
import { useComposerCancelWithFocus } from "./useComposerCancelWithFocus";
import { COMPOSER_INPUT_SELECTOR } from "./composerInputSelector";

const COMPOSER_SELECTOR = "[data-aui-composer-type]";

const useComposerCancel = () => {
  const { disabled, cancel } = useComposerCancelBehavior();
  const cancelWithFocus = useComposerCancelWithFocus(cancel);
  if (disabled) return null;
  return (event: MouseEvent<HTMLButtonElement>) =>
    cancelWithFocus(event.detail === 0 ? event.currentTarget : null);
};

const ComposerCancelButton = createActionButton(
  "ComposerPrimitive.Cancel",
  useComposerCancel,
);

export namespace ComposerPrimitiveCancel {
  export type Element = ActionButtonElement;
  /**
   * Props for the ComposerPrimitive.Cancel component.
   * Inherits all button element props and action button functionality.
   */
  export type Props = ActionButtonProps<typeof useComposerCancel>;
}

/**
 * A button component that cancels the current message composition.
 *
 * This component automatically handles the cancel functionality and is disabled
 * when canceling is not available.
 * Keyboard or assistive-technology activation after editing returns focus to the
 * main thread composer when available, unless a handler has moved focus elsewhere.
 * Pointer activation preserves the existing focus behavior.
 * If the button is removed while it has keyboard focus, such as a stop button
 * replaced by a send button when the run ends, focus moves to its composer's
 * input instead of the document body.
 *
 * @example
 * ```tsx
 * <ComposerPrimitive.Cancel>
 *   Cancel
 * </ComposerPrimitive.Cancel>
 * ```
 */
export const ComposerPrimitiveCancel = forwardRef<
  ComposerPrimitiveCancel.Element,
  ComposerPrimitiveCancel.Props
>((props, forwardedRef) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const ref = useComposedRefs(forwardedRef, buttonRef);

  // Layout cleanup runs before React detaches the button, so focus is still on it.
  useIsomorphicLayoutEffect(() => {
    const button = buttonRef.current;
    if (!button) return;
    return () => {
      const doc = button.ownerDocument;
      if (doc.activeElement !== button || !button.matches(":focus-visible"))
        return;
      const input = button
        .closest(COMPOSER_SELECTOR)
        ?.querySelector<HTMLElement>(COMPOSER_INPUT_SELECTOR);
      if (!input) return;
      queueMicrotask(() => {
        const active = doc.activeElement;
        if (active && active !== doc.body) return;
        if (!input.isConnected || input.closest("[hidden], [inert]")) return;
        input.focus({ preventScroll: true });
      });
    };
  }, []);

  return <ComposerCancelButton {...props} ref={ref} />;
});

ComposerPrimitiveCancel.displayName = "ComposerPrimitive.Cancel";
