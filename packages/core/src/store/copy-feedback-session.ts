import type { ComposerState } from "./scopes/composer";
import type { MessageMethods } from "./scopes/message";

export const defaultCopyToClipboard = (text: string) => {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    return Promise.reject(new Error("Clipboard API is unavailable"));
  }
  return navigator.clipboard.writeText(text);
};

type CopyOptions = {
  message: Pick<MessageMethods, "getCopyText" | "setIsCopied">;
  messageId?: string;
  composer: Pick<ComposerState, "isEditing" | "text">;
  copyToClipboard: (text: string) => void | Promise<void>;
  copiedDuration?: number | undefined;
};

export const createCopyFeedbackSession = (
  getMessageId: () => string,
  batch: (update: () => void) => void = (update) => update(),
) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let feedbackTarget: MessageMethods["setIsCopied"] | undefined;
  let disposed = false;
  let latestRequest = 0;
  let latestSuccessfulRequest = 0;

  const clearFeedback = () => {
    const target = feedbackTarget;
    feedbackTarget = undefined;
    batch(() => target?.(false));
  };

  const copy = (options: CopyOptions) => {
    const { composer, message, copyToClipboard } = options;
    const text = composer.isEditing ? composer.text : message.getCopyText();
    if (!text) return;
    const messageId = options.messageId ?? getMessageId();
    const setIsCopied = message.setIsCopied;
    const request = ++latestRequest;

    // WebKit requires the clipboard write to start inside the user gesture.
    let write: void | Promise<void>;
    try {
      write = copyToClipboard(text);
    } catch {
      return;
    }

    Promise.resolve(write).then(
      () => {
        if (
          disposed ||
          request < latestSuccessfulRequest ||
          getMessageId() !== messageId
        )
          return;
        latestSuccessfulRequest = request;
        clearTimeout(timer);
        batch(() => {
          if (feedbackTarget !== setIsCopied) feedbackTarget?.(false);
          feedbackTarget = setIsCopied;
          setIsCopied(true);
        });
        if (!disposed)
          timer = setTimeout(clearFeedback, options.copiedDuration ?? 3000);
      },
      () => {},
    );
  };

  const dispose = () => {
    disposed = true;
    clearTimeout(timer);
    clearFeedback();
  };

  return { copy, dispose };
};
