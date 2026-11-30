"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useId, type RefObject } from "react";
import {
  field,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

export interface PromptDraft {
  id?: string;
  title: string;
  prompt: string;
  command: string;
}

const input = cn(
  field,
  "text-foreground/90 placeholder:text-muted-foreground focus-visible:ring-foreground/20 w-full rounded-xl px-3 py-2.5 text-[13.5px] outline-none focus-visible:ring-1",
);

const quietButton =
  "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 focus-visible:ring-foreground/20 h-8 rounded-full px-3.5 text-xs font-medium outline-none transition-[background-color,color,scale] duration-150 focus-visible:ring-1 active:scale-[0.96]";

/** Adds or edits one of the person's own prompts, as a small card over the page. */
export function PromptEditor({
  draft,
  onChange,
  onClose,
  onSave,
  onDelete,
  returnFocus,
}: {
  draft: PromptDraft | undefined;
  onChange: (draft: PromptDraft) => void;
  onClose: () => void;
  onSave: (draft: PromptDraft) => void;
  onDelete: (id: string) => void;
  returnFocus: RefObject<HTMLElement | null>;
}) {
  const id = useId();
  const editing = draft?.id !== undefined;
  const ready = !!draft?.title.trim() && !!draft.prompt.trim();
  const set = (patch: Partial<PromptDraft>) =>
    draft && onChange({ ...draft, ...patch });

  return (
    <Dialog.Root
      open={draft !== undefined}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/20 duration-150" />
        <Dialog.Popup
          finalFocus={() => returnFocus.current ?? true}
          className={cn(
            paper,
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[20px] p-4 duration-150 outline-none",
          )}
        >
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (draft && ready) onSave(draft);
            }}
          >
            <Dialog.Title className="text-[13.5px] font-medium tracking-normal">
              {editing ? "Edit prompt" : "New prompt"}
            </Dialog.Title>
            <label className="flex flex-col gap-1.5">
              <span className="text-muted-foreground text-xs">Name</span>
              <input
                value={draft?.title ?? ""}
                onChange={(event) => set({ title: event.target.value })}
                onFocus={(event) => {
                  if (editing) event.currentTarget.select();
                }}
                placeholder="Plan a weekend trip"
                className={input}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-muted-foreground text-xs">Prompt</span>
              <textarea
                value={draft?.prompt ?? ""}
                onChange={(event) => set({ prompt: event.target.value })}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    (event.metaKey || event.ctrlKey) &&
                    draft &&
                    ready
                  ) {
                    event.preventDefault();
                    onSave(draft);
                  }
                }}
                rows={6}
                placeholder="What the message says, word for word"
                aria-describedby={`${id}-hint`}
                className={cn(input, "min-h-32 resize-y leading-relaxed")}
              />
              <span id={`${id}-hint`} className="sr-only">
                Press Command or Control and Enter to save.
              </span>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-muted-foreground text-xs">
                Command (optional)
              </span>
              <span
                className={cn(
                  input,
                  "focus-within:ring-foreground/20 flex items-center gap-0.5 focus-within:ring-1",
                )}
              >
                <span aria-hidden className="text-muted-foreground">
                  /
                </span>
                <input
                  value={draft?.command ?? ""}
                  onChange={(event) => set({ command: event.target.value })}
                  placeholder="trip"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent outline-none"
                />
              </span>
            </label>
            <div className="flex items-center gap-2">
              {editing && (
                <button
                  type="button"
                  className={cn(
                    quietButton,
                    "hover:text-red-600 dark:hover:text-red-400",
                  )}
                  onClick={() => {
                    if (draft?.id) onDelete(draft.id);
                  }}
                >
                  Delete
                </button>
              )}
              <span className="flex-1" />
              <Dialog.Close className={quietButton}>Cancel</Dialog.Close>
              <button
                type="submit"
                disabled={!ready}
                className={cn(
                  inkButton,
                  "flex h-8 items-center rounded-full px-3.5 text-xs font-medium disabled:pointer-events-none disabled:opacity-40",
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
