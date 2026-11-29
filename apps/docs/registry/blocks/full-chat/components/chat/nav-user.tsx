"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { Dialog } from "@base-ui/react/dialog";
import {
  ChevronsUpDownIcon,
  CpuIcon,
  GaugeIcon,
  PlugIcon,
  Settings2Icon,
  Trash2Icon,
  UserIcon,
} from "lucide-react";
import { useState } from "react";
import { field, paper } from "@/components/assistant-ui/elements/surfaces";
import { findModel } from "../../lib/models";
import { useSettings } from "../../lib/settings";
import { useSessionCost } from "../../lib/usage";
import { cn } from "@/lib/utils";
import { Menu } from "./menu";
import { openSettings } from "./overlays";
import { primaryButton, quietButton } from "./ui";

/** Who is using the chat, at the foot of the sidebar; every setting opens from here. */
export function NavUser({ onPicked }: { onPicked: () => void }) {
  const aui = useAui();
  const ids = useAuiState((s) => s.threads.threadIds);
  const model = findModel(useSettings().model);
  const cost = useSessionCost();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const settings = (tab: Parameters<typeof openSettings>[0]) => () => {
    openSettings(tab);
    onPicked();
  };

  return (
    <div className="shrink-0 px-2 pb-2">
      <Menu
        open={open}
        onOpenChange={setOpen}
        label="Account and settings"
        className="w-full"
        items={[
          {
            label: "Settings",
            icon: <Settings2Icon />,
            onSelect: settings("general"),
          },
          {
            label: "Model",
            icon: <CpuIcon />,
            detail: model.name,
            onSelect: settings("model"),
          },
          {
            label: "Usage",
            icon: <GaugeIcon />,
            detail: cost,
            onSelect: settings("usage"),
          },
          {
            label: "Connectors",
            icon: <PlugIcon />,
            onSelect: settings("connectors"),
          },
          {
            label: "Clear all chats",
            icon: <Trash2Icon />,
            separated: true,
            disabled: ids.length === 0,
            onSelect: () => setConfirming(true),
          },
        ]}
      >
        {(trigger) => (
          <button
            type="button"
            {...trigger}
            onClick={() => setOpen((current) => !current)}
            className={cn(
              "focus-visible:bg-foreground/[0.06] flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-start transition-colors outline-none",
              open ? field : "hover:bg-foreground/[0.03]",
            )}
          >
            <span
              aria-hidden
              className="bg-foreground/[0.06] text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-full"
            >
              <UserIcon className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13.5px] font-medium">Guest</span>
              <span className="text-muted-foreground truncate text-xs">
                Not signed in
              </span>
            </span>
            <ChevronsUpDownIcon className="text-muted-foreground size-3.5 shrink-0" />
          </button>
        )}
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
                ? "Your one chat is deleted from this browser."
                : `All ${ids.length} chats are deleted from this browser.`}{" "}
              This can&apos;t be undone.
            </Dialog.Description>
            <div className="flex items-center justify-end gap-2">
              <Dialog.Close className={quietButton}>Cancel</Dialog.Close>
              <button
                type="button"
                className={primaryButton}
                onClick={() => {
                  const chats = [...ids];
                  aui.threads().switchToNewThread();
                  for (const id of chats) aui.threads().item({ id }).delete();
                  setConfirming(false);
                  onPicked();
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
