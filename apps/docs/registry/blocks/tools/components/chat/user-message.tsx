"use client";

import { MessagePrimitive, useAui, useAuiState } from "@assistant-ui/react";
import { QuoteIcon } from "lucide-react";
import { useState } from "react";
import { EditMessage } from "@/components/assistant-ui/elements/edit-message";
import {
  MessageAttachments,
  type MessageAttachmentItem,
} from "@/components/assistant-ui/elements/message-attachment";
import { field } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { Branches } from "./branches";

/** A text file's contents travel inside the message; the bubble shows only what was typed. */
const withoutFiles = (text: string) =>
  text.replace(/<attachment[\s\S]*?<\/attachment>/g, "").trim();

export function UserMessage() {
  const aui = useAui();
  const id = useAuiState((s) => s.message.id);
  const text = useAuiState((s) =>
    withoutFiles(
      s.message.content
        .map((part) => (part.type === "text" ? part.text : ""))
        .join("\n"),
    ),
  );
  const quote = useAuiState(
    (s) =>
      (s.message.metadata.custom?.["quote"] as { text?: string } | undefined)
        ?.text ?? "",
  );
  const later = useAuiState((s) => {
    const index = s.thread.messages.findIndex(
      (message) => message.id === s.message.id,
    );
    return index === -1 ? 0 : s.thread.messages.length - index - 1;
  });
  const running = useAuiState((s) => s.thread.isRunning);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <MessagePrimitive.Root
      data-message-id={id}
      className="flex scroll-mt-16 flex-col items-end gap-2"
    >
      <SentFiles />
      {quote && (
        <div
          className={cn(
            field,
            "text-muted-foreground flex max-w-md items-start gap-2 rounded-[14px] px-3 py-2 text-xs",
          )}
        >
          <QuoteIcon className="mt-0.5 size-3.5 shrink-0" />
          <span className="line-clamp-2">{quote}</span>
        </div>
      )}
      {text && (
        <EditMessage
          className={editing ? "max-w-xl" : "max-w-[85%]"}
          value={editing ? draft : text}
          discardedReplies={later}
          editing={editing}
          {...(running
            ? {}
            : {
                onStartEdit: () => {
                  setDraft(text);
                  setEditing(true);
                },
              })}
          onValueChange={setDraft}
          onCancel={() => setEditing(false)}
          onSave={() => {
            const composer = aui.message().composer();
            composer.beginEdit();
            composer.setText(draft);
            composer.send();
            setEditing(false);
          }}
        />
      )}
      <Branches />
    </MessagePrimitive.Root>
  );
}

/** Bytes in a data URL, from its base64 length. */
const dataSize = (url: string) => {
  const comma = url.indexOf(",");
  return comma === -1 ? 0 : Math.round(((url.length - comma - 1) * 3) / 4);
};

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Pictures and files sent with the message; text files ride inside the text. */
function SentFiles() {
  const files = useAuiState((s) => {
    const list: string[] = [];
    for (const attachment of s.message.attachments ?? []) {
      const part = attachment.content?.[0];
      const url =
        part?.type === "image"
          ? part.image
          : part?.type === "file"
            ? part.data
            : "";
      list.push(
        [attachment.id, attachment.type, attachment.name, url ?? ""].join("\t"),
      );
    }
    for (const part of s.message.content) {
      if (part.type !== "text") continue;
      for (const [, name = "", body = ""] of part.text.matchAll(
        /<attachment name=([^>]+)>([\s\S]*?)<\/attachment>/g,
      ))
        list.push(
          [
            `text-${name}`,
            "text",
            name.replace(/^"|"$/g, ""),
            String(body.length),
          ].join("\t"),
        );
    }
    return list.join("\n");
  });
  if (!files) return null;
  const items: MessageAttachmentItem[] = files.split("\n").map((line) => {
    const [id = "", type = "", name = "", value = ""] = line.split("\t");
    if (type === "image")
      return {
        id,
        name,
        size: formatSize(dataSize(value)),
        kind: "image",
        swatch: `url("${value}")`,
      };
    if (type === "text")
      return { id, name, size: formatSize(Number(value)), kind: "document" };
    return { id, name, size: formatSize(dataSize(value)), kind: "file" };
  });
  return <MessageAttachments className="max-w-xs" attachments={items} />;
}
