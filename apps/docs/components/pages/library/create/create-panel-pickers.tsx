"use client";

import {
  type ReactNode,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { SearchField } from "@/components/pages/library/section/section-search";
import type {
  ActionBarConfig,
  BuilderConfig,
  ComponentsConfig,
} from "@/components/pages/playground/types";
import { cn } from "@/lib/utils";
import type { CreateComponentGroup } from "./create-types";

const LARGE = "(min-width: 1024px)";

const subscribeLarge = (onChange: () => void) => {
  const query = window.matchMedia(LARGE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export function usePickerPlacement() {
  const large = useSyncExternalStore(
    subscribeLarge,
    () => window.matchMedia(LARGE).matches,
    () => false,
  );
  return large
    ? ({ side: "right", align: "start", sideOffset: 8 } as const)
    : ({ side: "bottom", align: "start", sideOffset: 4 } as const);
}

export const railRow =
  "hover:bg-foreground/[0.025] data-popup-open:bg-foreground/[0.06] focus-visible:ring-ring/50 flex h-12 w-full min-w-0 items-center gap-2 rounded-md px-3 text-start transition-colors outline-none focus-visible:ring-1 disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50";

export function RowContent({
  label,
  value,
  glyph,
}: {
  label: string;
  value: string;
  glyph?: ReactNode;
}) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-muted-foreground text-xs leading-4">{label}</span>
        <span className="text-foreground truncate text-[13px] leading-5 font-medium">
          {value}
        </span>
      </span>
      {glyph && (
        <span
          aria-hidden
          className="text-muted-foreground flex shrink-0 items-center"
        >
          {glyph}
        </span>
      )}
    </>
  );
}

export const compactTabsList =
  "*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8";

export function SwitchRow({
  label,
  checked,
  onCheckedChange,
  className,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div
      className={cn(
        "hover:bg-foreground/[0.025] flex h-8 items-center justify-between gap-3 rounded-md px-2",
        className,
      )}
    >
      <Label
        htmlFor={id}
        className="h-full flex-1 cursor-pointer text-[13px] font-normal"
      >
        {label}
      </Label>
      <Switch
        id={id}
        size="sm"
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next)}
      />
    </div>
  );
}

type ComponentFlag = {
  [K in keyof ComponentsConfig]: ComponentsConfig[K] extends boolean
    ? K
    : never;
}[keyof ComponentsConfig];

type Feature =
  | { label: string; flag: ComponentFlag }
  | { label: string; action: keyof ActionBarConfig };

const FEATURE_GROUPS: readonly { heading: string; items: Feature[] }[] = [
  {
    heading: "Messages",
    items: [
      { label: "Markdown", flag: "markdown" },
      { label: "Reasoning", flag: "reasoning" },
      { label: "Sources", flag: "sources" },
      { label: "Avatar", flag: "avatar" },
    ],
  },
  {
    heading: "Editing",
    items: [
      { label: "Attachments", flag: "attachments" },
      { label: "Edit message", flag: "editMessage" },
      { label: "Branch picker", flag: "branchPicker" },
    ],
  },
  {
    heading: "Actions",
    items: [
      { label: "Copy", action: "copy" },
      { label: "Reload", action: "reload" },
      { label: "Speak", action: "speak" },
      { label: "Feedback", action: "feedback" },
    ],
  },
  {
    heading: "Thread",
    items: [
      { label: "Welcome screen", flag: "threadWelcome" },
      { label: "Suggestions", flag: "suggestions" },
      { label: "Follow-up suggestions", flag: "followUpSuggestions" },
      { label: "Scroll to bottom", flag: "scrollToBottom" },
    ],
  },
];

const isOn = (config: BuilderConfig, feature: Feature) =>
  "flag" in feature
    ? config.components[feature.flag]
    : config.components.actionBar[feature.action];

const withFeature = (
  config: BuilderConfig,
  feature: Feature,
  on: boolean,
): BuilderConfig => ({
  ...config,
  components:
    "flag" in feature
      ? { ...config.components, [feature.flag]: on }
      : {
          ...config.components,
          actionBar: { ...config.components.actionBar, [feature.action]: on },
        },
});

export function FeaturesPicker({
  config,
  onConfigChange,
}: {
  config: BuilderConfig;
  onConfigChange: (config: BuilderConfig) => void;
}) {
  const placement = usePickerPlacement();
  const count = FEATURE_GROUPS.reduce(
    (total, group) =>
      total + group.items.filter((item) => isOn(config, item)).length,
    0,
  );

  return (
    <Popover>
      <PopoverTrigger className={railRow}>
        <RowContent label="Features" value={`${count} on`} />
      </PopoverTrigger>
      <PopoverContent
        {...placement}
        aria-label="Features"
        className="max-h-(--available-height) w-64 gap-3 overflow-y-auto p-2"
      >
        {FEATURE_GROUPS.map((group) => (
          <div
            key={group.heading}
            role="group"
            aria-label={group.heading}
            className="flex flex-col"
          >
            <span className="text-muted-foreground px-2 pb-1 text-xs font-medium">
              {group.heading}
            </span>
            {group.items.map((item) => (
              <SwitchRow
                key={item.label}
                label={item.label}
                checked={isOn(config, item)}
                onCheckedChange={(checked) =>
                  onConfigChange(withFeature(config, item, checked))
                }
              />
            ))}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}

const matchLabel = (count: number) =>
  count === 0 ? "No matches" : count === 1 ? "1 match" : `${count} matches`;

export function ComponentsPicker({
  components,
  add,
  onAddChange,
}: {
  components: readonly CreateComponentGroup[];
  add: readonly string[];
  onAddChange: (names: string[]) => void;
}) {
  const placement = usePickerPlacement();
  const [query, setQuery] = useState("");
  const chosen = useMemo(() => new Set(add), [add]);
  const repeatedTitles = useMemo(() => {
    const seen = new Set<string>();
    const repeated = new Set<string>();
    for (const group of components) {
      for (const item of group.items) {
        const title = item.title.toLowerCase();
        if (seen.has(title)) repeated.add(title);
        seen.add(title);
      }
    }
    return repeated;
  }, [components]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return components;
    return components
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.title.toLowerCase().includes(needle) ||
            item.name.toLowerCase().includes(needle),
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [components, query]);

  const matches = filtered.reduce(
    (total, group) => total + group.items.length,
    0,
  );
  const empty = components.every((group) => group.items.length === 0);

  const toggle = (name: string, on: boolean) =>
    onAddChange(on ? [...add, name] : add.filter((entry) => entry !== name));

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) setQuery("");
      }}
    >
      <PopoverTrigger className={railRow} disabled={empty}>
        <RowContent
          label="Components"
          value={add.length === 0 ? "None" : `${add.length} added`}
        />
      </PopoverTrigger>
      <PopoverContent
        {...placement}
        aria-label="Components"
        className="max-h-(--available-height) w-80 gap-2 p-2"
      >
        <SearchField
          value={query}
          onValueChange={setQuery}
          label="Components"
        />
        <div className="flex h-6 items-center justify-between gap-2 px-1">
          <span
            aria-live="polite"
            className="text-muted-foreground text-xs tabular-nums"
          >
            {matchLabel(matches)}
          </span>
          <Button
            variant="ghost"
            size="xs"
            disabled={add.length === 0}
            focusableWhenDisabled
            className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
            onClick={() => onAddChange([])}
          >
            Clear
          </Button>
        </div>
        <div className="-mx-2 max-h-72 min-h-0 overflow-y-auto px-2">
          {filtered.map((group) => (
            <div
              key={group.name}
              role="group"
              aria-label={group.name}
              className="flex flex-col pb-2"
            >
              <span className="text-muted-foreground px-2 pb-1 text-xs font-medium">
                {group.name}
              </span>
              {group.items.map((item) => (
                <label
                  key={item.name}
                  className="hover:bg-foreground/[0.025] flex h-8 cursor-pointer items-center gap-2.5 rounded-md px-2 text-[13px]"
                >
                  <Checkbox
                    checked={chosen.has(item.name)}
                    onCheckedChange={(checked) =>
                      toggle(item.name, checked === true)
                    }
                  />
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  {repeatedTitles.has(item.title.toLowerCase()) && (
                    <span className="text-muted-foreground max-w-[45%] shrink-0 truncate font-mono text-xs">
                      {item.name}
                    </span>
                  )}
                </label>
              ))}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
