"use client";

import {
  type AssistantCloud,
  type AttachmentAdapter,
  CloudFileAttachmentAdapter,
  CompositeAttachmentAdapter,
  SimpleTextAttachmentAdapter,
  useAuiEvent,
} from "@assistant-ui/react";
import { toast } from "sonner";
import {
  PDF_TYPE,
  chatFileTypes,
  unsupportedChatFileMessage,
} from "@/lib/chat-attachments";

// The text travels in the message, whose size the route caps.
const MAX_TEXT_FILE_BYTES = 10_000;

class TextFileAttachmentAdapter extends SimpleTextAttachmentAdapter {
  constructor() {
    super();
    // Some systems report these files with no type, or .csv as Excel's.
    this.accept += ",.txt,.md,.csv,.json";
  }

  override async add(state: { file: File }) {
    if (state.file.size > MAX_TEXT_FILE_BYTES) {
      throw new Error("A text file can be up to 10 KB.");
    }
    return super.add(state);
  }
}

/** Uploads the files the chat models read and puts text files in the message. */
export function createChatAttachmentAdapter(
  cloud: AssistantCloud,
  getModelId: () => string | undefined,
): AttachmentAdapter {
  const files = new CloudFileAttachmentAdapter(cloud);
  files.accept = chatFileTypes().join(",");
  const all = new CompositeAttachmentAdapter([
    files,
    new TextFileAttachmentAdapter(),
  ]);
  return {
    accept: all.accept,
    add({ file }) {
      // The composer reads `accept` before a model switch reaches it, so a type
      // only some models read is refused here.
      const modelId = getModelId();
      if (
        file.type === PDF_TYPE &&
        !chatFileTypes(modelId).includes(PDF_TYPE)
      ) {
        throw new Error(unsupportedChatFileMessage(PDF_TYPE, modelId));
      }
      return all.add({ file });
    },
    send: (attachment, options) => all.send(attachment, options),
    remove: (attachment) => all.remove(attachment),
  };
}

/** Tells the visitor why a picked, pasted or dropped file was not attached. */
export function AttachmentErrorToast({
  unsupported = unsupportedChatFileMessage(),
}: {
  unsupported?: string;
}) {
  useAuiEvent(
    { scope: "*", event: "composer.attachmentAddError" },
    ({ reason, message, attachmentId }) => {
      // A failed upload shows its error on the attachment itself.
      if (attachmentId !== undefined) return;
      toast.error(reason === "not-accepted" ? unsupported : message, {
        id: "attachment-error",
      });
    },
  );
  return null;
}
