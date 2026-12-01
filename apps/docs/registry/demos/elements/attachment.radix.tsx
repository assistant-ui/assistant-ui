"use client";

import { useEffect, useMemo } from "react";
import {
  ComposerPrimitive,
  useAui,
  useAuiState,
  type AttachmentAdapter,
} from "@assistant-ui/react";
import {
  ComposerAddAttachment,
  ComposerAttachments,
} from "@/components/assistant-ui/elements/attachment.aui.radix";
import { SampleRuntimeProvider } from "@/components/pages/docs/samples/sample-runtime-provider";

const PREVIEW_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dbeafe"/><stop offset="1" stop-color="#93c5fd"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><rect x="28" y="40" width="184" height="24" rx="6" fill="#fff" opacity=".85"/><rect x="28" y="80" width="120" height="120" rx="10" fill="#fff" opacity=".7"/></svg>`;

const FILES = [
  { name: "checkout-bug.svg", type: "image/svg+xml", body: PREVIEW_SVG },
  { name: "q3-report.pdf", type: "application/pdf" },
  { name: "orders-oct.csv", type: "text/csv" },
];

const adapter: AttachmentAdapter = {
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

function SeedFiles() {
  const aui = useAui();
  const isLoading = useAuiState((s) => s.thread.isLoading);
  useEffect(() => {
    if (isLoading) return;
    for (const seed of FILES) {
      const file = new File([seed.body ?? seed.name], seed.name, {
        type: seed.type,
      });
      aui.composer.addAttachment(file).catch(console.error);
    }
    return () => {
      aui.composer.clearAttachments().catch(console.error);
    };
  }, [aui, isLoading]);
  return null;
}

export function AttachmentDemo() {
  const adapters = useMemo(() => ({ attachments: adapter }), []);
  return (
    <SampleRuntimeProvider adapters={adapters}>
      <SeedFiles />
      <div className="w-full max-w-xl">
        <ComposerPrimitive.Root className="border-border bg-muted dark:border-muted-foreground/15 flex w-full flex-col gap-2 rounded-2xl border p-2">
          <ComposerAttachments />
          <ComposerPrimitive.Input
            placeholder="Send a message..."
            rows={1}
            className="min-h-10 w-full resize-none bg-transparent px-2 py-1.5 text-sm outline-none"
          />
          <div className="flex items-center justify-between">
            <ComposerAddAttachment />
          </div>
        </ComposerPrimitive.Root>
      </div>
    </SampleRuntimeProvider>
  );
}
