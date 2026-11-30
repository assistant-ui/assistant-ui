"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  MessageSquareIcon,
  XIcon,
} from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import {
  field,
  ghostButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import type { ChatImage } from "./images-page";

const iconButton = cn(
  ghostButton,
  "size-8 shrink-0 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4",
);

const textButton = cn(
  ghostButton,
  "h-8 shrink-0 gap-1.5 px-3 text-[13px] font-medium [&_svg]:size-3.5",
);

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

const filenameFor = (image: ChatImage) => {
  const mime = image.src.match(/^data:([^;,]+)/i)?.[1]?.toLowerCase();
  const fromPath = image.src.match(
    /\.(png|jpe?g|webp|gif|svg)(?:[?#]|$)/i,
  )?.[1];
  const extension = (mime && EXTENSIONS[mime]) ?? fromPath ?? "png";
  const name = (image.prompt ?? image.alt)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${name || "image"}.${extension}`;
};

const download = async (image: ChatImage) => {
  let href = image.src;
  let objectUrl: string | null = null;
  try {
    const blob = await (await fetch(image.src)).blob();
    objectUrl = URL.createObjectURL(blob);
    href = objectUrl;
  } catch {}
  const link = document.createElement("a");
  link.href = href;
  link.download = filenameFor(image);
  link.rel = "noopener";
  if (!objectUrl) link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (objectUrl) {
    const url = objectUrl;
    setTimeout(() => URL.revokeObjectURL(url), 40_000);
  }
};

const formatDate = (createdAt: ChatImage["createdAt"]) =>
  new Date(createdAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export function ImageViewer({
  images,
  openId,
  onOpenIdChange,
  onOpenChat,
  returnFocus,
}: {
  images: readonly ChatImage[];
  openId: string | null;
  onOpenIdChange: (id: string | null) => void;
  onOpenChat?: ((chatId: string) => void) | undefined;
  returnFocus: (id: string) => HTMLElement | null;
}) {
  const openIndex = images.findIndex((image) => image.id === openId);
  const [lastShown, setLastShown] = useState<ChatImage | undefined>();
  const current = openIndex === -1 ? undefined : images[openIndex];
  if (current && current !== lastShown) setLastShown(current);
  const image = current ?? lastShown;
  const index = image ? images.indexOf(image) : -1;
  const previous = index > 0 ? images[index - 1] : undefined;
  const next = index !== -1 ? images[index + 1] : undefined;
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  const show = (target: ChatImage | undefined) => {
    if (!target) return;
    const targetIndex = images.indexOf(target);
    const focused = document.activeElement;
    if (targetIndex === 0 && focused === previousRef.current)
      nextRef.current?.focus();
    else if (targetIndex === images.length - 1 && focused === nextRef.current)
      previousRef.current?.focus();
    onOpenIdChange(target.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "ArrowLeft" && previous) {
      event.preventDefault();
      show(previous);
    } else if (event.key === "ArrowRight" && next) {
      event.preventDefault();
      show(next);
    }
  };

  return (
    <Dialog.Root
      open={current !== undefined}
      onOpenChange={(open) => {
        if (!open) onOpenIdChange(null);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/40 duration-150 motion-reduce:animate-none" />
        <Dialog.Popup
          onKeyDown={onKeyDown}
          finalFocus={() => (image ? returnFocus(image.id) : null) ?? true}
          className={cn(
            paper,
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-[20px] p-3 duration-150 outline-none motion-reduce:animate-none",
          )}
        >
          {image ? (
            <>
              <div
                className={cn(
                  field,
                  "relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl",
                )}
              >
                <picture className="contents">
                  <img
                    key={image.id}
                    src={image.src}
                    alt={image.alt}
                    referrerPolicy="no-referrer"
                    className="max-h-[min(65dvh,40rem)] max-w-full object-contain"
                  />
                </picture>
                <Dialog.Close
                  aria-label="Close"
                  className={cn(
                    iconButton,
                    "bg-background/80 absolute top-2 right-2 backdrop-blur-sm",
                  )}
                >
                  <XIcon aria-hidden />
                </Dialog.Close>
              </div>
              <div className="flex min-w-0 flex-col gap-1 px-1">
                <Dialog.Title className="line-clamp-3 text-[13.5px] leading-relaxed font-medium tracking-normal">
                  {image.prompt ?? image.alt}
                </Dialog.Title>
                <Dialog.Description
                  className={cn(mono, "text-muted-foreground truncate")}
                >
                  {formatDate(image.createdAt)}
                  {image.chatTitle ? ` · ${image.chatTitle}` : ""}
                </Dialog.Description>
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1">
                <button
                  ref={previousRef}
                  type="button"
                  aria-label="Previous image"
                  disabled={!previous}
                  onClick={() => show(previous)}
                  className={iconButton}
                >
                  <ChevronLeftIcon aria-hidden />
                </button>
                <span
                  className={cn(mono, "text-muted-foreground tabular-nums")}
                >
                  {index + 1} / {images.length}
                </span>
                <button
                  ref={nextRef}
                  type="button"
                  aria-label="Next image"
                  disabled={!next}
                  onClick={() => show(next)}
                  className={iconButton}
                >
                  <ChevronRightIcon aria-hidden />
                </button>
                <span className="flex-1" />
                {onOpenChat && image.chatId ? (
                  <button
                    type="button"
                    className={textButton}
                    onClick={() => {
                      const chatId = image.chatId;
                      onOpenIdChange(null);
                      if (chatId) onOpenChat(chatId);
                    }}
                  >
                    <MessageSquareIcon aria-hidden />
                    Open chat
                  </button>
                ) : null}
                <button
                  type="button"
                  className={textButton}
                  onClick={() => {
                    void download(image);
                  }}
                >
                  <DownloadIcon aria-hidden />
                  Download
                </button>
              </div>
            </>
          ) : null}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
