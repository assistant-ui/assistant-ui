"use client";

import type {
  ComponentPropsWithoutRef,
  FC,
  KeyboardEvent,
  ReactNode,
} from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { CheckIcon } from "lucide-react";
import type * as CommandParts from "@/components/ui/command";
import { cn } from "@/lib/utils";
import {
  ModelSelectorContext,
  useModelSelectorContext,
  useModelSelectorState,
  type ModelOption,
  type ModelSelectorStateProps,
} from "../utils/model-selection";

export type ModelSelectorRootProps = ModelSelectorStateProps & {
  children: ReactNode;
};

export const modelSelectorTriggerVariants = cva(
  "focus-visible:ring-ring/50 flex w-fit items-center justify-between gap-2 overflow-hidden rounded-md text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-1 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        outline:
          "border-input hover:bg-accent hover:text-accent-foreground border bg-transparent",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        muted: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
      },
      size: {
        default: "h-9 px-3 py-2",
        sm: "h-8 px-2.5 py-1.5 text-xs",
        lg: "h-10 px-4 py-2.5",
      },
    },
    defaultVariants: {
      variant: "outline",
      size: "default",
    },
  },
);

export function useModelSelectorTriggerProps<
  E extends KeyboardEvent<HTMLButtonElement>,
>(
  { variant, size }: VariantProps<typeof modelSelectorTriggerVariants>,
  className: Parameters<typeof cn>[number],
  onKeyDown: ((event: E) => void) | undefined,
) {
  const { setOpen, selectedModel, efforts, effort } = useModelSelectorContext();
  const effortName =
    effort !== undefined
      ? efforts?.find((item) => item.id === effort)?.name
      : undefined;

  return {
    "data-slot": "model-selector-trigger",
    "data-variant": variant ?? "outline",
    "data-size": size ?? "default",
    role: "combobox",
    "aria-label": selectedModel
      ? `Model: ${selectedModel.name}${effortName ? ` ${effortName}` : ""}`
      : "Select model",
    "aria-haspopup": "listbox" as const,
    className: cn(modelSelectorTriggerVariants({ variant, size }), className),
    onKeyDown: (e: E) => {
      onKeyDown?.(e);
      if (e.defaultPrevented) return;
      // ARIA combobox: arrows open the listbox from a focused trigger.
      // Popover leaves this to the consumer.
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setOpen(true);
      }
    },
  };
}

export type ModelSelectorValueProps = {
  placeholder?: ReactNode;
  /** Show the active effort level next to the model name. */
  showEffort?: boolean;
  className?: string;
};

function ModelIcon({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-3.5",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ModelSelectorValue({
  placeholder = "Select model",
  showEffort = true,
  className,
}: ModelSelectorValueProps) {
  const { selectedModel, efforts, effort } = useModelSelectorContext();

  if (!selectedModel) {
    return (
      <span
        data-slot="model-selector-value"
        className={cn("text-muted-foreground", className)}
      >
        {placeholder}
      </span>
    );
  }

  const effortName =
    showEffort && effort !== undefined
      ? efforts?.find((e) => e.id === effort)?.name
      : undefined;

  return (
    <span
      data-slot="model-selector-value"
      className={cn("flex min-w-0 items-center gap-2", className)}
    >
      {selectedModel.icon && <ModelIcon>{selectedModel.icon}</ModelIcon>}
      <span className="truncate font-medium">{selectedModel.name}</span>
      {effortName && (
        <span className="text-muted-foreground min-w-7.5 truncate text-center">
          {effortName}
        </span>
      )}
    </span>
  );
}

export type ModelSelectorEffortProps = ComponentPropsWithoutRef<"div"> & {
  label?: ReactNode;
};

export function EffortRow({
  className,
  label,
  children,
  ...props
}: ModelSelectorEffortProps) {
  return (
    <div
      data-slot="model-selector-effort"
      className={cn(
        "flex cursor-default items-center justify-between gap-3 border-t px-3 py-2",
        className,
      )}
      {...props}
    >
      <span className="text-muted-foreground text-xs">{label}</span>
      {children}
    </div>
  );
}

export type ModelSelectorSearchProps = ComponentPropsWithoutRef<
  typeof CommandParts.CommandInput
>;

export type ModelSelectorListProps = ComponentPropsWithoutRef<
  typeof CommandParts.CommandList
>;

export type ModelSelectorEmptyProps = ComponentPropsWithoutRef<
  typeof CommandParts.CommandEmpty
>;

export type ModelSelectorGroupProps = ComponentPropsWithoutRef<
  typeof CommandParts.CommandGroup
>;

export type ModelSelectorSeparatorProps = ComponentPropsWithoutRef<
  typeof CommandParts.CommandSeparator
>;

export type ModelSelectorItemProps = Omit<
  ComponentPropsWithoutRef<typeof CommandParts.CommandItem>,
  "value"
> & {
  model: ModelOption;
};

export function createModelSelectorParts(
  {
    Command,
    CommandInput,
    CommandList,
    CommandEmpty,
    CommandGroup,
    CommandSeparator,
    CommandItem,
  }: Pick<
    typeof CommandParts,
    | "Command"
    | "CommandInput"
    | "CommandList"
    | "CommandEmpty"
    | "CommandGroup"
    | "CommandSeparator"
    | "CommandItem"
  >,
  Popover: FC<{
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
  }>,
  ModelSelectorEffort: FC<ModelSelectorEffortProps>,
) {
  function ModelSelectorRoot({
    children,
    ...stateProps
  }: ModelSelectorRootProps) {
    const { open, setOpen, contextValue } = useModelSelectorState(stateProps);

    return (
      <ModelSelectorContext.Provider value={contextValue}>
        <Popover open={open ?? false} onOpenChange={setOpen}>
          {children}
        </Popover>
      </ModelSelectorContext.Provider>
    );
  }

  /**
   * Hidden input that anchors cmdk's keyboard navigation, keeping the list
   * keyboard-operable without a visible search box. ModelSelectorContent renders
   * one automatically when unfiltered.
   */
  function ModelSelectorFocusAnchor() {
    return (
      <div className="sr-only">
        <CommandInput readOnly aria-label="Model" />
      </div>
    );
  }

  function ModelSelectorCommand({
    searchable,
    children,
  }: {
    searchable?: boolean | undefined;
    children?: ReactNode;
  }) {
    const { value } = useModelSelectorContext();
    const unfiltered =
      searchable === false || (!searchable && children === undefined);

    return (
      <Command
        className="bg-transparent"
        shouldFilter={!unfiltered}
        {...(value !== undefined ? { defaultValue: value } : {})}
      >
        {unfiltered && <ModelSelectorFocusAnchor />}
        {children ?? (
          <>
            {searchable && <ModelSelectorSearch />}
            <ModelSelectorList />
            <ModelSelectorEffort />
          </>
        )}
      </Command>
    );
  }

  function ModelSelectorSearch({
    placeholder = "Search models...",
    ...props
  }: ModelSelectorSearchProps) {
    return (
      <CommandInput
        data-slot="model-selector-search"
        placeholder={placeholder}
        {...props}
      />
    );
  }

  function ModelSelectorList({
    className,
    children,
    ...props
  }: ModelSelectorListProps) {
    const { models } = useModelSelectorContext();

    return (
      <CommandList
        data-slot="model-selector-list"
        className={cn(
          "[scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden",
          className,
        )}
        {...props}
      >
        {children ?? (
          <>
            <ModelSelectorEmpty />
            <CommandGroup>
              {models.map((model) => (
                <ModelSelectorItem key={model.id} model={model} />
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    );
  }

  function ModelSelectorEmpty({ children, ...props }: ModelSelectorEmptyProps) {
    return (
      <CommandEmpty data-slot="model-selector-empty" {...props}>
        {children ?? "No models found."}
      </CommandEmpty>
    );
  }

  function ModelSelectorGroup(props: ModelSelectorGroupProps) {
    return <CommandGroup data-slot="model-selector-group" {...props} />;
  }

  function ModelSelectorSeparator(props: ModelSelectorSeparatorProps) {
    return <CommandSeparator data-slot="model-selector-separator" {...props} />;
  }

  function ModelSelectorItem({
    model,
    className,
    children,
    onSelect,
    ...props
  }: ModelSelectorItemProps) {
    const { value, setValue, setOpen } = useModelSelectorContext();
    const isSelected = value === model.id;

    return (
      <CommandItem
        data-slot="model-selector-item"
        value={model.id}
        keywords={[model.name, ...(model.keywords ?? [])]}
        {...(model.disabled ? { disabled: true } : undefined)}
        onSelect={(selectedValue) => {
          setValue(model.id);
          setOpen(false);
          onSelect?.(selectedValue);
        }}
        className={cn(
          "relative items-start gap-2 rounded-lg py-2 ps-3 pe-9 [&_svg:not([class*='size-'])]:size-3.5",
          className,
        )}
        {...props}
      >
        {children ?? (
          <>
            {model.icon && (
              <ModelIcon className="mt-[3px]">{model.icon}</ModelIcon>
            )}
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{model.name}</span>
              {model.description && (
                <span className="text-muted-foreground truncate text-xs">
                  {model.description}
                </span>
              )}
            </span>
          </>
        )}
        {isSelected && (
          <span className="absolute end-3 top-2.5 flex size-4 items-center justify-center">
            <CheckIcon className="size-4" />
          </span>
        )}
      </CommandItem>
    );
  }

  return {
    ModelSelectorCommand,
    ModelSelectorSearch,
    ModelSelectorList,
    ModelSelectorEmpty,
    ModelSelectorGroup,
    ModelSelectorSeparator,
    ModelSelectorItem,
    ModelSelectorFocusAnchor,
    ModelSelectorRoot,
  };
}
