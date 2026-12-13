"use client";

import { forwardRef } from "react";
import { composeEventHandlers, useComposedRefs } from "radix-ui/internal";
import {
  type ActionButtonElement,
  type ActionButtonProps,
  createActionButton,
} from "../../utils/createActionButton";
import { useBranchPickerNext as useBranchPickerNextBehavior } from "@assistant-ui/core/react";
import { useBranchPickerFocus } from "./useBranchPickerFocus";

const useBranchPickerNext = () => {
  const { disabled, next } = useBranchPickerNextBehavior();
  if (disabled) return null;
  return next;
};

export namespace BranchPickerPrimitiveNext {
  export type Element = ActionButtonElement;
  /**
   * Props for the BranchPickerPrimitive.Next component.
   * Inherits all button element props and action button functionality.
   */
  export type Props = ActionButtonProps<typeof useBranchPickerNext>;
}

const BranchPickerNextButton = createActionButton(
  "BranchPickerPrimitive.Next",
  useBranchPickerNext,
);

/**
 * A button component that navigates to the next branch in the message tree.
 *
 * This component automatically handles switching to the next available branch
 * and is disabled when there are no more branches to navigate to.
 * Keyboard or assistive-technology activation moves focus to the same control
 * in the message that replaces this one, or to Previous when this control is
 * disabled there. Pointer activation preserves the existing focus behavior.
 *
 * @example
 * ```tsx
 * <BranchPickerPrimitive.Next>
 *   Next →
 * </BranchPickerPrimitive.Next>
 * ```
 */
export const BranchPickerPrimitiveNext = forwardRef<
  BranchPickerPrimitiveNext.Element,
  BranchPickerPrimitiveNext.Props
>(({ onClick, ...props }, forwardedRef) => {
  const focus = useBranchPickerFocus("next");
  const ref = useComposedRefs(forwardedRef, focus.ref);

  return (
    <BranchPickerNextButton
      {...props}
      ref={ref}
      onClick={composeEventHandlers(onClick, focus.onClick)}
    />
  );
});

BranchPickerPrimitiveNext.displayName = "BranchPickerPrimitive.Next";
