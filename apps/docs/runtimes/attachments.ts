"use client";

import {
  type AssistantCloud,
  type AttachmentAdapter,
  CloudFileAttachmentAdapter,
  CompositeAttachmentAdapter,
  SimpleTextAttachmentAdapter,
  useAui,
  useAuiEvent,
} from "@assistant-ui/react";
import { toast } from "sonner";
import {
  PDF_TYPE,
  chatFileTypes,
  unsupportedChatFileMessage,
} from "@/lib/chat-attachments";

// The text travels in the message, whose serialized size the route caps.
const MAX_TEXT_CHARS = 10_000;

class TextFileAttachmentAdapter extends SimpleTextAttachmentAdapter {
  constructor() {
    super();
    // Some systems report these files with no type, or .csv as Excel's.
    this.accept += ",.txt,.md,.csv,.json";
  }

  override async add(state: { file: File }) {
    if (
      state.file.size > MAX_TEXT_CHARS * 4 ||
      JSON.stringify(await state.file.text()).length > MAX_TEXT_CHARS
    ) {
      throw new Error(
        "This text file is too long for one message. Attach one of up to 10,000 characters.",
      );
    }
    return super.add(state);
  }
}

/**
 * Uploads the files the chat models read and puts text files in the message.
 * Without a cloud there is nowhere to upload to, so it takes text files only.
 */
export function createChatAttachmentAdapter(
  cloud: AssistantCloud | undefined,
  getModelId: () => string | undefined,
): AttachmentAdapter {
  const adapters: AttachmentAdapter[] = [new TextFileAttachmentAdapter()];
  if (cloud) {
    const files = new CloudFileAttachmentAdapter(cloud);
    files.accept = chatFileTypes().join(",");
    adapters.unshift(files);
  }
  const all = new CompositeAttachmentAdapter(adapters);
  return {
    accept: all.accept,
    add({ file }) {
      // The composer reads `accept` before a model switch reaches it, so a type
      // only some models read is refused here.
      const modelId = getModelId();
      if (
        file.type.toLowerCase().startsWith(PDF_TYPE) &&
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
  unsupported,
}: {
  unsupported?: string;
}) {
  const aui = useAui();
  useAuiEvent(
    { scope: "*", event: "composer.attachmentAddError" },
    ({ reason, message, attachmentId }) => {
      // A failed upload shows its error on the attachment itself.
      if (attachmentId !== undefined) return;
      toast.error(
        reason === "not-accepted"
          ? (unsupported ??
              unsupportedChatFileMessage(
                undefined,
                aui.thread.getModelContext()?.config?.modelName,
              ))
          : message,
        { id: "attachment-error" },
      );
    },
  );
  return null;
}
