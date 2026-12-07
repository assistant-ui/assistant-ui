import { useCallback, useEffect, useInsertionEffect, useRef } from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import { createCopyFeedbackSession } from "../../store/copy-feedback-session";
import { actionBarCopyDisabled } from "../../store/primitive-predicates";

export type UseActionBarCopyOptions = {
  copiedDuration?: number | undefined;
  copyToClipboard?: ((text: string) => void | Promise<void>) | undefined;
};

export const useActionBarCopy = ({
  copiedDuration,
  copyToClipboard,
}: UseActionBarCopyOptions = {}) => {
  const aui = useAui();
  const disabled = useAuiState(actionBarCopyDisabled);
  const messageId = useAuiState((s) => s.message.id);
  const isCopied = useAuiState((s) => s.message.isCopied);
  const isEditing = useAuiState((s) => s.composer.isEditing);
  const composerValue = useAuiState((s) => s.composer.text);
  const session = useRef<
    ReturnType<typeof createCopyFeedbackSession> | undefined
  >(undefined);
  const committedMessageIdRef = useRef(messageId);

  useInsertionEffect(() => {
    committedMessageIdRef.current = messageId;
  }, [messageId]);

  useEffect(
    () => () => {
      session.current?.dispose();
      session.current = undefined;
    },
    [aui.message, messageId],
  );

  const copy = useCallback(() => {
    if (!copyToClipboard) return;

    session.current ??= createCopyFeedbackSession(
      () => committedMessageIdRef.current,
    );
    session.current.copy({
      message: aui.message,
      messageId,
      composer: { isEditing, text: composerValue },
      copiedDuration,
      copyToClipboard,
    });
  }, [
    aui,
    messageId,
    isEditing,
    composerValue,
    copiedDuration,
    copyToClipboard,
  ]);

  return { copy, disabled: disabled || !copyToClipboard, isCopied };
};
