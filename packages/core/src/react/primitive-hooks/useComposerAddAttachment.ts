import { useCallback } from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import { composerAddAttachmentDisabled } from "../../store/primitive-predicates";
import type { CreateAttachment } from "../../types/attachment";

export const useComposerAddAttachment = () => {
  const aui = useAui();
  const disabled = useAuiState(composerAddAttachmentDisabled);

  const addAttachment = useCallback(
    (file: File | CreateAttachment) => {
      return aui.composer.addAttachment(file);
    },
    [aui],
  );

  return { addAttachment, disabled };
};
