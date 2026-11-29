"use client";

import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { paper } from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { iconButton } from "./ui";

/**
 * A modal card in the Elements' look (paper, 20px corners), for the panels
 * the header and palette open. Base UI keeps focus inside and closes on Escape.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  className,
  bare = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  className?: string;
  /** Leaves out the title row, for an Element that draws its own header. */
  bare?: boolean;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/20 duration-150" />
        <Dialog.Popup
          className={cn(
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-[12vh] left-1/2 z-50 flex max-h-[80vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col duration-150 outline-none",
            !bare && cn(paper, "gap-3 rounded-[20px] p-4"),
            className,
          )}
        >
          {bare ? (
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <Dialog.Title className="text-[13.5px] font-medium tracking-normal">
                {title}
              </Dialog.Title>
              <Dialog.Close aria-label="Close" className={iconButton}>
                <XIcon />
              </Dialog.Close>
            </div>
          )}
          <div className="min-h-0 overflow-y-auto">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
