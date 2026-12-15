"use client";

import type { ComponentProps } from "react";
import { CheckIcon, CopyIcon, FileTextIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { field, ghostButton, mono, paper } from "./surfaces";

export function CanvasSplit({
  className,
  children,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="canvas-split"
      className={cn(
        paper,
        "@container w-full max-w-3xl overflow-hidden rounded-[20px]",
        className,
      )}
      {...props}
    >
      <div className="flex flex-col @xl:h-80 @xl:flex-row">{children}</div>
    </div>
  );
}

export function CanvasSplitThread({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="canvas-split-thread"
      className={cn(
        "border-foreground/[0.07] flex flex-col gap-3 border-b p-4 @xl:w-[15rem] @xl:shrink-0 @xl:overflow-y-auto @xl:border-r @xl:border-b-0",
        className,
      )}
      {...props}
    />
  );
}

export function CanvasSplitMessage({
  speaker,
  className,
  ...props
}: ComponentProps<"div"> & { speaker: "user" | "assistant" }) {
  return (
    <div
      data-slot="canvas-split-message"
      data-speaker={speaker}
      className={cn(
        "fade-in animate-in fill-mode-both text-[13px] leading-relaxed duration-300 motion-reduce:animate-none",
        speaker === "user"
          ? cn(field, "text-foreground/80 ms-auto rounded-2xl px-3 py-2")
          : "text-foreground/60",
        className,
      )}
      {...props}
    />
  );
}

export function CanvasSplitDocument({
  className,
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="canvas-split-document"
      className={cn("flex min-w-0 flex-1 flex-col", className)}
      {...props}
    />
  );
}

export function CanvasSplitHeader({
  title,
  version,
  saved,
  onCopy,
  onClose,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  title: string;
  version: number;
  saved: boolean;
  onCopy?: () => void;
  onClose?: () => void;
}) {
  return (
    <div
      data-slot="canvas-split-header"
      className={cn(
        "border-foreground/[0.07] flex items-center gap-2 border-b px-3.5 py-2.5",
        className,
      )}
      {...props}
    >
      <FileTextIcon className="text-muted-foreground size-3.5 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
        {title}
      </span>
      <span className={cn(mono, "text-muted-foreground shrink-0")}>
        v{version}
      </span>
      <span
        className={cn(
          mono,
          "shrink-0 transition-colors duration-300",
          saved
            ? "text-emerald-600 dark:text-emerald-400"
            : "text-muted-foreground",
        )}
      >
        {saved ? (
          <span className="flex items-center gap-1">
            <CheckIcon className="size-3" />
            saved
          </span>
        ) : (
          "editing"
        )}
      </span>
      <button
        type="button"
        aria-label={`Copy ${title}`}
        onClick={onCopy}
        disabled={!onCopy}
        className={cn(
          ghostButton,
          "size-7 shrink-0 disabled:pointer-events-none disabled:opacity-30",
        )}
      >
        <CopyIcon className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label="Close the canvas"
        onClick={onClose}
        disabled={!onClose}
        className={cn(
          ghostButton,
          "size-7 shrink-0 disabled:pointer-events-none disabled:opacity-30",
        )}
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  );
}

export function CanvasSplitBody({
  writing,
  className,
  children,
  ...props
}: ComponentProps<"div"> & { writing?: boolean }) {
  return (
    <div
      data-slot="canvas-split-body"
      className={cn(
        "flex min-h-[9rem] flex-1 flex-col gap-1.5 overflow-y-auto p-4",
        writing && [
          "not-has-[*]:block not-empty:not-has-[*]:after:ms-0.5 *:last:after:ms-0.5",
          "[&:not(:has(*)),&>:last-child]:after:bg-foreground/70 [&:not(:has(*)),&>:last-child]:after:inline-block [&:not(:has(*)),&>:last-child]:after:h-[1.05em] [&:not(:has(*)),&>:last-child]:after:w-[2px] [&:not(:has(*)),&>:last-child]:after:animate-pulse [&:not(:has(*)),&>:last-child]:after:rounded-full [&:not(:has(*)),&>:last-child]:after:align-text-bottom motion-reduce:[&:not(:has(*)),&>:last-child]:after:animate-none",
        ],
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CanvasSplitLine({
  heading,
  className,
  ...props
}: ComponentProps<"p"> & { heading?: boolean }) {
  return (
    <p
      data-slot="canvas-split-line"
      className={cn(
        "fade-in slide-in-from-bottom-1 animate-in fill-mode-both text-[13px] leading-relaxed duration-300 motion-reduce:animate-none",
        heading ? "text-foreground/95 font-medium" : "text-foreground/65",
        className,
      )}
      {...props}
    />
  );
}
