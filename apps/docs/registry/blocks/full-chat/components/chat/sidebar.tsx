"use client";

import { useAui, useAuiState } from "@assistant-ui/react";
import { Dialog } from "@base-ui/react/dialog";
import {
  BookOpenIcon,
  FlagIcon,
  LifeBuoyIcon,
  SearchIcon,
  SquarePenIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackgroundInbox,
  type BackgroundRun,
} from "@/components/assistant-ui/elements/background-inbox";
import {
  field,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { ThreadList } from "@/components/assistant-ui/elements/thread-list";
import { since, useChatTimes } from "../../lib/activity";
import {
  backgroundJobs,
  collectBackgroundJob,
  type BackgroundJob,
} from "../../lib/background";
import { useStore } from "../../lib/store";
import { cn } from "@/lib/utils";
import { helpOpen } from "./help-widget";
import { NavUser } from "./nav-user";
import { openOverlay, openPrompts, tourStep } from "./overlays";
import { iconButton, primaryButton, quietButton, rowButton } from "./ui";

export const CHAT_SIDEBAR_ID = "chat-sidebar";

export function useChats() {
  const ids = useAuiState((s) => s.threads.threadIds);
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
  const chats = useChats();
  const empty = useAuiState((s) => s.thread.isEmpty);
  const touring = useStore(tourStep) !== null && empty;
  const [renaming, setRenaming] = useState<{ id: string; title: string }>();
  const threads = chats.map((chat) => ({
    id: chat.id,
    title: chat.title,
    time: since(chat.at),
  }));

  return (
    <aside
      id={CHAT_SIDEBAR_ID}
      aria-label="Chats"
      className={cn(
        "bg-background flex flex-col",
        overlay
          ? "absolute inset-0 z-30"
          : "border-border/60 w-64 shrink-0 border-e",
      )}
    >
      <div className="flex h-12 shrink-0 items-center gap-1 px-2">
        <button
          type="button"
          aria-current={(onNewChat && !touring) || undefined}
          className={cn(
            rowButton,
            "flex-1",
            onNewChat && !touring ? field : "hover:bg-foreground/[0.03]",
          )}
          onClick={() => {
            aui.threads().switchToNewThread();
            onPicked();
          }}
        >
          <SquarePenIcon className="text-muted-foreground size-3.5 shrink-0" />
          New chat
        </button>
        <button
          type="button"
          aria-label="Search chats"
          onClick={() => openOverlay("search")}
          className={iconButton}
        >
          <SearchIcon />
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
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 pb-3">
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
        <Inbox onPicked={onPicked} />
      </div>
      <div className="border-border/60 flex shrink-0 flex-col gap-0.5 border-t p-2">
        <button
          type="button"
          aria-current={touring || undefined}
          className={cn(
            rowButton,
            touring ? field : "hover:bg-foreground/[0.03]",
          )}
          onClick={() => {
            aui.threads().switchToNewThread();
            tourStep.set(0);
            onPicked();
          }}
        >
          <FlagIcon className="text-muted-foreground size-3.5 shrink-0" />
          Getting started
        </button>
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
          className={cn(rowButton, "hover:bg-foreground/[0.03] max-md:hidden")}
          onClick={() => helpOpen.set(!helpOpen.get())}
        >
          <LifeBuoyIcon className="text-muted-foreground size-3.5 shrink-0" />
          Help
        </button>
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
    </aside>
  );
}

const elapsed = (ms: number) => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

function toRun(job: BackgroundJob, now: number): BackgroundRun {
  const ran = now - job.startedAt;
  if (job.failed)
    return {
      id: job.id,
      title: job.title,
      state: "failed",
      elapsed: elapsed(ran),
    };
  if (ran < job.durationMs)
    return {
      id: job.id,
      title: job.title,
      state: "running",
      elapsed: elapsed(ran),
    };
  return {
    id: job.id,
    title: job.title,
    state: "ready",
    elapsed: elapsed(job.durationMs),
    summary: job.summary,
  };
}

/** Work handed off to run in the background, collected back into its chat. */
function Inbox({ onPicked }: { onPicked: () => void }) {
  const aui = useAui();
  const jobs = useStore(backgroundJobs);
  const ids = useAuiState((s) => s.threads.threadIds);
  const mainId = useAuiState((s) => s.threads.mainThreadId);
  const loading = useAuiState((s) => s.thread.isLoading);
  const open = jobs.filter((job) => !job.collected);
  // Switching chats finishes a moment later, so the result waits for its chat to open.
  const delivering = useRef<BackgroundJob | null>(null);

  const deliver = useCallback(
    (job: BackgroundJob) => {
      aui.thread().append({
        role: "assistant",
        content: [
          { type: "text", text: `${job.title}: done.\n\n${job.summary}` },
        ],
        startRun: false,
      });
      collectBackgroundJob(job.id);
    },
    [aui],
  );

  useEffect(() => {
    const job = delivering.current;
    if (!job || job.threadId !== mainId || loading) return;
    delivering.current = null;
    deliver(job);
  }, [mainId, loading, deliver]);

  if (open.length === 0) return null;
  return (
    <section aria-label="Background" className="flex flex-col gap-2 px-1">
      <span className={cn(mono, "text-muted-foreground px-2")}>background</span>
      <InboxRuns
        jobs={open}
        onCollect={(job) => {
          onPicked();
          if (job.threadId === mainId || !ids.includes(job.threadId)) {
            deliver(job);
            return;
          }
          delivering.current = job;
          aui.threads().switchToThread(job.threadId);
        }}
      />
    </section>
  );
}

/** The jobs with their running clocks; mounted only while there are jobs. */
function InboxRuns({
  jobs,
  onCollect,
}: {
  jobs: readonly BackgroundJob[];
  onCollect: (job: BackgroundJob) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const running = jobs.some((job) => now - job.startedAt < job.durationMs);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  return (
    <BackgroundInbox
      className="max-w-none"
      runs={jobs.map((job) => toRun(job, now))}
      onCollect={(id) => {
        const job = jobs.find((entry) => entry.id === id);
        if (job && now - job.startedAt >= job.durationMs) onCollect(job);
      }}
    />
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
