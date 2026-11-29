"use client";

import { useAuiState } from "@assistant-ui/react";
import { useEffect, useState } from "react";
import {
  CanvasSplit,
  CanvasSplitBody,
  CanvasSplitDocument,
  CanvasSplitHeader,
  CanvasSplitLine,
  CanvasSplitMessage,
  CanvasSplitThread,
} from "@/components/assistant-ui/elements/canvas-split";
import { canvas, closeCanvas } from "../../lib/canvas";
import { useStore } from "../../lib/store";
import { cn } from "@/lib/utils";

const short = (text: string) =>
  text.length > 140 ? `${text.slice(0, 139).trimEnd()}…` : text;

/** A document the assistant wrote, open beside the chat that wrote it. */
export function CanvasPane({ overlay }: { overlay: boolean }) {
  const document = useStore(canvas);
  const turns = useAuiState((s) =>
    s.thread.messages
      .map((message) => {
        const text = message.content
          .map((part) => (part.type === "text" ? part.text : ""))
          .join(" ")
          .replace(/<attachment[\s\S]*?<\/attachment>/g, "")
          .replace(/\s+/g, " ")
          .trim();
        return text ? `${message.role}\t${short(text)}` : "";
      })
      .filter(Boolean)
      .slice(-6)
      .join("\n"),
  );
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
        overlay ? "absolute inset-0 z-20" : "w-[min(44rem,55%)] shrink-0 ps-0",
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape") closeCanvas();
      }}
    >
      <CanvasSplit className="h-full max-w-none [&>div]:h-full">
        <CanvasSplitThread>
          {turns
            .split("\n")
            .filter(Boolean)
            .map((line, index) => {
              const [role, text = ""] = line.split("\t");
              return (
                <CanvasSplitMessage
                  key={index}
                  speaker={role === "user" ? "user" : "assistant"}
                >
                  {text}
                </CanvasSplitMessage>
              );
            })}
        </CanvasSplitThread>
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
