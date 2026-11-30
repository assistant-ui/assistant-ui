"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { ColorPicker } from "@/components/shared/color-picker";
import {
  PRESETS,
  configMatchesPreset,
  getPresetById,
} from "@/components/pages/playground/presets";
import {
  BORDER_RADIUSES,
  type BorderRadius,
  type BuilderConfig,
  DEFAULT_CONFIG,
  FONT_FAMILIES,
  FONT_SIZES,
  type FontSize,
  MESSAGE_SPACINGS,
  type MessageSpacing,
  type StylesConfig,
  type ThemeColor,
} from "@/components/pages/playground/types";
import { COMPOSER_RADIUS } from "@/lib/builder-utils";
import { cn } from "@/lib/utils";
import {
  ComponentsPicker,
  FeaturesPicker,
  RowContent,
  railRow,
  usePickerPlacement,
} from "./create-panel-pickers";
import { PRESET_ACCENTS, sameColor } from "./create-state";
import {
  type CreateComponentGroup,
  type CreateState,
  type CreateTemplate,
  DEFAULT_TEMPLATE,
} from "./create-types";

export type CreatePanelProps = {
  templates: readonly CreateTemplate[];
  components: readonly CreateComponentGroup[];
  state: CreateState;
  onTemplateChange: (name: string) => void;
  onConfigChange: (config: BuilderConfig) => void;
  onAddChange: (names: string[]) => void;
  onShuffle: () => void;
  onReset: () => void;
  footer?: ReactNode;
};

const labelOf = (
  options: readonly { label: string; value: string }[],
  value: string,
) => options.find((option) => option.value === value)?.label ?? value;

function Swatch({
  color,
  className,
}: {
  color: ThemeColor;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "ring-foreground/10 relative inline-flex size-3.5 shrink-0 overflow-hidden rounded-sm ring-1 ring-inset",
        className,
      )}
    >
      <span
        className="absolute inset-0 dark:hidden"
        style={{ backgroundColor: color.light }}
      />
      <span
        className="absolute inset-0 hidden dark:block"
        style={{ backgroundColor: color.dark }}
      />
    </span>
  );
}

function Corner({ radius }: { radius: BorderRadius }) {
  return (
    <span
      aria-hidden
      className="border-foreground/50 inline-block size-3.5 border-s-[1.5px] border-t-[1.5px]"
      style={{
        borderStartStartRadius: `calc(${COMPOSER_RADIUS[radius]} * 0.45)`,
      }}
    />
  );
}

function Separator() {
  return (
    <div
      aria-hidden
      className="bg-foreground/10 col-span-full mx-3 my-1 h-px"
    />
  );
}

export function CreatePanel({
  templates,
  components,
  state,
  onTemplateChange,
  onConfigChange,
  onAddChange,
  onShuffle,
  onReset,
  footer,
}: CreatePanelProps) {
  const placement = usePickerPlacement();
  const { config } = state;
  const { styles } = config;
  const preset = configMatchesPreset(config);
  const template = templates.find((entry) => entry.name === state.template);

  const updateStyles = (updates: Partial<StylesConfig>) =>
    onConfigChange({ ...config, styles: { ...styles, ...updates } });

  const isDefault =
    state.template === DEFAULT_TEMPLATE &&
    state.add.length === 0 &&
    JSON.stringify(config) === JSON.stringify(DEFAULT_CONFIG);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-3 lg:grid-cols-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            className={railRow}
            disabled={templates.length === 0}
          >
            <RowContent
              label="Template"
              value={template?.title ?? state.template}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent {...placement} className="w-72">
            <DropdownMenuRadioGroup
              aria-label="Template"
              value={state.template}
              onValueChange={(value: string) => onTemplateChange(value)}
            >
              {templates.map((entry) => (
                <DropdownMenuRadioItem
                  key={entry.name}
                  value={entry.name}
                  closeOnClick
                >
                  <span className="flex min-w-0 flex-col gap-0.5 py-0.5">
                    <span className="text-[13px]">{entry.title}</span>
                    <span className="text-muted-foreground text-xs leading-snug">
                      {entry.description}
                    </span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger className={railRow}>
            <RowContent
              label="Look"
              value={preset?.name ?? "Custom"}
              glyph={<Swatch color={styles.colors.accent} />}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent {...placement} className="w-56">
            <DropdownMenuRadioGroup
              aria-label="Look"
              value={preset?.id ?? "custom"}
              onValueChange={(id: string) => {
                const next = getPresetById(id);
                if (next) onConfigChange(next.config);
              }}
            >
              {PRESETS.map((entry) => (
                <DropdownMenuRadioItem
                  key={entry.id}
                  value={entry.id}
                  closeOnClick
                >
                  <Swatch color={entry.config.styles.colors.accent} />
                  <span className="text-[13px]">{entry.name}</span>
                </DropdownMenuRadioItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuRadioItem value="custom" disabled>
                <span className="text-[13px]">Custom</span>
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator />

        <Popover>
          <PopoverTrigger className={railRow}>
            <RowContent
              label="Accent"
              value={
                PRESET_ACCENTS.find((entry) =>
                  sameColor(entry.color, styles.colors.accent),
                )?.name ?? "Custom"
              }
              glyph={<Swatch color={styles.colors.accent} />}
            />
          </PopoverTrigger>
          <PopoverContent {...placement} aria-label="Accent" className="w-56">
            <div
              role="group"
              aria-label="Preset accents"
              className="grid grid-cols-6 gap-1.5"
            >
              {PRESET_ACCENTS.map((entry) => {
                const active = sameColor(entry.color, styles.colors.accent);
                return (
                  <TooltipIconButton
                    key={entry.name}
                    tooltip={entry.name}
                    aria-pressed={active}
                    onClick={() =>
                      onConfigChange({
                        ...config,
                        styles: {
                          ...styles,
                          colors: { ...styles.colors, accent: entry.color },
                        },
                      })
                    }
                    className={cn(
                      "size-7 rounded-md",
                      active && "bg-foreground/[0.06]",
                    )}
                  >
                    <Swatch color={entry.color} className="size-4" />
                  </TooltipIconButton>
                );
              })}
            </div>
            <div className="flex h-7 items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs">
                Light and dark
              </span>
              <div className="flex gap-1">
                {(["light", "dark"] as const).map((mode) => (
                  <div
                    key={mode}
                    role="group"
                    aria-label={
                      mode === "light" ? "Light accent" : "Dark accent"
                    }
                  >
                    <ColorPicker
                      value={styles.colors.accent[mode]}
                      onChange={(value) =>
                        onConfigChange({
                          ...config,
                          styles: {
                            ...styles,
                            colors: {
                              ...styles.colors,
                              accent: {
                                ...styles.colors.accent,
                                [mode]: value,
                              },
                            },
                          },
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger className={railRow}>
            <RowContent
              label="Radius"
              value={labelOf(BORDER_RADIUSES, styles.borderRadius)}
              glyph={<Corner radius={styles.borderRadius} />}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent {...placement} className="w-48">
            <DropdownMenuRadioGroup
              aria-label="Radius"
              value={styles.borderRadius}
              onValueChange={(value: BorderRadius) =>
                updateStyles({ borderRadius: value })
              }
            >
              {BORDER_RADIUSES.map((option) => (
                <DropdownMenuRadioItem
                  key={option.value}
                  value={option.value}
                  closeOnClick
                >
                  <Corner radius={option.value} />
                  <span className="text-[13px]">{option.label}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger className={railRow}>
            <RowContent
              label="Font"
              value={labelOf(FONT_FAMILIES, styles.fontFamily)}
              glyph={
                <span
                  className="text-foreground/70 text-[13px] leading-none"
                  style={{ fontFamily: styles.fontFamily }}
                >
                  Aa
                </span>
              }
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent {...placement} className="w-48">
            <DropdownMenuRadioGroup
              aria-label="Font"
              value={styles.fontFamily}
              onValueChange={(value: string) =>
                updateStyles({ fontFamily: value })
              }
            >
              {FONT_FAMILIES.map((option) => (
                <DropdownMenuRadioItem
                  key={option.value}
                  value={option.value}
                  closeOnClick
                >
                  <span
                    aria-hidden
                    className="text-muted-foreground w-5 text-[13px]"
                    style={{ fontFamily: option.value }}
                  >
                    Aa
                  </span>
                  <span className="text-[13px]">{option.label}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger className={railRow}>
            <RowContent
              label="Text size"
              value={labelOf(FONT_SIZES, styles.fontSize)}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent {...placement} className="w-40">
            <DropdownMenuRadioGroup
              aria-label="Text size"
              value={styles.fontSize}
              onValueChange={(value: FontSize) =>
                updateStyles({ fontSize: value })
              }
            >
              {FONT_SIZES.map((option) => (
                <DropdownMenuRadioItem
                  key={option.value}
                  value={option.value}
                  closeOnClick
                >
                  <span className="text-[13px] tabular-nums">
                    {option.label}
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger className={railRow}>
            <RowContent
              label="Spacing"
              value={labelOf(MESSAGE_SPACINGS, styles.messageSpacing)}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent {...placement} className="w-44">
            <DropdownMenuRadioGroup
              aria-label="Spacing"
              value={styles.messageSpacing}
              onValueChange={(value: MessageSpacing) =>
                updateStyles({ messageSpacing: value })
              }
            >
              {MESSAGE_SPACINGS.map((option) => (
                <DropdownMenuRadioItem
                  key={option.value}
                  value={option.value}
                  closeOnClick
                >
                  <span className="text-[13px]">{option.label}</span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator />

        <FeaturesPicker config={config} onConfigChange={onConfigChange} />
        <ComponentsPicker
          components={components}
          add={state.add}
          onAddChange={onAddChange}
        />
      </div>

      <div className="flex flex-col gap-2 lg:px-3">
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={onShuffle}>
            Shuffle
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={isDefault}
            focusableWhenDisabled
            className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
            onClick={onReset}
          >
            Reset
          </Button>
        </div>
        {footer}
      </div>
    </div>
  );
}
