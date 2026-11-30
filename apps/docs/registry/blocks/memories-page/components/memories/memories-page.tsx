"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { BrainIcon, PencilIcon, PlusIcon, XIcon } from "lucide-react";
import {
  field,
  ghostButton,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/registry/blocks/full-chat/components/chat/confirm-dialog";
import {
  createButton,
  PageHeader,
  PageSearch,
} from "@/registry/blocks/full-chat/components/chat/page-header";
import {
  primaryButton,
  quietButton,
  textButton,
} from "@/registry/blocks/full-chat/components/chat/ui";
import {
  forgetAll,
  forgetMemory,
  loadMemories,
  rememberFacts,
  updateMemory,
  useMemories,
  useMemoriesLoaded,
  type Memory,
  type SeedMemory,
} from "../../lib/memories";

export interface MemoriesPageProps {
  /** Whether the assistant reads and saves memories. */
  enabled?: boolean;
  /** Shows the on/off switch; without it the page only reflects `enabled`. */
  onEnabledChange?: (enabled: boolean) => void;
  /** Makes a memory's source chat a link. */
  onOpenChat?: (chatId: string) => void;
  /** Sample memories saved only when nothing has ever been saved. */
  seed?: readonly SeedMemory[];
}

const iconButton = cn(ghostButton, "size-8 shrink-0 [&_svg]:size-4");

export function MemoriesPage({
  enabled = true,
  onEnabledChange,
  onOpenChat,
  seed,
}: MemoriesPageProps) {
  useEffect(() => loadMemories(seed), [seed]);
  const memories = useMemories();
  const loaded = useMemoriesLoaded();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? memories.filter(
        (memory) =>
          memory.text.toLowerCase().includes(needle) ||
          memory.source?.title?.toLowerCase().includes(needle),
      )
    : memories;

  const closeNew = () => {
    setAdding(false);
    requestAnimationFrame(() => newButton.current?.focus());
  };
  const saveNew = (text: string) => {
    const added = rememberFacts([text]);
    if (added.length === 0) {
      setNote("Already remembered.");
      return;
    }
    setNote("Remembered.");
    setQuery("");
    closeNew();
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Memories"
        description={
          enabled
            ? "What the assistant knows about you. It reads these in every chat and saves new ones as you talk."
            : "Memory is off. The assistant won't read these or save new ones until it's turned back on."
        }
      >
        <PageSearch
          value={query}
          onValueChange={setQuery}
          onKeyDown={(event) => {
            if (event.key === "Escape" && query) {
              event.preventDefault();
              setQuery("");
            }
          }}
          placeholder="Search memories"
        />
        <button
          ref={newButton}
          type="button"
          className={createButton}
          onClick={() => {
            setNote("");
            setAdding(true);
          }}
        >
          <PlusIcon aria-hidden />
          New memory
        </button>
      </PageHeader>

      {onEnabledChange ? (
        <MemorySwitch enabled={enabled} onEnabledChange={onEnabledChange} />
      ) : null}

      {loaded ? (
        <div className="flex flex-col gap-2">
          {memories.length > 0 ? (
            <div className="flex items-center gap-1.5 pl-3">
              <BrainIcon
                aria-hidden
                className="text-muted-foreground size-3.5"
              />
              <span
                aria-live="polite"
                className={cn(mono, "text-muted-foreground flex-1")}
              >
                {needle
                  ? `${shown.length} of ${memories.length}`
                  : `${memories.length} ${memories.length === 1 ? "memory" : "memories"}`}
              </span>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className={cn(textButton, "shrink-0")}
              >
                Forget everything
              </button>
            </div>
          ) : null}

          <p
            role="status"
            className="text-muted-foreground px-3 text-xs empty:hidden"
          >
            {note}
          </p>

          {adding || shown.length > 0 ? (
            <ul
              ref={listRef}
              tabIndex={-1}
              aria-label="Memories"
              className="flex flex-col outline-none"
            >
              {adding ? (
                <MemoryEditor
                  initial=""
                  label="New memory"
                  placeholder="Something to remember"
                  onChange={() => setNote("")}
                  onCancel={closeNew}
                  onSave={saveNew}
                />
              ) : null}
              {shown.map((memory) => (
                <MemoryRow
                  key={memory.id}
                  memory={memory}
                  onOpenChat={onOpenChat}
                  onForget={() => {
                    forgetMemory(memory.id);
                    listRef.current?.focus();
                  }}
                />
              ))}
            </ul>
          ) : memories.length === 0 ? (
            <Empty>
              Nothing remembered yet. Add one with New memory, or tell the
              assistant about yourself in a chat.
            </Empty>
          ) : (
            <Empty>
              No memories match “{query.trim()}”.{" "}
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-foreground/80 hover:text-foreground underline underline-offset-2"
              >
                Clear search
              </button>
            </Empty>
          )}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Forget everything?"
        description={`The assistant forgets all ${memories.length} ${memories.length === 1 ? "memory" : "memories"} and won't know any of it in new chats. This can't be undone.`}
        action="Forget everything"
        onConfirm={forgetAll}
      />
    </div>
  );
}

function MemorySwitch({
  enabled,
  onEnabledChange,
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
}) {
  const labelId = useId();
  return (
    <div
      className={cn(paper, "flex items-center gap-3 rounded-[20px] px-4 py-3")}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={labelId} className="text-[13px]">
          Memory
        </span>
        <span className="text-muted-foreground text-xs">
          Remember facts you share across chats
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-labelledby={labelId}
        onClick={() => onEnabledChange(!enabled)}
        className={cn(
          "focus-visible:ring-foreground/30 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 outline-none focus-visible:ring-1",
          enabled ? "bg-foreground/80" : "bg-foreground/15",
        )}
      >
        <span
          className={cn(
            "bg-background size-4 rounded-full transition-transform duration-200 motion-reduce:transition-none",
            enabled && "translate-x-4",
          )}
        />
      </button>
    </div>
  );
}

function MemoryEditor({
  initial,
  label,
  placeholder,
  onChange,
  onCancel,
  onSave,
}: {
  initial: string;
  label: string;
  placeholder?: string;
  onChange?: () => void;
  onCancel: () => void;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const node = fieldRef.current;
    if (!node) return;
    node.focus();
    node.setSelectionRange(node.value.length, node.value.length);
  }, []);

  const save = () => {
    if (text.trim()) onSave(text);
  };

  return (
    <li className="flex flex-col gap-2 rounded-xl px-1 py-2">
      <textarea
        ref={fieldRef}
        value={text}
        rows={2}
        maxLength={500}
        aria-label={label}
        placeholder={placeholder}
        onChange={(event) => {
          setText(event.target.value);
          onChange?.();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onCancel();
          } else if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            save();
          }
        }}
        className={cn(
          field,
          "placeholder:text-muted-foreground/70 focus-visible:ring-foreground/20 resize-none rounded-xl px-3 py-2.5 text-[13.5px] leading-relaxed outline-none focus-visible:ring-1",
        )}
      />
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} className={quietButton}>
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!text.trim()}
          className={cn(primaryButton, "disabled:opacity-40")}
        >
          Save
        </button>
      </div>
    </li>
  );
}

function MemoryRow({
  memory,
  onOpenChat,
  onForget,
}: {
  memory: Memory;
  onOpenChat: ((chatId: string) => void) | undefined;
  onForget: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setEditing(false);
    requestAnimationFrame(() => editRef.current?.focus());
  };

  if (editing) {
    return (
      <MemoryEditor
        initial={memory.text}
        label="Edit memory"
        onCancel={close}
        onSave={(text) => {
          updateMemory(memory.id, text);
          close();
        }}
      />
    );
  }

  const { chatId, title } = memory.source ?? {};
  return (
    <li className="group hover:bg-foreground/[0.03] flex items-start gap-2 rounded-xl py-2 pr-1 pl-3 transition-colors">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5">
        <p className="text-[13.5px] leading-relaxed break-words">
          {memory.text}
        </p>
        <p className="text-muted-foreground flex flex-wrap items-center gap-x-1 text-xs">
          <time dateTime={new Date(memory.createdAt).toISOString()}>
            {savedLabel(memory.createdAt)}
          </time>
          {title || chatId ? (
            <>
              <span aria-hidden>·</span>
              {onOpenChat && chatId ? (
                <button
                  type="button"
                  onClick={() => onOpenChat(chatId)}
                  className="hover:text-foreground focus-visible:text-foreground min-w-0 truncate rounded-sm underline-offset-2 outline-none hover:underline focus-visible:underline"
                >
                  From {title ?? "a chat"}
                </button>
              ) : (
                <span className="min-w-0 truncate">
                  From {title ?? "a chat"}
                </span>
              )}
            </>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 items-center transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0">
        <button
          ref={editRef}
          type="button"
          aria-label={`Edit "${memory.text}"`}
          onClick={() => setEditing(true)}
          className={iconButton}
        >
          <PencilIcon />
        </button>
        <button
          type="button"
          aria-label={`Forget "${memory.text}"`}
          onClick={onForget}
          className={iconButton}
        >
          <XIcon />
        </button>
      </div>
    </li>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="text-muted-foreground px-3 py-6 text-center text-[13px] leading-relaxed">
      {children}
    </p>
  );
}

const DAY = 86_400_000;

function savedLabel(createdAt: number) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = Math.ceil((start.getTime() - createdAt) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const date = new Date(createdAt);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === new Date().getFullYear()
      ? {}
      : { year: "numeric" }),
  });
}
