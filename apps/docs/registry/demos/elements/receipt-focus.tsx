"use client";

import { CheckIcon, XIcon } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import { useReceiptFocus } from "@/components/assistant-ui/elements/receipt-focus";
import {
  ghostButton,
  inkButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

function subscribeToFocus(onChange: () => void) {
  document.addEventListener("focusin", onChange);
  document.addEventListener("focusout", onChange);
  return () => {
    document.removeEventListener("focusin", onChange);
    document.removeEventListener("focusout", onChange);
  };
}

/** What holds keyboard focus: a control in this demo by its name, or the page. */
function useFocusedName() {
  return useSyncExternalStore(
    subscribeToFocus,
    () => {
      const active = document.activeElement;
      if (!active || active === document.body) return "the page";
      return (
        active.closest("[data-focus-name]")?.getAttribute("data-focus-name") ??
        "the page"
      );
    },
    () => "the page",
  );
}

export function ReceiptFocusDemo() {
  const titleId = useId();
  const [answer, setAnswer] = useState<"allowed" | "denied">();
  const { receiptRef, focusHandlers } = useReceiptFocus<HTMLDivElement>();
  const focused = useFocusedName();

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <div
        {...focusHandlers}
        role="group"
        aria-labelledby={titleId}
        className={cn(paper, "flex flex-col gap-3.5 rounded-[20px] p-4")}
      >
        <div className="flex flex-col gap-0.5">
          <p id={titleId} className="text-[13.5px] font-medium">
            Delete 12 merged branches?
          </p>
          <p className="text-muted-foreground text-xs">git branch --merged</p>
        </div>
        <div className="flex min-h-8 items-center justify-end gap-2">
          {answer === undefined ? (
            <>
              <button
                type="button"
                data-focus-name="Deny"
                onClick={() => setAnswer("denied")}
                className={cn(ghostButton, "h-8 px-3.5 text-xs font-medium")}
              >
                Deny
              </button>
              <button
                type="button"
                data-focus-name="Allow"
                onClick={() => setAnswer("allowed")}
                className={cn(
                  inkButton,
                  "flex h-8 items-center rounded-full px-3.5 text-xs font-medium",
                )}
              >
                Allow
              </button>
            </>
          ) : (
            <div
              ref={receiptRef}
              tabIndex={-1}
              role="status"
              data-focus-name="the receipt"
              className="fade-in animate-in text-muted-foreground focus-visible:ring-foreground/20 flex h-8 items-center gap-2 rounded-full px-2 text-xs outline-none focus-visible:ring-1 motion-reduce:animate-none"
            >
              {answer === "allowed" ? (
                <>
                  <CheckIcon className="size-3.5 text-emerald-500" />
                  Deleted 12 branches
                </>
              ) : (
                <>
                  <XIcon className="size-3.5" />
                  Denied
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 px-1">
        <span className={cn(mono, "text-muted-foreground")}>
          Focus is on {focused}
        </span>
        <button
          type="button"
          disabled={answer === undefined}
          onClick={() => setAnswer(undefined)}
          className={cn(
            ghostButton,
            "h-7 px-2.5 text-xs disabled:pointer-events-none disabled:opacity-40",
          )}
        >
          Ask again
        </button>
      </div>
    </div>
  );
}
