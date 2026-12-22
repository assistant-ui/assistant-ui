"use client";

import { Primitive } from "../../../utils/Primitive";
import {
  type ComponentRef,
  type ComponentPropsWithoutRef,
  forwardRef,
} from "react";
import { composeEventHandlers } from "radix-ui/internal";
import { useTriggerPopoverScopeContext } from "./TriggerPopover";
import { keepComposerFocus } from "./keepComposerFocus";

export namespace ComposerPrimitiveTriggerPopoverBack {
  export type Element = ComponentRef<typeof Primitive.button>;
  export type Props = ComponentPropsWithoutRef<typeof Primitive.button>;
}

/**
 * A button that navigates back from category items to the category list.
 * Only renders when a category is active (drill-down view).
 */
export const ComposerPrimitiveTriggerPopoverBack = forwardRef<
  ComposerPrimitiveTriggerPopoverBack.Element,
  ComposerPrimitiveTriggerPopoverBack.Props
>(({ onClick, onMouseDown, ...props }, forwardedRef) => {
  const { activeCategoryId, isSearchMode, goBack, open } =
    useTriggerPopoverScopeContext();

  if (!open || !activeCategoryId || isSearchMode) return null;

  return (
    <Primitive.button
      type="button"
      tabIndex={-1}
      {...props}
      ref={forwardedRef}
      onClick={composeEventHandlers(onClick, goBack)}
      onMouseDown={composeEventHandlers(onMouseDown, keepComposerFocus)}
    />
  );
});

ComposerPrimitiveTriggerPopoverBack.displayName =
  "ComposerPrimitive.TriggerPopoverBack";
