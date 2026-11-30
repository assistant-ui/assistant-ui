"use client";

import {
  AssistantRuntimeProvider,
  AuiIf,
  ComposerPrimitive,
  MessagePrimitive,
  ThreadListItemMorePrimitive,
  ThreadListItemPrimitive,
  ThreadListPrimitive,
  ThreadPrimitive,
  useAui,
  useAuiState,
  useExternalStoreRuntime,
  type AppendMessage,
  type ExternalStoreThreadData,
  type ThreadMessageLike,
} from "@assistant-ui/react";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  ArrowUpIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import {
  field,
  floating,
  ghostButton,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

type DemoThread = {
  id: string;
  title: string | undefined;
  status: "regular" | "archived";
  messages: ThreadMessageLike[];
};

const exchange = (
  id: string,
  question: string,
  answer: string,
): ThreadMessageLike[] => [
  {
    id: `${id}-q`,
    role: "user",
    content: question,
    createdAt: new Date("2026-03-02T09:00:00Z"),
  },
  {
    id: `${id}-a`,
    role: "assistant",
    content: answer,
    createdAt: new Date("2026-03-02T09:00:03Z"),
  },
];

const SEED: DemoThread[] = [
  {
    id: "lisbon",
    title: "Lisbon itinerary",
    status: "regular",
    messages: exchange(
      "lisbon",
      "Three days in Lisbon, what should I not miss?",
      "Alfama at sunset, the tram 28 early in the morning, and a day trip to Sintra.",
    ),
  },
  {
    id: "bike",
    title: "Bike tire pressure",
    status: "regular",
    messages: exchange(
      "bike",
      "What pressure for 32 mm road tires?",
      "Around 60 to 70 psi for a 75 kg rider; go lower on rough roads.",
    ),
  },
  {
    id: "lease",
    title: "Lease questions",
    status: "regular",
    messages: exchange(
      "lease",
      "Can my landlord raise rent mid-lease?",
      "Not unless the lease allows it. A fixed-term lease locks the rent until it ends.",
    ),
  },
  {
    id: "tax",
    title: "2025 tax checklist",
    status: "archived",
    messages: exchange(
      "tax",
      "What documents do I need for my taxes?",
      "Income statements, deduction receipts, and last year's return.",
    ),
  },
];

const textOf = (message: AppendMessage) =>
  message.content
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");

function useDemoThreads() {
  const [threads, setThreads] = useState(SEED);
  const [currentId, setCurrentId] = useState("lisbon");
  const [isRunning, setIsRunning] = useState(false);
  const counter = useRef(0);
  const current = threads.find((thread) => thread.id === currentId);

  const update = (id: string, change: (thread: DemoThread) => DemoThread) =>
    setThreads((all) =>
      all.map((thread) => (thread.id === id ? change(thread) : thread)),
    );

  const toData = <S extends "regular" | "archived">(status: S) =>
    threads
      .filter((thread) => thread.status === status)
      .map((thread): ExternalStoreThreadData<S> => ({
        id: thread.id,
        status,
        ...(thread.title !== undefined ? { title: thread.title } : {}),
      }));

  return useExternalStoreRuntime<ThreadMessageLike>({
    messages: current?.messages ?? [],
    isRunning,
    convertMessage: (message) => message,
    onNew: async (message) => {
      const id = currentId;
      const text = textOf(message);
      counter.current += 1;
      const n = counter.current;
      update(id, (thread) => ({
        ...thread,
        title: thread.title ?? text.slice(0, 32),
        messages: [
          ...thread.messages,
          { id: `${id}-u${n}`, role: "user", content: text },
        ],
      }));
      setIsRunning(true);
      await new Promise((resolve) => setTimeout(resolve, 500));
      update(id, (thread) => ({
        ...thread,
        messages: [
          ...thread.messages,
          {
            id: `${id}-r${n}`,
            role: "assistant",
            content: "Noted. This reply is scripted for the demo.",
          },
        ],
      }));
      setIsRunning(false);
    },
    adapters: {
      threadList: {
        threadId: currentId,
        threads: toData("regular"),
        archivedThreads: toData("archived"),
        onSwitchToNewThread: () => {
          counter.current += 1;
          const id = `new-${counter.current}`;
          setThreads((all) => [
            { id, title: undefined, status: "regular", messages: [] },
            ...all,
          ]);
          setCurrentId(id);
        },
        onSwitchToThread: (id) => setCurrentId(id),
        onRename: (id, title) => update(id, (thread) => ({ ...thread, title })),
        onArchive: (id) =>
          update(id, (thread) => ({ ...thread, status: "archived" })),
        onUnarchive: (id) =>
          update(id, (thread) => ({ ...thread, status: "regular" })),
        onDelete: (id) => {
          setThreads((all) => all.filter((thread) => thread.id !== id));
          if (id === currentId) {
            const next = threads.find(
              (thread) => thread.id !== id && thread.status === "regular",
            );
            setCurrentId(next?.id ?? "lisbon");
          }
        },
      },
    },
  });
}

const menuItem =
  "flex cursor-default items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] outline-none select-none data-[highlighted]:bg-foreground/[0.06] [&_svg]:size-3.5 [&_svg]:text-muted-foreground";

function RenameInput({ onDone }: { onDone: () => void }) {
  const aui = useAui();
  const title = useAuiState((s) => s.threadListItem.title ?? "");
  const [value, setValue] = useState(title);
  const commit = () => {
    const next = value.trim();
    if (next && next !== title) aui.threadListItem().rename(next);
    onDone();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") commit();
    if (event.key === "Escape") onDone();
  };
  return (
    <input
      // oxlint-disable-next-line jsx-a11y/no-autofocus -- the field replaces the title the user chose to rename
      autoFocus
      aria-label="Chat title"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={commit}
      className="bg-background dark:bg-foreground/10 ring-foreground/20 min-w-0 flex-1 rounded-lg px-2 py-1 text-[13px] ring-1 outline-none"
    />
  );
}

function ThreadItem({ archived }: { archived: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const startRename = useRef(false);

  return (
    <ThreadListItemPrimitive.Root className="group hover:bg-foreground/[0.04] data-[active]:bg-foreground/[0.06] flex items-center gap-0.5 rounded-xl pe-0.5">
      {renaming ? (
        <div className="flex flex-1 p-0.5">
          <RenameInput onDone={() => setRenaming(false)} />
        </div>
      ) : (
        <ThreadListItemPrimitive.Trigger className="focus-visible:ring-foreground/20 min-w-0 flex-1 truncate rounded-xl px-2.5 py-1.5 text-start text-[13px] outline-none focus-visible:ring-1">
          <ThreadListItemPrimitive.Title fallback="New chat" />
        </ThreadListItemPrimitive.Trigger>
      )}
      <ThreadListItemMorePrimitive.Root sharedFocusGroup>
        <ThreadListItemMorePrimitive.Trigger
          aria-label="Chat actions"
          className={cn(
            ghostButton,
            "size-7 shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100 [&_svg]:size-3.5",
          )}
        >
          <MoreHorizontalIcon aria-hidden />
        </ThreadListItemMorePrimitive.Trigger>
        <ThreadListItemMorePrimitive.Content
          side="bottom"
          align="end"
          onCloseAutoFocus={(event) => {
            if (startRename.current) event.preventDefault();
            startRename.current = false;
          }}
          className={cn(
            floating,
            "z-50 flex min-w-36 flex-col gap-0.5 rounded-2xl p-1.5 shadow-lg",
          )}
        >
          <ThreadListItemMorePrimitive.Item
            className={menuItem}
            onSelect={() => {
              startRename.current = true;
              setRenaming(true);
            }}
          >
            <PencilIcon aria-hidden />
            Rename
          </ThreadListItemMorePrimitive.Item>
          {archived ? (
            <ThreadListItemPrimitive.Unarchive asChild>
              <ThreadListItemMorePrimitive.Item className={menuItem}>
                <ArchiveRestoreIcon aria-hidden />
                Unarchive
              </ThreadListItemMorePrimitive.Item>
            </ThreadListItemPrimitive.Unarchive>
          ) : (
            <ThreadListItemPrimitive.Archive asChild>
              <ThreadListItemMorePrimitive.Item className={menuItem}>
                <ArchiveIcon aria-hidden />
                Archive
              </ThreadListItemMorePrimitive.Item>
            </ThreadListItemPrimitive.Archive>
          )}
          <ThreadListItemMorePrimitive.Separator className="bg-foreground/10 mx-1 my-1 h-px" />
          <ThreadListItemPrimitive.Delete asChild>
            <ThreadListItemMorePrimitive.Item
              className={cn(
                menuItem,
                "text-red-600 dark:text-red-400 [&_svg]:text-current",
              )}
            >
              <Trash2Icon aria-hidden />
              Delete
            </ThreadListItemMorePrimitive.Item>
          </ThreadListItemPrimitive.Delete>
        </ThreadListItemMorePrimitive.Content>
      </ThreadListItemMorePrimitive.Root>
    </ThreadListItemPrimitive.Root>
  );
}

function Conversation() {
  return (
    <ThreadPrimitive.Root className="flex min-h-0 flex-1 flex-col">
      <ThreadPrimitive.Viewport className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4">
        <AuiIf condition={(s) => s.thread.isEmpty}>
          <p className="text-muted-foreground m-auto text-xs">
            Send a message to name this chat.
          </p>
        </AuiIf>
        <ThreadPrimitive.Messages>
          {({ message }) =>
            message.role === "user" ? (
              <MessagePrimitive.Root className="flex justify-end">
                <div
                  className={cn(
                    field,
                    "max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed",
                  )}
                >
                  <MessagePrimitive.Parts />
                </div>
              </MessagePrimitive.Root>
            ) : (
              <MessagePrimitive.Root className="text-[13.5px] leading-relaxed">
                <MessagePrimitive.Parts />
              </MessagePrimitive.Root>
            )
          }
        </ThreadPrimitive.Messages>
        <ThreadPrimitive.ViewportFooter className="bg-background dark:bg-popover sticky bottom-0 mt-auto pt-2 pb-4">
          <ComposerPrimitive.Root
            className={cn(field, "flex items-end gap-1.5 rounded-2xl p-1.5")}
          >
            <ComposerPrimitive.Input
              rows={1}
              aria-label="Message"
              placeholder="Message"
              className="placeholder:text-muted-foreground max-h-20 min-h-8 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13.5px] outline-none"
            />
            <ComposerPrimitive.Send
              aria-label="Send"
              className={cn(
                inkButton,
                "flex size-8 shrink-0 items-center justify-center rounded-full disabled:opacity-30",
              )}
            >
              <ArrowUpIcon aria-hidden className="size-4" />
            </ComposerPrimitive.Send>
          </ComposerPrimitive.Root>
        </ThreadPrimitive.ViewportFooter>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  );
}

export function ThreadListPrimitiveDemo() {
  const runtime = useDemoThreads();

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <div
        className={cn(
          paper,
          "@container flex h-[460px] w-full max-w-2xl overflow-hidden rounded-[20px]",
        )}
      >
        <div className="flex w-full flex-col @lg:flex-row">
          <ThreadListPrimitive.Root
            aria-label="Chats"
            className="border-foreground/10 flex max-h-48 shrink-0 flex-col gap-0.5 overflow-y-auto border-b p-2 @lg:max-h-none @lg:w-52 @lg:border-e @lg:border-b-0"
          >
            <ThreadListPrimitive.New className="hover:bg-foreground/[0.04] data-[active]:bg-foreground/[0.06] focus-visible:ring-foreground/20 mb-1 flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[13px] outline-none focus-visible:ring-1">
              <PlusIcon aria-hidden className="size-3.5" />
              New chat
            </ThreadListPrimitive.New>
            <ThreadListPrimitive.Items>
              {() => <ThreadItem archived={false} />}
            </ThreadListPrimitive.Items>
            <AuiIf condition={(s) => s.threads.archivedThreadIds.length > 0}>
              <h3 className="text-muted-foreground px-2.5 pt-3 pb-1 text-xs">
                Archived
              </h3>
              <ThreadListPrimitive.Items archived>
                {() => <ThreadItem archived />}
              </ThreadListPrimitive.Items>
            </AuiIf>
          </ThreadListPrimitive.Root>
          <Conversation />
        </div>
      </div>
    </AssistantRuntimeProvider>
  );
}
