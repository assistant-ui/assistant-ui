"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import {
  field,
  fieldInteractive,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
  inkButton,
  mono,
  SwapLabel,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const DURATIONS = [1000, 3000, 6000] as const;

type Duration = (typeof DURATIONS)[number];

const noop = () => () => {};

function useClipboardAvailable() {
  return useSyncExternalStore(
    noop,
    () => typeof navigator !== "undefined" && Boolean(navigator.clipboard),
    () => true,
  );
}

function CopyField({ copiedDuration }: { copiedDuration: Duration }) {
  const inputId = useId();
  const [value, setValue] = useState("npx assistant-ui@latest add thread");
  const { isCopied, copyToClipboard } = useCopyToClipboard({ copiedDuration });

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-muted-foreground text-xs">
        Text to copy
      </label>
      <div className={cn(field, "flex items-center gap-2 rounded-xl p-1.5")}>
        <input
          id={inputId}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          spellCheck={false}
          className={cn(
            mono,
            "min-w-0 flex-1 bg-transparent px-2 py-1.5 text-[12px] outline-none",
          )}
        />
        <button
          type="button"
          onClick={() => copyToClipboard(value)}
          className={cn(
            inkButton,
            "focus-visible:ring-foreground/30 flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
          )}
        >
          <span aria-hidden className="grid size-3.5">
            <CopyIcon
              className={cn(
                iconSwap,
                "size-3.5",
                isCopied ? iconSwapOut : iconSwapIn,
              )}
            />
            <CheckIcon
              className={cn(
                iconSwap,
                "size-3.5",
                isCopied ? iconSwapIn : iconSwapOut,
              )}
            />
          </span>
          <SwapLabel active={isCopied ? 1 : 0}>
            <span>Copy</span>
            <span>Copied</span>
          </SwapLabel>
        </button>
      </div>
      <p role="status" className="text-muted-foreground min-h-4 text-xs">
        {isCopied
          ? `Copied. Resets in ${copiedDuration / 1000}s.`
          : value === ""
            ? "An empty value is ignored."
            : ""}
      </p>
      <dl
        className={cn(
          field,
          "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-xl p-3",
        )}
      >
        <dt className="text-muted-foreground text-xs">isCopied</dt>
        <dd className={mono}>{String(isCopied)}</dd>
        <dt className="text-muted-foreground text-xs">copiedDuration</dt>
        <dd className={mono}>{copiedDuration}</dd>
      </dl>
    </div>
  );
}

export function UseCopyToClipboardDemo() {
  const [duration, setDuration] = useState<Duration>(3000);
  const available = useClipboardAvailable();

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-muted-foreground text-xs">
          Copied state lasts
        </span>
        <div
          role="group"
          aria-label="Copied state duration"
          className="flex items-center gap-1"
        >
          {DURATIONS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === duration}
              onClick={() => setDuration(option)}
              className={cn(
                mono,
                "focus-visible:ring-foreground/20 rounded-lg px-2.5 py-1 outline-none focus-visible:ring-1",
                option === duration
                  ? "bg-foreground text-background"
                  : cn(fieldInteractive, "text-muted-foreground"),
              )}
            >
              {option}ms
            </button>
          ))}
        </div>
      </div>
      <CopyField copiedDuration={duration} />
      {!available && (
        <p className="text-muted-foreground text-xs">
          This page has no clipboard access, so copying does nothing.
        </p>
      )}
    </div>
  );
}
