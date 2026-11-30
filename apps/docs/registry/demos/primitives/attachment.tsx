"use client";

import {
  AssistantRuntimeProvider,
  AttachmentPrimitive,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
  type AttachmentAdapter,
  type ChatModelAdapter,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import { ArrowUpIcon, PaperclipIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import {
  field,
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const CHART_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#ecebe6"/><rect x="16" y="52" width="12" height="28" rx="2" fill="#8e8c84"/><rect x="34" y="36" width="12" height="44" rx="2" fill="#8e8c84"/><rect x="52" y="44" width="12" height="36" rx="2" fill="#8e8c84"/><rect x="70" y="22" width="12" height="58" rx="2" fill="#3f3e3a"/></svg>`;

const SEED_FILES = [
  { name: "signups-by-week.svg", type: "image/svg+xml", body: CHART_SVG },
  {
    name: "release-notes.md",
    type: "text/markdown",
    body: "# 4.2\n- Faster search\n",
  },
];

const INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Here is last month's invoice.",
    createdAt: new Date("2026-03-02T09:00:00Z"),
    attachments: [
      {
        id: "invoice-0412",
        type: "document",
        name: "invoice-0412.pdf",
        contentType: "application/pdf",
        status: { type: "complete" },
        content: [],
      },
    ],
  },
  {
    id: "a1",
    role: "assistant",
    content: "Got it. The invoice totals $1,240 across three seats.",
    createdAt: new Date("2026-03-02T09:00:03Z"),
  },
];

const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

function createAttachmentAdapter(): AttachmentAdapter {
  let count = 0;
  return {
    accept: "*",
    async add({ file }) {
      count += 1;
      const isImage = file.type.startsWith("image/");
      return {
        id: `file-${count}`,
        type: isImage ? "image" : "document",
        name: file.name,
        contentType: file.type,
        file,
        content: isImage
          ? [{ type: "image", image: await readAsDataUrl(file) }]
          : [],
        status: { type: "requires-action", reason: "composer-send" },
      };
    },
    async remove() {},
    async send(attachment) {
      return {
        ...attachment,
        status: { type: "complete" },
        content: attachment.content ?? [],
      };
    },
  };
}

const model: ChatModelAdapter = {
  async run({ messages }) {
    const files = messages.at(-1)?.attachments ?? [];
    const names = files.map((file) => file.name).join(" and ");
    return {
      content: [
        {
          type: "text",
          text: files.length
            ? `Received ${names}.`
            : "No files came with that message.",
        },
      ],
    };
  },
};

function SeedComposer() {
  const aui = useAui();
  const loading = useAuiState((s) => s.thread.isLoading);
  useEffect(() => {
    if (loading) return;
    for (const seed of SEED_FILES) {
      const file = new File([seed.body], seed.name, { type: seed.type });
      aui.composer().addAttachment(file).catch(console.error);
    }
    return () => {
      aui.composer().clearAttachments().catch(console.error);
    };
  }, [aui, loading]);
  return null;
}

function Thumb() {
  const image = useAuiState(
    (s) => s.attachment.content?.find((part) => part.type === "image")?.image,
  );
  return (
    <AttachmentPrimitive.unstable_Thumb
      aria-hidden
      className={cn(
        mono,
        field,
        "text-muted-foreground flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg",
      )}
    >
      {image ? (
        <img src={image} alt="" className="size-full object-cover" />
      ) : undefined}
    </AttachmentPrimitive.unstable_Thumb>
  );
}

function ComposerAttachment() {
  return (
    <AttachmentPrimitive.Root className="bg-background dark:bg-foreground/[0.06] border-border/60 relative flex max-w-48 items-center gap-2 rounded-xl border py-1 ps-1 pe-2">
      <Thumb />
      <span className="min-w-0 flex-1 truncate text-xs">
        <AttachmentPrimitive.Name />
      </span>
      <AttachmentPrimitive.Remove
        aria-label="Remove file"
        className={cn(ghostButton, "size-6 shrink-0 [&_svg]:size-3")}
      >
        <XIcon aria-hidden />
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
}

function MessageAttachment() {
  return (
    <AttachmentPrimitive.Root
      className={cn(
        field,
        "flex max-w-48 items-center gap-2 rounded-xl p-1 pe-2.5",
      )}
    >
      <Thumb />
      <span className="min-w-0 truncate text-xs">
        <AttachmentPrimitive.Name />
      </span>
    </AttachmentPrimitive.Root>
  );
}

export function AttachmentPrimitiveDemo() {
  const [attachments] = useState(createAttachmentAdapter);
  const runtime = useLocalRuntime(model, {
    initialMessages: INITIAL,
    adapters: { attachments },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SeedComposer />
      <ThreadPrimitive.Root
        className={cn(
          paper,
          "flex h-[420px] w-full max-w-xl flex-col rounded-[20px]",
        )}
      >
        <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4">
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? (
                <MessagePrimitive.Root className="flex flex-col items-end gap-1.5">
                  <div
                    role="list"
                    aria-label="Sent files"
                    className="flex flex-wrap justify-end gap-1.5 empty:hidden"
                  >
                    <MessagePrimitive.Attachments>
                      {() => (
                        <div role="listitem">
                          <MessageAttachment />
                        </div>
                      )}
                    </MessagePrimitive.Attachments>
                  </div>
                  <div
                    className={cn(
                      field,
                      "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed empty:hidden",
                    )}
                  >
                    <MessagePrimitive.Parts />
                  </div>
                </MessagePrimitive.Root>
              ) : (
                <MessagePrimitive.Root className="text-[13.5px] leading-relaxed">
                  <MessagePrimitive.Parts />
                </MessagePrimitive.Root>
              )
            }
          </ThreadPrimitive.Messages>
          <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto pt-2 pb-4">
            <ComposerPrimitive.Root
              className={cn(field, "flex flex-col gap-2 rounded-2xl p-2")}
            >
              <div
                role="list"
                aria-label="Files to send"
                className="flex flex-wrap gap-1.5 empty:hidden"
              >
                <ComposerPrimitive.Attachments>
                  {() => (
                    <div role="listitem">
                      <ComposerAttachment />
                    </div>
                  )}
                </ComposerPrimitive.Attachments>
              </div>
              <div className="flex items-end gap-1.5">
                <ComposerPrimitive.AddAttachment
                  multiple
                  aria-label="Add files"
                  className={cn(ghostButton, "size-8 shrink-0 [&_svg]:size-4")}
                >
                  <PaperclipIcon aria-hidden />
                </ComposerPrimitive.AddAttachment>
                <ComposerPrimitive.Input
                  rows={1}
                  aria-label="Message"
                  placeholder="Add a note"
                  className="placeholder:text-muted-foreground max-h-24 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-[13.5px] outline-none"
                />
                <ComposerPrimitive.Send
                  aria-label="Send"
                  className={cn(
                    inkButton,
                    "flex size-8 shrink-0 items-center justify-center rounded-full disabled:opacity-30",
                  )}
                >
                  <ArrowUpIcon aria-hidden className="size-4" />
                </ComposerPrimitive.Send>
              </div>
            </ComposerPrimitive.Root>
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      </ThreadPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}
