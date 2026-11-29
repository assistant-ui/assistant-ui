"use client";

import { Select as BaseSelect } from "@base-ui/react/select";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import {
  fieldInteractive,
  floating,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  /** A short note on the right, like a count. */
  detail?: string;
}

/**
 * A pick-one list in the Elements' look: a soft field that opens the
 * floating menu panel. Base UI handles focus, typeahead and the arrow keys.
 */
export function Select({
  value,
  onValueChange,
  options,
  label,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SelectOption[];
  /** Read out for the trigger, which shows only the chosen option. */
  label: string;
  className?: string;
}) {
  return (
    <BaseSelect.Root
      value={value}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
      items={options.map((option) => ({
        value: option.value,
        label: option.label,
      }))}
    >
      <BaseSelect.Trigger
        aria-label={label}
        className={cn(
          fieldInteractive,
          "focus-visible:ring-foreground/20 flex h-9 min-w-0 items-center gap-2 rounded-xl px-3 text-[13px] outline-none focus-visible:ring-1",
          className,
        )}
      >
        <BaseSelect.Value className="min-w-0 flex-1 truncate text-start" />
        <BaseSelect.Icon
          render={
            <ChevronDownIcon className="text-muted-foreground size-3.5 shrink-0" />
          }
        />
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          side="bottom"
          align="end"
          sideOffset={6}
          alignItemWithTrigger={false}
          className="z-50 outline-none"
        >
          <BaseSelect.Popup
            className={cn(
              floating,
              "max-h-[min(20rem,var(--available-height))] min-w-[max(12rem,var(--anchor-width))] origin-(--transform-origin) overflow-y-auto rounded-2xl p-1.5 outline-none",
              "transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:transition-none",
            )}
          >
            <BaseSelect.List className="flex flex-col gap-0.5">
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  className="data-highlighted:bg-foreground/[0.04] data-selected:bg-foreground/[0.06] flex cursor-default items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13.5px] outline-none select-none"
                >
                  <BaseSelect.ItemText className="min-w-0 flex-1 truncate">
                    {option.label}
                  </BaseSelect.ItemText>
                  {option.detail && (
                    <span
                      className={cn(
                        mono,
                        "text-muted-foreground shrink-0 tabular-nums",
                      )}
                    >
                      {option.detail}
                    </span>
                  )}
                  <span className="flex w-4 shrink-0 justify-end">
                    <BaseSelect.ItemIndicator>
                      <CheckIcon className="size-3.5" />
                    </BaseSelect.ItemIndicator>
                  </span>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
