"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import {
  ChevronsUpDownIcon,
  PlusIcon,
  Trash2Icon,
  UserIcon,
  WrenchIcon,
} from "lucide-react";
import { useState } from "react";
import { field } from "@/components/assistant-ui/elements/surfaces";
import { useCustomTools } from "../../lib/custom-tools";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { Menu } from "./menu";
import { openPage, openToolEditor, showChat } from "./overlays";

/** Who is using the chat, at the foot of the sidebar; every setting opens from here. */
export function NavUser({ onPicked }: { onPicked: () => void }) {
  const aui = useAui();
  const ids = useAuiState((s) => s.threads.threadIds);
  const tools = useCustomTools();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="shrink-0 px-2 pb-2">
      <Menu
        open={open}
        onOpenChange={setOpen}
        label="Account and settings"
        className="w-full"
        items={[
          {
            label: "Tools",
            icon: <WrenchIcon />,
            detail: String(tools.filter((tool) => tool.on).length),
            onSelect: () => {
              openPage("tools");
              onPicked();
            },
          },
          {
            label: "New tool",
            icon: <PlusIcon />,
            onSelect: () => {
              openToolEditor();
              onPicked();
            },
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

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Clear all chats?"
        description={`${
          ids.length === 1
            ? "Your one chat is deleted from this browser."
            : `All ${ids.length} chats are deleted from this browser.`
        } This can't be undone.`}
        action="Clear chats"
        onConfirm={() => {
          const chats = [...ids];
          aui.threads().switchToNewThread();
          showChat();
          for (const id of chats) aui.threads().item({ id }).delete();
          onPicked();
        }}
      />
    </div>
  );
}
