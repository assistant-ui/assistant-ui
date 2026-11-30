"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import {
  BookOpenIcon,
  BrainIcon,
  ChevronsUpDownIcon,
  CodeXmlIcon,
  CommandIcon,
  CpuIcon,
  FlagIcon,
  GaugeIcon,
  LifeBuoyIcon,
  Settings2Icon,
  Trash2Icon,
  UserIcon,
} from "lucide-react";
import { useState } from "react";
import { field } from "@/components/assistant-ui/elements/surfaces";
import { useIsMobile } from "@/hooks/use-mobile";
import { useCurrentModel } from "../../lib/settings";
import { useSessionCost } from "@/registry/blocks/usage-page/lib/usage";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "./confirm-dialog";
import { helpOpen } from "./help-widget";
import { Menu } from "./menu";
import {
  openDev,
  openPage,
  openPrompts,
  openSettings,
  showChat,
} from "./overlays";

/** Who is using the chat, at the foot of the sidebar; help and every setting open from here. */
export function NavUser({ onPicked }: { onPicked: () => void }) {
  const aui = useAui();
  const ids = useAuiState((s) => s.threads.threadIds);
  const model = useCurrentModel();
  const cost = useSessionCost();
  const isMobile = useIsMobile();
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
            label: "Profile",
            icon: <UserIcon />,
            onSelect: () => {
              openPage("profile");
              onPicked();
            },
          },
          {
            label: "Memories",
            icon: <BrainIcon />,
            onSelect: () => {
              openPage("memories");
              onPicked();
            },
          },
          {
            label: "Getting started",
            icon: <FlagIcon />,
            onSelect: () => {
              openPage("getting-started");
              onPicked();
            },
          },
          {
            label: "Prompts",
            icon: <BookOpenIcon />,
            onSelect: () => {
              openPrompts();
              onPicked();
            },
          },
          {
            label: "Commands",
            icon: <CommandIcon />,
            onSelect: () => {
              openPage("commands");
              onPicked();
            },
          },
          // The help widget is a desktop corner panel.
          ...(isMobile
            ? []
            : [
                {
                  label: "Help",
                  icon: <LifeBuoyIcon />,
                  onSelect: () => helpOpen.set(true),
                },
              ]),
          {
            label: "Settings",
            icon: <Settings2Icon />,
            separated: true,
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
            label: "Dev",
            icon: <CodeXmlIcon />,
            separated: true,
            onSelect: () => {
              openDev();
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
