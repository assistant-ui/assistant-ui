"use client";

import type { ComponentProps } from "react";
import { AlertTriangleIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { field, inkButton, mono, paper } from "./surfaces";

export function EditMessage({
  value,
  discardedReplies,
  editing,
  onValueChange,
  onSave,
  onCancel,
  onStartEdit,
  className,
  ...props
}: Omit<
  ComponentProps<"div">,
  | "children"
  | "value"
  | "discardedReplies"
  | "editing"
  | "onValueChange"
  | "onSave"
  | "onCancel"
  | "onStartEdit"
> & {
  value: string;
  discardedReplies: number;
  editing: boolean;
  onValueChange?: (value: string) => void;
  onSave?: () => void;
  onCancel?: () => void;
  onStartEdit?: () => void;
}) {
  if (!editing) {
    const Bubble = onStartEdit ? "button" : "span";
    return (
      <div
        data-slot="edit-message"
        className={cn("flex w-full max-w-sm justify-end", className)}
        {...props}
      >
        <Bubble
          type={onStartEdit ? "button" : undefined}
          onClick={onStartEdit}
          className={cn(
            field,
            "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-start text-[13.5px] break-words",
            onStartEdit && "hover:bg-foreground/[0.07] transition-colors",
          )}
        >
          {value}
        </Bubble>
      </div>
    );
  }

  return (
    <div
      data-slot="edit-message"
      className={cn(
        paper,
        "flex w-full max-w-sm flex-col gap-3 rounded-[20px] p-3.5",
        className,
      )}

      {...props}
    >
      <textarea
        value={value}
        readOnly={!onValueChange}
        onChange={(event) => onValueChange?.(event.target.value)}
        rows={2}
        aria-label="Edit your message"
        className={cn(
          field,
          "text-foreground/90 focus-visible:ring-foreground/20 resize-none rounded-xl px-3 py-2.5 text-[13.5px] leading-relaxed outline-none focus-visible:ring-1",
        )}
      />

      {discardedReplies > 0 && (
        <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
          <AlertTriangleIcon className="size-3.5 shrink-0" />
          <span className={cn(mono, "tabular-nums")}>
            sending starts a new branch; {discardedReplies}{" "}
            {discardedReplies === 1 ? "reply stays" : "replies stay"} on the old
            one
          </span>
        </div>
      )}

      {(onCancel || onSave) && (
        <div className="flex items-center justify-end gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground/90 h-8 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,scale] duration-150 active:scale-[0.96]"
            >
              Cancel
            </button>
          )}
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              disabled={value.trim() === ""}
              className={cn(
                inkButton,
                "flex h-8 items-center rounded-full px-3.5 text-xs font-medium disabled:pointer-events-none disabled:opacity-25",
              )}
            >
              Send
            </button>
          )}
        </div>
      )}
    </div>
  );
}
