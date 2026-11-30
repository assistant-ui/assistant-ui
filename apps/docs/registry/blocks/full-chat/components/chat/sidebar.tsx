"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { Dialog } from "@base-ui/react/dialog";
import {
  ArchiveIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArchiveRestoreIcon,
  BookOpenIcon,
  LifeBuoyIcon,
  PencilIcon,
  PinIcon,
  PinOffIcon,
  SearchIcon,
  SquarePenIcon,
  Trash2Icon,
} from "lucide-react";
import { useRef, useState } from "react";
import { field, paper } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { since, useChatTimes } from "../../lib/activity";
import {
  clampWidth,
  setPinned,
  setSidebarWidth,
  setSort,
  SIDEBAR_WIDTH,
  sortChats,
  toggleSection,
  useChatListPrefs,
} from "../../lib/chat-list";
import { step, useVisits } from "../../lib/visits";
import { cn } from "@/lib/utils";
import { helpOpen } from "./help-widget";
import {
  ChatRowItem,
  SidebarSection,
  SortMenu,
  type ChatAction,
} from "./chat-list";
import { ActivityButton } from "./activity";
import { ConfirmDialog } from "./confirm-dialog";
import { SidebarToggle } from "./header";
import { NavUser } from "./nav-user";
import {
  openOverlay,
  isPageKey,
  openPage,
  openPrompts,
  PAGES,
  showChat,
  usePage,
  type PageKey,
} from "./overlays";
import { primaryButton, quietButton, rowButton } from "./ui";

export const CHAT_SIDEBAR_ID = "chat-sidebar";

export function useChats() {
  return useChatEntries(useAuiState((s) => s.threads.threadIds));
}

function useArchivedChats() {
  return useChatEntries(useAuiState((s) => s.threads.archivedThreadIds));
}

function useChatEntries(ids: readonly string[]) {
  const items = useAuiState((s) => s.threads.threadItems);
  const times = useChatTimes();
  return ids.flatMap((id) => {
    const item = items.find((entry) => entry.id === id);
    return item
      ? [
          {
            id,
            title: item.title || "New chat",
            at:
              Math.max(item.lastMessageAt?.getTime() ?? 0, times[id] ?? 0) ||
              undefined,
            createdAt:
              typeof item.custom?.["createdAt"] === "number"
                ? (item.custom["createdAt"] as number)
                : undefined,
            running: item.isRunning,
            preview:
              typeof item.custom?.["preview"] === "string"
                ? (item.custom["preview"] as string)
                : "",
          },
        ]
      : [];
  });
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
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const onNewChat = useAuiState(
    (s) =>
      s.threads.threadItems.find((item) => item.id === s.threads.mainThreadId)
        ?.status !== "regular",
  );
  const page = usePage();
  const prefs = useChatListPrefs();
  const chats = sortChats(useChats(), prefs.sort);
  const archived = sortChats(useArchivedChats(), prefs.sort);
  const pinned = chats.filter((chat) => prefs.pinned.includes(chat.id));
  const recents = chats.filter((chat) => !prefs.pinned.includes(chat.id));
  const activeId = page ? null : mainId;
  const [renaming, setRenaming] = useState<{ id: string; title: string }>();
  const [deleting, setDeleting] = useState<{ id: string; title: string }>();
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const width = dragWidth ?? prefs.width;

  type Chat = (typeof chats)[number];
  const pick = (chat: Chat) => {
    aui.threads().switchToThread(chat.id);
    showChat();
    onPicked();
  };
  const deleteAction = (chat: Chat): ChatAction => ({
    label: "Delete",
    icon: Trash2Icon,
    separated: true,
    onSelect: () => setDeleting(chat),
  });
  const actionsFor = (chat: Chat, isPinned: boolean): ChatAction[] => [
    {
      label: isPinned ? "Unpin" : "Pin",
      icon: isPinned ? PinOffIcon : PinIcon,
      onSelect: () => setPinned(chat.id, !isPinned),
    },
    { label: "Rename", icon: PencilIcon, onSelect: () => setRenaming(chat) },
    {
      label: "Archive",
      icon: ArchiveIcon,
      onSelect: () => {
        setPinned(chat.id, false);
        void aui.threads().item({ id: chat.id }).archive();
      },
    },
    deleteAction(chat),
  ];
  const archivedActionsFor = (chat: Chat): ChatAction[] => [
    {
      label: "Unarchive",
      icon: ArchiveRestoreIcon,
      onSelect: () => void aui.threads().item({ id: chat.id }).unarchive(),
    },
    deleteAction(chat),
  ];
  const section = (
    key: "pinned" | "recents" | "archived",
    title: string,
    list: readonly Chat[],
    actions: (chat: Chat) => ChatAction[],
  ) =>
    list.length > 0 && (
      <SidebarSection
        title={title}
        open={!prefs.collapsed.includes(key)}
        onToggle={() => toggleSection(key)}
      >
        {list.map((chat) => (
          <ChatRowItem
            key={chat.id}
            chat={{
              id: chat.id,
              title: chat.title,
              time: since(chat.at),
              running: chat.running,
            }}
            active={chat.id === activeId}
            onPick={() => pick(chat)}
            actions={actions(chat)}
          />
        ))}
      </SidebarSection>
    );

  return (
    <aside
      id={CHAT_SIDEBAR_ID}
      aria-label="Chats"
      className={cn(
        "bg-background flex flex-col",
        overlay
          ? "absolute inset-0 z-30"
          : "border-border/60 relative shrink-0 border-e",
      )}
      style={overlay ? undefined : { width }}
    >
      {!overlay && (
        <ResizeHandle
          width={width}
          onDrag={setDragWidth}
          onCommit={(next) => {
            setSidebarWidth(next);
            setDragWidth(null);
          }}
        />
      )}
      <div className="flex h-12 shrink-0 items-center gap-1 px-3">
        <HistoryButtons />
        <span className="flex-1" />
        <SidebarToggle sidebarOpen onToggleSidebar={onClose} />
      </div>
      <div className="flex shrink-0 items-center gap-1 ps-2 pe-3 pb-1">
        <span className="min-w-0 flex-1 truncate px-3 text-[14.5px] font-medium">
          assistant ui
        </span>
        <SortMenu value={prefs.sort} onChange={setSort} />
        <TooltipIconButton
          tooltip="Search chats (⌘⇧K)"
          aria-label="Search chats"
          onClick={() => openOverlay("search")}
        >
          <SearchIcon />
        </TooltipIconButton>
        <ActivityButton onPicked={onPicked} />
      </div>
      <div className="flex shrink-0 flex-col gap-0.5 px-2 pb-2">
        <button
          type="button"
          aria-current={(onNewChat && !page) || undefined}
          className={cn(
            rowButton,
            onNewChat && !page ? field : "hover:bg-foreground/[0.03]",
          )}
          onClick={() => {
            aui.threads().switchToNewThread();
            showChat();
            onPicked();
          }}
        >
          <SquarePenIcon className="text-muted-foreground size-3.5 shrink-0" />
          New chat
        </button>
        <PageRow pageKey="marketplace" current={page} onPicked={onPicked} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 pb-3">
        {chats.length + archived.length > 0 ? (
          <>
            {section("pinned", "Pinned", pinned, (chat) =>
              actionsFor(chat, true),
            )}
            {section("recents", "Recents", recents, (chat) =>
              actionsFor(chat, false),
            )}
            {section("archived", "Archived", archived, archivedActionsFor)}
          </>
        ) : (
          <p className="text-muted-foreground px-3 py-2 text-[13.5px]">
            No chats yet.
          </p>
        )}
      </div>
      <div className="border-border/60 flex shrink-0 flex-col border-t p-2">
        <SidebarSection
          title="Settings"
          open={!prefs.collapsed.includes("settings")}
          onToggle={() => toggleSection("settings")}
        >
          <PageRow
            pageKey="getting-started"
            current={page}
            onPicked={onPicked}
          />
          <button
            type="button"
            className={cn(rowButton, "hover:bg-foreground/[0.03]")}
            onClick={() => {
              openPrompts();
              onPicked();
            }}
          >
            <BookOpenIcon className="text-muted-foreground size-3.5 shrink-0" />
            Prompt library
          </button>
          <button
            type="button"
            className={cn(
              rowButton,
              "hover:bg-foreground/[0.03] max-md:hidden",
            )}
            onClick={() => helpOpen.set(!helpOpen.get())}
          >
            <LifeBuoyIcon className="text-muted-foreground size-3.5 shrink-0" />
            Help
          </button>
          {PAGES.filter(
            (entry) =>
              entry.key !== "getting-started" && entry.key !== "marketplace",
          ).map((entry) => (
            <PageRow
              key={entry.key}
              pageKey={entry.key}
              current={page}
              onPicked={onPicked}
            />
          ))}
        </SidebarSection>
      </div>
      <NavUser onPicked={onPicked} />

      <RenameChat
        chat={renaming}
        onChange={(title) =>
          setRenaming((current) => current && { ...current, title })
        }
        onClose={() => setRenaming(undefined)}
        onSave={(id, title) => aui.threads().item({ id }).rename(title)}
      />
      <ConfirmDialog
        open={deleting !== undefined}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined);
        }}
        title="Delete chat?"
        description={`“${deleting?.title ?? ""}” is deleted from this browser. This can't be undone.`}
        action="Delete"
        onConfirm={() => {
          if (!deleting) return;
          setPinned(deleting.id, false);
          void aui.threads().item({ id: deleting.id }).delete();
        }}
      />
    </aside>
  );
}

/** Back and forward through the chats and pages visited, like a browser's. */
function HistoryButtons() {
  const aui = useAui();
  const { stack, index } = useVisits();
  const go = (delta: -1 | 1) => {
    const place = step(delta);
    if (!place) return;
    if (place.kind === "page") {
      if (isPageKey(place.key)) openPage(place.key);
      return;
    }
    showChat();
    // A new chat left empty is gone by now, so going back to it opens a fresh one.
    Promise.resolve()
      .then(() => aui.threads().switchToThread(place.id))
      .catch(() => aui.threads().switchToNewThread());
  };
  return (
    <>
      <TooltipIconButton
        tooltip="Back"
        disabled={index <= 0}
        onClick={() => go(-1)}
      >
        <ArrowLeftIcon />
      </TooltipIconButton>
      <TooltipIconButton
        tooltip="Forward"
        disabled={index >= stack.length - 1}
        onClick={() => go(1)}
      >
        <ArrowRightIcon />
      </TooltipIconButton>
    </>
  );
}

/** The sidebar's edge: drag it, or focus it and use the arrow keys; a double-click resets the width. */
function ResizeHandle({
  width,
  onDrag,
  onCommit,
}: {
  width: number;
  /** The width while dragging, or null to drop the drag. */
  onDrag: (width: number | null) => void;
  onCommit: (width: number) => void;
}) {
  const start = useRef<{ x: number; width: number } | null>(null);
  const dragged = (x: number) =>
    start.current
      ? clampWidth(start.current.width + x - start.current.x)
      : width;
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-controls={CHAT_SIDEBAR_ID}
      aria-valuemin={SIDEBAR_WIDTH.min}
      aria-valuemax={SIDEBAR_WIDTH.max}
      aria-valuenow={width}
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        if (start.current) onDrag(dragged(event.clientX));
      }}
      onPointerUp={(event) => {
        if (!start.current) return;
        onCommit(dragged(event.clientX));
        start.current = null;
      }}
      onPointerCancel={() => {
        start.current = null;
        onDrag(null);
      }}
      onDoubleClick={() => onCommit(SIDEBAR_WIDTH.initial)}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 48 : 16;
        const next =
          event.key === "ArrowLeft"
            ? width - step
            : event.key === "ArrowRight"
              ? width + step
              : event.key === "Home"
                ? SIDEBAR_WIDTH.min
                : event.key === "End"
                  ? SIDEBAR_WIDTH.max
                  : null;
        if (next === null) return;
        event.preventDefault();
        onCommit(next);
      }}
      className="group/resize absolute inset-y-0 -end-1.5 z-10 flex w-3 cursor-col-resize touch-none justify-center outline-none select-none"
    >
      <span className="group-hover/resize:bg-foreground/15 group-focus-visible/resize:bg-foreground/30 group-active/resize:bg-foreground/30 h-full w-px transition-colors" />
    </div>
  );
}

/** A sidebar row that opens a page in place of the chat. */
function PageRow({
  pageKey,
  current,
  onPicked,
}: {
  pageKey: PageKey;
  current: PageKey | null;
  onPicked: () => void;
}) {
  const entry = PAGES.find((item) => item.key === pageKey)!;
  const Icon = entry.icon;
  const active = current === pageKey;
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      className={cn(rowButton, active ? field : "hover:bg-foreground/[0.03]")}
      onClick={() => {
        openPage(pageKey);
        onPicked();
      }}
    >
      <Icon className="text-muted-foreground size-3.5 shrink-0" />
      {entry.label}
    </button>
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
              <Dialog.Close className={quietButton}>Cancel</Dialog.Close>
              <button type="submit" className={primaryButton}>
                Save
              </button>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
