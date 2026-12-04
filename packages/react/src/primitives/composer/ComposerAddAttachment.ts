"use client";

import {
  type ActionButtonElement,
  type ActionButtonProps,
  createActionButton,
} from "../../utils/createActionButton";
import { useCallback, useInsertionEffect, useRef } from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import { openComposerFilePicker } from "@assistant-ui/core/internal";
import { useComposerAddAttachment as useComposerAddAttachmentBehavior } from "@assistant-ui/core/react";

const useComposerAddAttachment = ({
  multiple = true,
}: {
  /** allow selecting multiple files */
  multiple?: boolean | undefined;
} = {}) => {
  const { disabled, addAttachment } = useComposerAddAttachmentBehavior();
  const attachmentsSupported = useAuiState(
    (s) => s.thread.capabilities.attachments,
  );
  const aui = useAui();
  const scopeGenerationRef = useRef(0);

  useInsertionEffect(
    () => () => {
      scopeGenerationRef.current += 1;
    },
    [aui.composer, aui.optional.threadListItem],
  );

  const callback = useCallback(() => {
    openComposerFilePicker({
      accept: aui.composer.getState().attachmentAccept,
      multiple,
      getScopeGeneration: () => scopeGenerationRef.current,
      addAttachment,
    });
  }, [aui, multiple, addAttachment]);

  if (disabled || !attachmentsSupported) return null;
  return callback;
};

export namespace ComposerPrimitiveAddAttachment {
  export type Element = ActionButtonElement;
  export type Props = ActionButtonProps<typeof useComposerAddAttachment>;
}

export const ComposerPrimitiveAddAttachment = createActionButton(
  "ComposerPrimitive.AddAttachment",
  useComposerAddAttachment,
  ["multiple"],
);
