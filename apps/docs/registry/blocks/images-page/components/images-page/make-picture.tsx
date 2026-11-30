"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useRef, useState, type RefObject } from "react";
import {
  EmptyStateSuggestion,
  EmptyStateSuggestions,
} from "@/components/assistant-ui/elements/empty-state";
import {
  field,
  inkButton,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import { PICTURE_KINDS } from "../../lib/picture-kinds";

const makeButton = cn(
  inkButton,
  "flex h-8 items-center rounded-full px-3.5 text-xs font-medium disabled:pointer-events-none disabled:opacity-30",
);

const cancelButton =
  "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 h-8 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.96]";

/** A dialog with a prompt field and the kinds of picture; a kind fills the field so it can be changed before making. */
export function MakePictureDialog({
  open,
  onOpenChange,
  onMake,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMake: (prompt: string) => void;
  /** The control that opened the dialog, which gets focus back when it closes. */
  returnFocus: () => HTMLElement | null;
}) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/40 duration-150 motion-reduce:animate-none" />
        <Dialog.Popup
          initialFocus={input}
          finalFocus={() => returnFocus() ?? true}
          className={cn(
            paper,
            "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-[20px] p-4 duration-150 outline-none motion-reduce:animate-none",
          )}
        >
          <MakePictureForm
            input={input}
            onMake={(prompt) => {
              onOpenChange(false);
              onMake(prompt);
            }}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function MakePictureForm({
  input,
  onMake,
}: {
  input: RefObject<HTMLInputElement | null>;
  onMake: (prompt: string) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const asked = prompt.trim();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (asked) onMake(asked);
      }}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1">
        <Dialog.Title className="text-[13.5px] font-medium tracking-normal">
          New picture
        </Dialog.Title>
        <Dialog.Description className="text-muted-foreground text-[13px]">
          Describe one, or start from a kind of picture. It opens in a new chat,
          where you can keep changing it.
        </Dialog.Description>
      </div>
      <input
        ref={input}
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        placeholder="Describe a picture"
        aria-label="Describe a picture"
        className={cn(
          field,
          "placeholder:text-muted-foreground focus-visible:ring-foreground/20 rounded-xl px-3 py-2.5 text-[13.5px] outline-none focus-visible:ring-1",
        )}
      />
      <EmptyStateSuggestions
        aria-label="Kinds of picture"
        role="group"
        className="justify-start"
      >
        {PICTURE_KINDS.map((kind, index) => (
          <EmptyStateSuggestion
            key={kind.command}
            index={index}
            onClick={() => {
              setPrompt(kind.prompt);
              input.current?.focus();
            }}
          >
            {kind.title}
          </EmptyStateSuggestion>
        ))}
      </EmptyStateSuggestions>
      <div className="flex justify-end gap-1 pt-1">
        <Dialog.Close className={cancelButton}>Cancel</Dialog.Close>
        <button type="submit" disabled={!asked} className={makeButton}>
          Make picture
        </button>
      </div>
    </form>
  );
}
