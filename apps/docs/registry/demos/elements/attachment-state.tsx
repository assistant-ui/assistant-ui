"use client";

import {
  AssistantRuntimeProvider,
  ComposerPrimitive,
  useAui,
  useAuiState,
  useLocalRuntime,
  type AttachmentAdapter,
  type ChatModelAdapter,
  type PendingAttachment,
} from "@assistant-ui/react";
import { FileTextIcon } from "lucide-react";
import { useEffect } from "react";
import { useAttachmentState } from "@/components/assistant-ui/elements/attachment-state";
import {
  field,
  mono,
  paper,
  ShimmerLabel,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const SCREENSHOT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dbeafe"/><stop offset="1" stop-color="#93c5fd"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><rect x="28" y="40" width="184" height="24" rx="6" fill="#fff" opacity=".85"/><rect x="28" y="80" width="120" height="120" rx="10" fill="#fff" opacity=".7"/><rect x="160" y="80" width="52" height="56" rx="8" fill="#fff" opacity=".7"/></svg>`;

/** One file per state the hook reports: ready to send, still uploading, and failed. */
const FILES: {
  name: string;
  type: string;
  body: string;
  status: PendingAttachment["status"];
}[] = [
  {
    name: "checkout-bug.svg",
    type: "image/svg+xml",
    body: SCREENSHOT_SVG,
    status: { type: "requires-action", reason: "composer-send" },
  },
  {
    name: "q3-report.pdf",
    type: "application/pdf",
    body: "q3-report",
    status: { type: "running", reason: "uploading", progress: 0.4 },
  },
  {
    name: "orders-oct.csv",
    type: "text/csv",
    body: "orders",
    status: {
      type: "incomplete",
      reason: "error",
      message: "File is larger than the 10 MB upload limit",
    },
  },
];

const attachments: AttachmentAdapter = {
  accept: "*",
  async *add({ file }) {
    const status =
      FILES.find((entry) => entry.name === file.name)?.status ??
      ({ type: "requires-action", reason: "composer-send" } as const);
    yield {
      id: file.name,
      type: file.type.startsWith("image/") ? "image" : "document",
      name: file.name,
      contentType: file.type,
      file,
      status,
    };
    // An upload in flight stays in flight, so the state holds still.
    if (status.type === "running") await new Promise<never>(() => {});
  },
  async remove() {},
  async send(attachment) {
    return { ...attachment, status: { type: "complete" }, content: [] };
  },
};

const model: ChatModelAdapter = {
  async *run() {
    yield { content: [{ type: "text", text: "" }] };
  },
};

function SeedFiles() {
  const aui = useAui();
  const loading = useAuiState((s) => s.thread.isLoading);
  useEffect(() => {
    if (loading) return;
    for (const seed of FILES) {
      const file = new File([seed.body], seed.name, { type: seed.type });
      aui.composer().addAttachment(file).catch(console.error);
    }
    return () => {
      aui.composer().clearAttachments().catch(console.error);
    };
  }, [aui, loading]);
  return null;
}

/** One attachment, drawn only from what `useAttachmentState` returns. */
function AttachmentRow() {
  const { src, isImage, name, typeLabel, isUploading, isError, errorMessage } =
    useAttachmentState();

  return (
    <li className="flex min-w-0 items-center gap-3 py-2">
      <span
        className={cn(
          field,
          "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl",
        )}
      >
        {isImage && src ? (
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
        {isError ? (
          <span className="truncate text-xs text-red-600 dark:text-red-400">
            {errorMessage}
          </span>
        ) : isUploading ? (
          <ShimmerLabel className="text-muted-foreground text-xs">
            Uploading
          </ShimmerLabel>
        ) : (
          <span className="text-muted-foreground text-xs">Ready to send</span>
        )}
      </span>
      <span className={cn(mono, "text-muted-foreground shrink-0")}>
        {typeLabel}
      </span>
    </li>
  );
}

export function AttachmentStateDemo() {
  const runtime = useLocalRuntime(model, { adapters: { attachments } });
  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <SeedFiles />
      <ul
        aria-label="Attachments"
        className={cn(
          paper,
          "flex w-full max-w-sm flex-col rounded-[20px] px-4 py-2",
        )}
      >
        <ComposerPrimitive.Attachments>
          {() => <AttachmentRow />}
        </ComposerPrimitive.Attachments>
      </ul>
    </AssistantRuntimeProvider>
  );
}
