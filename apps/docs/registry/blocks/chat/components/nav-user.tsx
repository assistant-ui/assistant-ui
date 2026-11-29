"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { Dialog } from "@base-ui/react/dialog";
import {
  BellIcon,
  ChevronsUpDownIcon,
  CreditCardIcon,
  LogOutIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react";
import { useState } from "react";
import {
  field,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import data from "../app/chat/data.json";
import { Menu } from "./menu";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** The person using the chat, at the foot of the sidebar, with their account menu. */
export function NavUser({ onCleared }: { onCleared: () => void }) {
  const aui = useAui();
  const ids = useAuiState((s) => s.threads.threadIds);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { name, email } = data.user;

  return (
    <div className="shrink-0 px-2 pb-2">
      <Menu
        open={open}
        onOpenChange={setOpen}
        label="Account"
        className="w-full"
        items={[
          // Placeholders: point these at your app's own account pages.
          { label: "Account", icon: UserIcon, onSelect: () => {} },
          { label: "Billing", icon: CreditCardIcon, onSelect: () => {} },
          { label: "Notifications", icon: BellIcon, onSelect: () => {} },
          {
            label: "Clear all chats",
            icon: Trash2Icon,
            separated: true,
            disabled: ids.length === 0,
            onSelect: () => setConfirming(true),
          },
          {
            label: "Sign out",
            icon: LogOutIcon,
            separated: true,
            onSelect: () => {},
          },
        ]}
      >
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-start transition-colors",
            open ? field : "hover:bg-foreground/[0.03]",
          )}
        >
          <span
            aria-hidden
            className="bg-foreground/[0.06] text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-medium"
          >
            {initials(name)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13.5px] font-medium">{name}</span>
            <span className="text-muted-foreground truncate text-xs">
              {email}
            </span>
          </span>
          <ChevronsUpDownIcon className="text-muted-foreground size-3.5 shrink-0" />
        </button>
      </Menu>

      <Dialog.Root open={confirming} onOpenChange={setConfirming}>
        <Dialog.Portal>
          <Dialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/20 duration-150" />
          <Dialog.Popup
            className={cn(
              paper,
              "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col gap-3 rounded-[20px] p-4 duration-150 outline-none",
            )}
          >
            <Dialog.Title className="text-[13.5px] font-medium tracking-normal">
              Clear all chats?
            </Dialog.Title>
            <Dialog.Description className="text-muted-foreground text-[13px] leading-relaxed">
              {ids.length === 1
                ? "Your one chat is deleted."
                : `All ${ids.length} chats are deleted.`}{" "}
              This can't be undone.
            </Dialog.Description>
            <div className="flex items-center justify-end gap-2">
              <Dialog.Close className="text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 h-8 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.96]">
                Cancel
              </Dialog.Close>
              <button
                type="button"
                className={cn(
                  inkButton,
                  "flex h-8 items-center rounded-full px-3.5 text-xs font-medium",
                )}
                onClick={() => {
                  const chats = [...ids];
                  aui.threads().switchToNewThread();
                  for (const id of chats) aui.threads().item({ id }).delete();
                  setConfirming(false);
                  onCleared();
                }}
              >
                Clear chats
              </button>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
