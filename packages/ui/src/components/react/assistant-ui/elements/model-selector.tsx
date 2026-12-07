"use client";

import { type ComponentPropsWithoutRef } from "react";
import type { VariantProps } from "class-variance-authority";
import { ChevronDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import * as Shared from "./model-selector.shared";
import * as CommandParts from "@/components/ui/command";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Radio } from "@base-ui/react/radio";

import {
  useLazyFlipSide,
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
  const { side: renderedSide, popupRef } =
    useLazyFlipSide<NonNullable<ModelSelectorContentProps["side"]>>();
  return (
    <PopoverContent
      ref={popupRef}
      data-slot="model-selector-content"
      align={align}
      side={renderedSide ?? side ?? "bottom"}
      sideOffset={sideOffset}
      className={cn(
        "bg-popover w-72 min-w-(--anchor-width) overflow-hidden rounded-xl p-0",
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
  onKeyDownCapture,
  ...props
}: Shared.ModelSelectorEffortProps) {
  const { efforts, effort, setEffort } = useModelSelectorEfforts();

  if (!efforts?.length) return null;

  return (
    <Shared.EffortRow
      label={label}
      className={className}
      onKeyDownCapture={(e) => {
        onKeyDownCapture?.(e);
        if (e.defaultPrevented) return;
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        // Base UI's RadioGroup composite claims vertical arrows for roving
        // focus (orientation "both", not configurable), so intercept them in
        // capture and hand the keypress to cmdk: the model list owns vertical
        // navigation, and cmdk's Enter is inert while a radio has focus.
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        const input = e.currentTarget
          .closest("[cmdk-root]")
          ?.querySelector<HTMLInputElement>("[cmdk-input]");
        if (!input) return;
        e.preventDefault();
        e.stopPropagation();
        input.focus();
        input.dispatchEvent(new KeyboardEvent("keydown", e.nativeEvent));
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") return;
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        // Base UI's radio composite ignores Home/End and cmdk's Command
        // root would claim them to jump the model list; move radio focus
        // here so only the radiogroup reacts.
        if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          e.stopPropagation();
          const radios = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              '[role="radio"]:not([data-disabled])',
            ),
          );
          (e.key === "Home" ? radios[0] : radios[radios.length - 1])?.focus();
        }
      }}
      {...props}
    >
      <RadioGroup
        value={effort ?? ""}
        onValueChange={setEffort}
        aria-label={typeof label === "string" ? label : "Reasoning effort"}
        className="flex items-center gap-0.5"
      >
        {efforts.map((option) => (
          <Radio.Root
            key={option.id}
            value={option.id}
            className={cn(
              "focus-visible:ring-ring/50 text-muted-foreground hover:bg-muted hover:text-foreground rounded-md px-2 py-1 text-xs transition-colors outline-none focus-visible:ring-1",
              "data-checked:bg-accent data-checked:text-accent-foreground data-checked:font-medium",
            )}
          >
            {option.name}
          </Radio.Root>
        ))}
      </RadioGroup>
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
