"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import type { ReactNode } from "react";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { primaryButton, quietButton } from "./ui";

/** Asks before something that can't be undone, in the Elements' card look. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  action,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  /** The confirm button's label, like "Delete". */
  action: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/20 duration-150" />
        <AlertDialog.Popup
          className={cn(
            paper,
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-[20px] p-4 duration-150 outline-none",
          )}
        >
          <AlertDialog.Title className="text-[13.5px] font-medium tracking-normal">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-muted-foreground text-[13px] leading-relaxed">
            {description}
          </AlertDialog.Description>
          <div className="flex items-center justify-end gap-2">
            <AlertDialog.Close className={quietButton}>
              Cancel
            </AlertDialog.Close>
            <button
              type="button"
              className={primaryButton}
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
            >
              {action}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
