import type {
  AttachmentAddErrorReason,
  ComposerTextOrigin,
} from "../interfaces/composer-runtime-core";

export const composerEventContext = (threadId: string, messageId?: string) => ({
  threadId,
  ...(messageId !== undefined && { messageId }),
});

export const composerSendPayload = (
  chars: number,
  attachments: number,
  suggestion = false,
) => ({ chars, attachments, ...(suggestion && { suggestion: true }) });

export const composerTextChangePayload = (
  text: string,
  origin: ComposerTextOrigin,
) => ({
  text,
  origin,
});

export const attachmentAddPayload = (contentType?: string) =>
  contentType ? { contentType } : {};

export const attachmentAddErrorPayload = (
  reason: AttachmentAddErrorReason,
  message: string,
  attachmentId?: string,
  contentType?: string,
) => ({
  ...(attachmentId !== undefined && { attachmentId }),
  reason,
  message,
  ...attachmentAddPayload(contentType),
});
