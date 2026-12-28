"use client";

import { useRef, type ComponentProps } from "react";
import { CopyIcon, RefreshCwIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ghostButton, paper } from "./surfaces";
import { take } from "../utils/range";

export interface MessagePairProps extends Omit<
  ComponentProps<"div">,
  "children" | "onCopy"
> {
  userMessage: string;
  words: readonly string[];
  visibleWords: number;
  streaming: boolean;
  variant?: "bubble" | "flat";
  onCopy?: () => void;
  onRegenerate?: () => void;
}

export function MessagePair({
  userMessage,
  words,
  visibleWords,
  streaming,
  variant = "bubble",
  onCopy,
  onRegenerate,
  className,
  ...props
}: MessagePairProps) {
  const shown = take(words, visibleWords);
  const replyRef = useRef<HTMLDivElement>(null);

  return (
    <div
      data-slot="message-pair"
      className={cn("flex w-full max-w-sm flex-col gap-5", className)}

      {...props}
    >
      <p
        className={cn(
          "max-w-[85%] self-end text-sm break-words",
          variant === "bubble"
            ? cn(paper, "rounded-2xl px-3.5 py-2")
            : "text-foreground/90 text-end",
        )}
      >
        {userMessage}
      </p>
      <div
        ref={replyRef}
        tabIndex={-1}
        className="group/message focus-visible:ring-foreground/20 flex flex-col items-start rounded-lg outline-none focus-visible:ring-1"
      >
        <p className="min-h-[4.25rem] max-w-full text-sm leading-relaxed break-words">
          {shown.map((word, index) => {
            const fresh = streaming && shown.length - 1 - index < 2;

            return (
              <span
                key={`${word}-${index}`}
                className="fade-in animate-in fill-mode-both duration-500 motion-reduce:animate-none"
              >
                <span
                  className={cn(
                    "transition-colors duration-700 motion-reduce:transition-none",
                    fresh && "text-blue-500 dark:text-blue-400",
                  )}
                >
                  {word}
                </span>{" "}
              </span>
            );
          })}
          {streaming && shown.length > 0 && (
            <span
              aria-hidden
              className="-mb-0.5 ml-0.5 inline-block h-4 w-0.5 animate-pulse rounded-full bg-blue-500 motion-reduce:animate-none dark:bg-blue-400"
            />
          )}
        </p>
        {(onCopy || onRegenerate) && (
          <div className="flex min-h-8 items-center gap-1 pt-1 opacity-0 transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100 motion-reduce:transition-none">
            {!streaming && onCopy && (
              <button
                type="button"
                aria-label="Copy response"
                onClick={onCopy}
                className={cn(ghostButton, "size-7")}
              >
                <CopyIcon className="size-3.5" />
              </button>
            )}
            {!streaming && onRegenerate && (
              <button
                type="button"
                aria-label="Regenerate response"
                onClick={() => {
                  // Streaming unmounts this button, so keep focus in the reply.
                  replyRef.current?.focus();
                  onRegenerate();
                }}
                className={cn(ghostButton, "size-7")}
              >
                <RefreshCwIcon className="size-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
