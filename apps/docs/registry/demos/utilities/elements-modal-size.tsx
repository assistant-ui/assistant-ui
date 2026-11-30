"use client";

import { HistoryIcon, MessageSquareIcon } from "lucide-react";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import {
  useModalSize,
  type ModalView,
} from "@/components/assistant-ui/utils/modal-size";
import {
  field,
  fieldInteractive,
  floating,
  ghostButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const THREADS = [
  "Refund for order 4417",
  "Change the billing email",
  "API rate limits",
];

const subscribe = () => () => {};

function ResizablePanel() {
  const contentRef = useRef<HTMLDivElement>(null);
  const { size, reset, handleProps } = useModalSize(contentRef);
  const [view, setView] = useState<ModalView>("thread");
  const hintId = useId();

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="relative h-[408px] w-full overflow-hidden">
        <div
          ref={contentRef}
          role="dialog"
          aria-label="Assistant"
          style={size ?? undefined}
          className={cn(
            floating,
            "group/modal absolute end-0 bottom-0 flex h-[400px] w-[320px] flex-col overflow-hidden rounded-xl shadow-lg",
          )}
        >
          <button
            type="button"
            aria-label="Resize Assistant"
            aria-describedby={hintId}
            {...handleProps}
            onDoubleClick={reset}
            className="group-hover/modal:border-foreground/15 hover:border-foreground/40 focus-visible:border-ring absolute start-0 top-0 z-10 size-6 cursor-nwse-resize touch-none rounded-ss-xl border-s-2 border-t-2 border-transparent transition-colors outline-none [clip-path:polygon(0_0,100%_0,100%_6px,6px_6px,6px_100%,0_100%)] motion-reduce:transition-none rtl:cursor-nesw-resize"
          />
          <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-2">
            <span className="text-[13.5px] font-medium">
              {view === "thread" ? "Support" : "Chats"}
            </span>
            <button
              type="button"
              aria-pressed={view === "list"}
              aria-label="Show chats"
              onClick={() => setView(view === "list" ? "thread" : "list")}
              className={cn(
                ghostButton,
                "aria-pressed:bg-foreground/[0.06] size-7",
              )}
            >
              <HistoryIcon aria-hidden className="size-3.5" />
            </button>
          </div>
          {view === "thread" ? (
            <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 px-4 pb-4">
              <p className="bg-foreground/[0.06] self-end rounded-2xl px-3 py-2 text-[13px]">
                Can I get a refund for order 4417?
              </p>
              <p className="text-[13px] leading-relaxed">
                Yes. Order 4417 is inside the 30 day window, so the refund goes
                back to the original card.
              </p>
              <div
                className={cn(
                  field,
                  "text-muted-foreground mt-1 rounded-xl px-3 py-2 text-[13px]",
                )}
              >
                Message
              </div>
            </div>
          ) : (
            <ul className="flex min-h-0 flex-1 flex-col gap-0.5 px-2 pb-2">
              {THREADS.map((title) => (
                <li key={title}>
                  <button
                    type="button"
                    onClick={() => setView("thread")}
                    className="hover:bg-foreground/[0.04] focus-visible:ring-foreground/20 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-[13px] outline-none focus-visible:ring-1"
                  >
                    <MessageSquareIcon
                      aria-hidden
                      className="text-muted-foreground size-3.5 shrink-0"
                    />
                    <span className="truncate">{title}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <dl className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground text-xs">size</dt>
            <dd className={mono}>
              {size ? `${size.width} × ${size.height}` : "null"}
            </dd>
          </div>
          <div className="flex items-baseline gap-1.5">
            <dt className="text-muted-foreground text-xs">view</dt>
            <dd className={mono}>&quot;{view}&quot;</dd>
          </div>
        </dl>
        <button
          type="button"
          onClick={reset}
          disabled={size === null}
          className={cn(
            fieldInteractive,
            "focus-visible:ring-foreground/20 rounded-lg px-2.5 py-1 text-xs outline-none focus-visible:ring-1 disabled:opacity-50",
          )}
        >
          Reset size
        </button>
      </div>
      <p id={hintId} className="text-muted-foreground text-xs">
        Drag the top corner or focus it and press the arrow keys. Enter or a
        double click resets. The size is saved in this browser.
      </p>
    </div>
  );
}

export function ElementsModalSizeDemo() {
  const isClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return (
    <div className="w-full max-w-xl">
      {isClient ? (
        <ResizablePanel />
      ) : (
        <div aria-hidden className="h-[408px] w-full" />
      )}
    </div>
  );
}
