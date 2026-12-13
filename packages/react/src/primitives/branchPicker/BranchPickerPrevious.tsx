"use client";

import { forwardRef } from "react";
import { composeEventHandlers, useComposedRefs } from "radix-ui/internal";
import {
  type ActionButtonElement,
  type ActionButtonProps,
  createActionButton,
} from "../../utils/createActionButton";
import { useBranchPickerPrevious as useBranchPickerPreviousBehavior } from "@assistant-ui/core/react";
import { useBranchPickerFocus } from "./useBranchPickerFocus";

const useBranchPickerPrevious = () => {
  const { disabled, previous } = useBranchPickerPreviousBehavior();
  if (disabled) return null;
  return previous;
};

export namespace BranchPickerPrimitivePrevious {
  export type Element = ActionButtonElement;
  /**
   * Props for the BranchPickerPrimitive.Previous component.
   * Inherits all button element props and action button functionality.
   */
  export type Props = ActionButtonProps<typeof useBranchPickerPrevious>;
}

const BranchPickerPreviousButton = createActionButton(
  "BranchPickerPrimitive.Previous",
  useBranchPickerPrevious,
);

/**
 * A button component that navigates to the previous branch in the message tree.
 *
 * This component automatically handles switching to the previous available branch
 * and is disabled when there are no previous branches to navigate to.
 * Keyboard or assistive-technology activation moves focus to the same control
 * in the message that replaces this one, or to Next when this control is
 * disabled there. Pointer activation preserves the existing focus behavior.
 *
 * @example
 * ```tsx
 * <BranchPickerPrimitive.Previous>
 *   ← Previous
 * </BranchPickerPrimitive.Previous>
 * ```
 */
export const BranchPickerPrimitivePrevious = forwardRef<
  BranchPickerPrimitivePrevious.Element,
  BranchPickerPrimitivePrevious.Props
>(({ onClick, ...props }, forwardedRef) => {
  const focus = useBranchPickerFocus("previous");
  const ref = useComposedRefs(forwardedRef, focus.ref);

  return (
    <BranchPickerPreviousButton
      {...props}
      ref={ref}
      onClick={composeEventHandlers(onClick, focus.onClick)}
    />
  );
});

BranchPickerPrimitivePrevious.displayName = "BranchPickerPrimitive.Previous";
