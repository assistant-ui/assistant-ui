import { liftNonTextParts } from "../../adapters/attachment";
import type { Attachment } from "../../types/attachment";
import type { ThreadMessage } from "../../types/message";
import type { QuoteInfo } from "../../types/quote";
import { getThreadMessageText } from "../../utils/text";

export const getComposerEditDraft = (
  message: ThreadMessage,
  attachments: readonly Attachment[] = message.attachments ?? [],
) => ({
  text: getThreadMessageText(message),
  role: message.role,
  quote: message.metadata.custom.quote as QuoteInfo | undefined,
  attachments:
    message.role === "user"
      ? [...attachments, ...liftNonTextParts(message.content)]
      : attachments,
  nonTextPassthrough:
    message.role === "user"
      ? []
      : message.content.filter((part) => part.type !== "text"),
});
