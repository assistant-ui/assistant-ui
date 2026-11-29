"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { Dialog } from "@base-ui/react/dialog";
import { SquarePenIcon, XIcon } from "lucide-react";
import { useState } from "react";
import {
  field,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { ThreadList } from "@/components/assistant-ui/elements/thread-list";
import { cn } from "@/lib/utils";
import { useChatTimes } from "../lib/chat-times";
import { iconButton } from "./chat-ui";
import { NavUser } from "./nav-user";

export const CHAT_SIDEBAR_ID = "chat-sidebar";

function since(time: number | undefined) {
  if (time === undefined) return "";
  const seconds = (Date.now() - time) / 1000;
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

export function ChatSidebar({
  overlay,
  onClose,
  onPicked,
}: {
  overlay: boolean;
  onClose: () => void;
  onPicked: () => void;
}) {
  const aui = useAui();
  const ids = useAuiState((s) => s.threads.threadIds);
  const items = useAuiState((s) => s.threads.threadItems);
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const onNewChat = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.status !== "regular",
  );
  const times = useChatTimes();
  const [renaming, setRenaming] = useState<{ id: string; title: string }>();

  const threads = ids.flatMap((id) => {
    const item = items.find((entry) => entry.id === id);
    return item
      ? [
          {
            id,
            title: item.title || "New chat",
            time: since(item.lastMessageAt?.getTime() ?? times[id]),
          },
        ]
      : [];
  });

  return (
    <aside
      id={CHAT_SIDEBAR_ID}
      aria-label="Chats"
      className={cn(
        "bg-background flex flex-col",
        overlay
          ? "absolute inset-0 z-20"
          : "border-border/60 w-64 shrink-0 border-e",
      )}
    >
      <div className="flex h-12 shrink-0 items-center gap-1 px-2">
        <button
          type="button"
          aria-current={onNewChat || undefined}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2 text-start text-[13.5px] transition-colors",
            onNewChat ? field : "hover:bg-foreground/[0.03]",
          )}
          onClick={() => {
            aui.threads().switchToNewThread();
            onPicked();
          }}
        >
          <SquarePenIcon className="text-muted-foreground size-3.5 shrink-0" />
          New chat
        </button>
        {overlay && (
          <button
            type="button"
            aria-label="Close chats"
            className={iconButton}
            onClick={onClose}
          >
            <XIcon />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {threads.length > 0 ? (
          <ThreadList
            className="max-w-none"
            threads={threads}
            activeIndex={threads.findIndex((thread) => thread.id === mainId)}
            onActiveIndexChange={(index) => {
              aui.threads().switchToThread(threads[index]!.id);
              onPicked();
            }}
            onRename={(index) => setRenaming(threads[index])}
            onDelete={(index) =>
              aui.threads().item({ id: threads[index]!.id }).delete()
            }
          />
        ) : (
          <p className="text-muted-foreground px-3 py-2 text-[13.5px]">
            No chats yet.
          </p>
        )}
      </div>
      <NavUser onCleared={onPicked} />

      <RenameChat
        chat={renaming}
        onChange={(title) =>
          setRenaming((current) => current && { ...current, title })
        }
        onClose={() => setRenaming(undefined)}
        onSave={(id, title) => aui.threads().item({ id }).rename(title)}
      />
    </aside>
  );
}

/** A small card in the Elements' style, opened as a modal. */
function RenameChat({
  chat,
  onChange,
  onClose,
  onSave,
}: {
  chat: { id: string; title: string } | undefined;
  onChange: (title: string) => void;
  onClose: () => void;
  onSave: (id: string, title: string) => void;
}) {
  return (
    <Dialog.Root
      open={chat !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/20 duration-150" />
        <Dialog.Popup
          className={cn(
            paper,
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-[20px] p-4 duration-150 outline-none",
          )}
        >
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const title = chat?.title.trim();
              if (chat && title) onSave(chat.id, title);
              onClose();
            }}
          >
            <Dialog.Title className="text-[13.5px] font-medium tracking-normal">
              Rename chat
            </Dialog.Title>
            <input
              aria-label="Chat name"
              value={chat?.title ?? ""}
              onFocus={(event) => event.currentTarget.select()}
              onChange={(event) => onChange(event.target.value)}
              className={cn(
                field,
                "text-foreground/90 focus-visible:ring-foreground/20 rounded-xl px-3 py-2.5 text-[13.5px] outline-none focus-visible:ring-1",
              )}
            />
            <div className="flex items-center justify-end gap-2">
              <Dialog.Close className="text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 h-8 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.96]">
                Cancel
              </Dialog.Close>
              <button
                type="submit"
                className={cn(
                  inkButton,
                  "flex h-8 items-center rounded-full px-3.5 text-xs font-medium",
                )}
              >
                Save
              </button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
