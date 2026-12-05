"use client";

import {
  forwardRef,
  useMemo,
  useEffect,
  useState,
  type ReactElement,
  isValidElement,
} from "react";

import { composeEventHandlers } from "radix-ui/internal";
import { Slot } from "radix-ui";
import type React from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import { createComposerFileDragSession } from "@assistant-ui/core/internal";
import { renderSlot } from "../../utils/Primitive";

export namespace ComposerPrimitiveAttachmentDropzone {
  export type Element = HTMLDivElement;
  export type Props = React.HTMLAttributes<HTMLDivElement> & {
    asChild?: boolean | undefined;
    render?: ReactElement | undefined;
    disabled?: boolean | undefined;
  };
}

export const ComposerPrimitiveAttachmentDropzone = forwardRef<
  HTMLDivElement,
  ComposerPrimitiveAttachmentDropzone.Props
>(({ disabled, asChild = false, render, children, ...rest }, ref) => {
  const [isDragging, setIsDragging] = useState(false);
  const aui = useAui();
  const disabledByThread = useAuiState((s) => s.thread.isDisabled);
  const isDisabled = disabled || disabledByThread;

  useEffect(() => {
    if (!isDisabled) return;
    // Disabled handlers cannot clear the latch, so reset it when the enabled period ends.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsDragging(false);
  }, [isDisabled]);

  const session = useMemo(
    () =>
      createComposerFileDragSession({
        canAttach: () =>
          !isDisabled && aui.thread.getState().capabilities.attachments,
        addAttachment: (file) => aui.composer.addAttachment(file),
        setDragging: setIsDragging,
        endOnNonFileDrag: true,
      }),
    [isDisabled, aui],
  );

  const mergedProps = {
    ...(isDragging && !isDisabled ? { "data-dragging": "true" } : null),
    ...rest,
    onDragEnterCapture: composeEventHandlers(
      rest.onDragEnterCapture,
      session.over,
    ),
    onDragOverCapture: composeEventHandlers(
      rest.onDragOverCapture,
      session.over,
    ),
    onDragLeaveCapture: composeEventHandlers(
      rest.onDragLeaveCapture,
      (event) => {
        if (isDisabled) return;
        event.preventDefault();
        session.leave(event);
      },
    ),
    onDropCapture: composeEventHandlers(rest.onDropCapture, session.drop),
    ref,
  };

  if (render && isValidElement(render)) {
    return renderSlot(render, children, mergedProps);
  }

  const Comp = asChild ? Slot.Root : "div";
  return <Comp {...mergedProps}>{children}</Comp>;
});

ComposerPrimitiveAttachmentDropzone.displayName =
  "ComposerPrimitive.AttachmentDropzone";
