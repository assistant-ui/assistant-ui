"use client";

import { useEffect, useState } from "react";
import {
  CanvasSplit,
  CanvasSplitBody,
  CanvasSplitDocument,
  CanvasSplitHeader,
  CanvasSplitLine,
} from "@/components/assistant-ui/elements/canvas-split";
import { canvas, closeCanvas } from "../../lib/canvas";
import { useStore } from "../../lib/store";
import { cn } from "@/lib/utils";

/** A document the assistant wrote, in its own panel beside the chat that wrote it. */
export function CanvasPane({ overlay }: { overlay: boolean }) {
  const document = useStore(canvas);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!document) return null;
  return (
    <aside
      aria-label={document.title}
      className={cn(
        "bg-background flex p-3",
        overlay ? "absolute inset-0 z-30" : "w-[min(44rem,50%)] min-w-0 ps-0",
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape") closeCanvas();
      }}
    >
      <CanvasSplit className="h-full max-w-none [&>div]:h-full">
        <CanvasSplitDocument>
          <CanvasSplitHeader
            title={document.title}
            version={document.version}
            saved={!copied}
            onCopy={() =>
              void navigator.clipboard
                .writeText(
                  document.lines
                    .map((line) => line.replace(/^# /, ""))
                    .join("\n\n"),
                )
                .then(
                  () => setCopied(true),
                  () => {},
                )
            }
            onClose={closeCanvas}
          />
          <CanvasSplitBody>
            {document.lines.map((line, index) => (
              <CanvasSplitLine
                key={index}
                heading={line.startsWith("# ")}
                style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
              >
                {line.replace(/^# /, "")}
              </CanvasSplitLine>
            ))}
          </CanvasSplitBody>
        </CanvasSplitDocument>
      </CanvasSplit>
    </aside>
  );
}
