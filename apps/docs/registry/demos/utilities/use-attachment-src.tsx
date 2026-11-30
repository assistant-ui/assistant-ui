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
import { FileTextIcon, PlusIcon, XIcon } from "lucide-react";
import { useEffect, useId } from "react";
import { useAttachmentSrc } from "@/hooks/use-attachment-src";
import {
  field,
  fieldInteractive,
  ghostButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const bars = (accent: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#ecebe6"/><rect x="16" y="52" width="12" height="28" rx="2" fill="#8e8c84"/><rect x="34" y="36" width="12" height="44" rx="2" fill="#8e8c84"/><rect x="52" y="44" width="12" height="36" rx="2" fill="#8e8c84"/><rect x="70" y="22" width="12" height="58" rx="2" fill="${accent}"/></svg>`;

const SENT_IMAGE = `data:image/svg+xml;base64,${btoa(bars("#3f3e3a"))}`;

const SEED_FILES = [
  {
    name: "signups-by-week.svg",
    type: "image/svg+xml",
    body: bars("#5b5a55"),
  },
  { name: "notes.txt", type: "text/plain", body: "Ship on Friday." },
];

const INITIAL: ThreadMessageLike[] = [
  {
    id: "u1",
    role: "user",
    content: "Last week's chart.",
    createdAt: new Date("2026-03-02T09:00:00Z"),
    attachments: [
      {
        id: "chart-last-week",
        type: "image",
        name: "signups-last-week.svg",
        contentType: "image/svg+xml",
        status: { type: "complete" },
        content: [{ type: "image", image: SENT_IMAGE }],
      },
    ],
  },
];

const attachments: AttachmentAdapter = {
  accept: "*",
  async add({ file }) {
    return {
      id: `${file.name}-${file.lastModified}`,
      type: file.type.startsWith("image/") ? "image" : "document",
      name: file.name,
      contentType: file.type,
      file,
      status: { type: "requires-action", reason: "composer-send" },
    };
  },
  async remove() {},
  async send(attachment) {
    return { ...attachment, status: { type: "complete" }, content: [] };
  },
};

const model: ChatModelAdapter = {
  async run() {
    return { content: [{ type: "text", text: "" }] };
  },
};

function SeedComposer() {
  const aui = useAui();
  const loading = useAuiState((s) => s.thread.isLoading);
  useEffect(() => {
    if (loading) return;
    for (const seed of SEED_FILES) {
      const file = new File([seed.body], seed.name, {
        type: seed.type,
        lastModified: 0,
      });
      aui.composer().addAttachment(file).catch(console.error);
    }
    return () => {
      aui.composer().clearAttachments().catch(console.error);
    };
  }, [aui, loading]);
  return null;
}

function shorten(src: string) {
  return src.length > 30 ? `${src.slice(0, 30)}…` : src;
}

function AttachmentTile({ removable }: { removable?: boolean }) {
  const src = useAttachmentSrc();
  const name = useAuiState((s) => s.attachment.name);
  const from = useAuiState((s) =>
    s.attachment.type !== "image"
      ? "not an image"
      : s.attachment.file
        ? "from its File"
        : "from its content",
  );

  return (
    <AttachmentPrimitive.Root className="flex min-w-0 items-center gap-3 py-2">
      <span
        className={cn(
          field,
          "flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl",
        )}
      >
        {src ? (
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <FileTextIcon
            aria-hidden
            className="text-muted-foreground size-4 stroke-[1.5]"
          />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[13.5px] font-medium">{name}</span>
        <span className={cn(mono, "text-muted-foreground truncate")}>
          {src ? shorten(src) : "undefined"}
        </span>
        <span className="text-muted-foreground text-xs">{from}</span>
      </span>
      {removable && (
        <AttachmentPrimitive.Remove
          aria-label={`Remove ${name}`}
          className={cn(ghostButton, "size-7 shrink-0")}
        >
          <XIcon aria-hidden className="size-3.5" />
        </AttachmentPrimitive.Remove>
      )}
    </AttachmentPrimitive.Root>
  );
}

export function UseAttachmentSrcDemo() {
  const id = useId();
  const runtime = useLocalRuntime(model, {
    initialMessages: INITIAL,
    adapters: { attachments },
  });

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SeedComposer />
      <div className="flex w-full max-w-xl flex-col gap-4">
        <section
          aria-labelledby={`${id}-sent`}
          className={cn(paper, "flex flex-col rounded-[20px] px-4 py-3")}
        >
          <h3 id={`${id}-sent`} className="text-muted-foreground text-xs">
            In a sent message
          </h3>
          <ThreadPrimitive.Messages>
            {({ message }) =>
              message.role === "user" ? (
                <MessagePrimitive.Attachments>
                  {() => <AttachmentTile />}
                </MessagePrimitive.Attachments>
              ) : null
            }
          </ThreadPrimitive.Messages>
        </section>

        <ComposerPrimitive.Root
          aria-labelledby={`${id}-composer`}
          onSubmit={(event) => event.preventDefault()}
          className={cn(paper, "flex flex-col rounded-[20px] px-4 py-3")}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 id={`${id}-composer`} className="text-muted-foreground text-xs">
              In the composer
            </h3>
            <ComposerPrimitive.AddAttachment
              className={cn(
                fieldInteractive,
                "focus-visible:ring-foreground/20 flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs outline-none focus-visible:ring-1",
              )}
            >
              <PlusIcon aria-hidden className="size-3.5" />
              Add a file
            </ComposerPrimitive.AddAttachment>
          </div>
          <ComposerPrimitive.Attachments>
            {() => <AttachmentTile removable />}
          </ComposerPrimitive.Attachments>
        </ComposerPrimitive.Root>
      </div>
    </AssistantRuntimeProvider>
  );
}
