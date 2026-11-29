"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { SquarePenIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { ThreadList } from "@/components/assistant-ui/elements/thread-list";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useChatTimes } from "../lib/chat-times";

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
      <div className="flex h-12 shrink-0 items-center justify-between px-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            aui.threads().switchToNewThread();
            onPicked();
          }}
        >
          <SquarePenIcon />
          New chat
        </Button>
        {overlay && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close chats"
            onClick={onClose}
            className="text-muted-foreground"
          >
            <XIcon />
          </Button>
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

      <Dialog
        open={renaming !== undefined}
        onOpenChange={(open) => {
          if (!open) setRenaming(undefined);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              const title = renaming?.title.trim();
              if (renaming && title)
                aui.threads().item({ id: renaming.id }).rename(title);
              setRenaming(undefined);
            }}
          >
            <DialogHeader>
              <DialogTitle>Rename chat</DialogTitle>
            </DialogHeader>
            <Input
              aria-label="Chat name"
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              value={renaming?.title ?? ""}
              onChange={(event) =>
                setRenaming(
                  (current) =>
                    current && { ...current, title: event.target.value },
                )
              }
            />
            <DialogFooter>
              <DialogClose render={<Button variant="ghost" type="button" />}>
                Cancel
              </DialogClose>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
