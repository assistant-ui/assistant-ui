"use client";

import { type ComponentPropsWithoutRef } from "react";
import type { VariantProps } from "class-variance-authority";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/radix/popover";
import * as Shared from "./model-selector.shared";
import * as CommandParts from "@/components/ui/radix/command";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";

import {
  useLazyFlipSide,
  useModelSelectorContext,
  useModelSelectorEfforts,
} from "../utils/model-selection";

export {
  DEFAULT_EFFORT_OPTIONS,
  resolveModelEffort,
  useModelSelectorContext,
  useModelSelectorEfforts,
} from "../utils/model-selection";
export type {
  ModelOption,
  ModelSelectorEffortOption,
} from "../utils/model-selection";

export {
  ModelSelectorValue,
  modelSelectorTriggerVariants,
} from "./model-selector.shared";
export type {
  ModelSelectorRootProps,
  ModelSelectorValueProps,
  ModelSelectorSearchProps,
  ModelSelectorListProps,
  ModelSelectorEmptyProps,
  ModelSelectorGroupProps,
  ModelSelectorSeparatorProps,
  ModelSelectorItemProps,
  ModelSelectorEffortProps,
} from "./model-selector.shared";

function ModelSelectorRoot(props: Shared.ModelSelectorRootProps) {
  return <Shared.ModelSelectorRoot {...props} Popover={Popover} />;
}

function ModelSelectorFocusAnchor() {
  return <Shared.ModelSelectorFocusAnchor commands={CommandParts} />;
}

function ModelSelectorSearch(props: Shared.ModelSelectorSearchProps) {
  return <Shared.ModelSelectorSearch {...props} commands={CommandParts} />;
}

function ModelSelectorList(props: Shared.ModelSelectorListProps) {
  return <Shared.ModelSelectorList {...props} commands={CommandParts} />;
}

function ModelSelectorEmpty(props: Shared.ModelSelectorEmptyProps) {
  return <Shared.ModelSelectorEmpty {...props} commands={CommandParts} />;
}

function ModelSelectorGroup(props: Shared.ModelSelectorGroupProps) {
  return <Shared.ModelSelectorGroup {...props} commands={CommandParts} />;
}

function ModelSelectorSeparator(props: Shared.ModelSelectorSeparatorProps) {
  return <Shared.ModelSelectorSeparator {...props} commands={CommandParts} />;
}

function ModelSelectorItem(props: Shared.ModelSelectorItemProps) {
  return <Shared.ModelSelectorItem {...props} commands={CommandParts} />;
}

export type ModelSelectorTriggerProps = ComponentPropsWithoutRef<
  typeof PopoverTrigger
> &
  VariantProps<typeof Shared.modelSelectorTriggerVariants>;

function ModelSelectorTrigger({
  className,
  variant,
  size,
  children,
  onKeyDown,
  ...props
}: ModelSelectorTriggerProps) {
  const triggerProps = Shared.useModelSelectorTriggerProps(
    { variant, size },
    className,
    onKeyDown,
  );
  return (
    <PopoverTrigger {...triggerProps} {...props}>
      {children ?? <Shared.ModelSelectorValue />}
      <ChevronDownIcon className="size-4 opacity-50" />
    </PopoverTrigger>
  );
}

export type ModelSelectorContentProps = Omit<
  ComponentPropsWithoutRef<typeof PopoverContent>,
  "side"
> & {
  /**
   * Preferred side for the initial placement. Once the popover is open, the
   * rendered side takes over until it closes, so the popup does not jump
   * between sides while filtering resizes the list.
   */
  side?: ComponentPropsWithoutRef<typeof PopoverContent>["side"];
  searchable?: boolean;
};

function ModelSelectorContent({
  className,
  align = "start",
  side,
  sideOffset = 6,
  searchable,
  children,
  ...props
}: ModelSelectorContentProps) {
  const { open } = useModelSelectorContext();
  const { side: renderedSide, popupRef } = useLazyFlipSide(
    open,
    side ?? "bottom",
  );
  return (
    <PopoverContent
      ref={popupRef}
      data-slot="model-selector-content"
      align={align}
      side={renderedSide ?? side ?? "bottom"}
      sideOffset={sideOffset}
      className={cn(
        "bg-popover w-72 min-w-(--radix-popover-trigger-width) overflow-hidden rounded-xl p-0",
        className,
      )}
      {...props}
    >
      <Shared.ModelSelectorCommand
        commands={CommandParts}
        Effort={ModelSelectorEffort}
        searchable={searchable}
      >
        {children}
      </Shared.ModelSelectorCommand>
    </PopoverContent>
  );
}

function ModelSelectorEffort({
  label = "Thinking",
  className,
  onKeyDown,
  ...props
}: Shared.ModelSelectorEffortProps) {
  const { efforts, effort, setEffort } = useModelSelectorEfforts();

  if (!efforts?.length) return null;

  return (
    <Shared.EffortRow
      label={label}
      className={className}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        // cmdk's Command root claims Home/End to jump the model list; stop
        // them here so only the radiogroup reacts.
        if (e.key === "Home" || e.key === "End") e.stopPropagation();
        // Vertical arrows refocus cmdk's input before the event bubbles to
        // the Command root: the same keypress then moves the list highlight,
        // and Enter selects again (cmdk's Enter is inert while a radio has
        // focus, so the highlight would otherwise move with no way to act).
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.currentTarget
            .closest("[cmdk-root]")
            ?.querySelector<HTMLInputElement>("[cmdk-input]")
            ?.focus();
        }
      }}
      {...props}
    >
      <RadioGroupPrimitive.Root
        value={effort ?? ""}
        onValueChange={setEffort}
        orientation="horizontal"
        aria-label={typeof label === "string" ? label : "Reasoning effort"}
        className="flex items-center gap-0.5"
      >
        {efforts.map((option) => (
          <RadioGroupPrimitive.Item
            key={option.id}
            value={option.id}
            className={cn(
              "focus-visible:ring-ring/50 text-muted-foreground hover:bg-muted hover:text-foreground rounded-md px-2 py-1 text-xs transition-colors outline-none focus-visible:ring-1",
              "data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground data-[state=checked]:font-medium",
            )}
          >
            {option.name}
          </RadioGroupPrimitive.Item>
        ))}
      </RadioGroupPrimitive.Root>
    </Shared.EffortRow>
  );
}

export type ModelSelectorProps = Omit<
  Shared.ModelSelectorRootProps,
  "children"
> &
  VariantProps<typeof Shared.modelSelectorTriggerVariants> & {
    /** Render a search input above the model list. */
    searchable?: boolean;
    /** Alignment of the dropdown relative to the trigger. Use `"end"` when the
     * trigger sits at the right edge of its container. */
    align?: ModelSelectorContentProps["align"];
    className?: string;
    contentClassName?: string;
  };

export {
  ModelSelectorRoot,
  ModelSelectorTrigger,
  ModelSelectorContent,
  ModelSelectorSearch,
  ModelSelectorFocusAnchor,
  ModelSelectorList,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorSeparator,
  ModelSelectorItem,
  ModelSelectorEffort,
};
