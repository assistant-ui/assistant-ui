"use client";

import { LockIcon, LockOpenIcon } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useId,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { ColorPicker } from "@/components/shared/color-picker";
import { cn } from "@/lib/utils";
import {
  ACCENT_COLORS,
  BASE_COLORS,
  type CreateTheme,
  type ThemeAccent,
  baseColorOf,
  baseColorPatch,
  themeCssVars,
  tintPatch,
} from "./create-theme";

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

const subscribeNever = () => () => {};

export function useIsApple() {
  return useSyncExternalStore(
    subscribeNever,
    () =>
      /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent),
    () => false,
  );
}

const railRow =
  "hover:bg-foreground/[0.025] data-popup-open:bg-foreground/[0.06] focus-visible:ring-ring/50 flex h-12 w-full min-w-0 items-center gap-2 rounded-md px-3 text-start transition-colors outline-none focus-visible:ring-1 disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50";

function RowContent({
  label,
  value,
  glyph,
  valueStyle,
}: {
  label: string;
  value: string;
  glyph?: ReactNode;
  valueStyle?: CSSProperties;
}) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-muted-foreground text-xs leading-4">{label}</span>
        <span
          className="text-foreground truncate text-[13px] leading-5 font-medium"
          style={valueStyle}
        >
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

export const toolbarButton =
  "border-foreground/10 hover:bg-foreground/[0.025] data-popup-open:bg-foreground/[0.06] focus-visible:ring-ring/50 inline-flex h-8 min-w-0 items-center gap-1.5 rounded-md border px-2.5 text-[13px] outline-none focus-visible:ring-1";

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

export function Swatch({
  light,
  dark,
  end,
  className,
}: {
  light: string;
  dark: string;
  end?: { light: string; dark: string };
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
        style={{ backgroundColor: light }}
      />
      <span
        className="absolute inset-0 hidden dark:block"
        style={{ backgroundColor: dark }}
      />
      {end && (
        <>
          <span
            className="absolute inset-y-0 end-0 w-1/2 dark:hidden"
            style={{ backgroundColor: end.light }}
          />
          <span
            className="absolute inset-y-0 end-0 hidden w-1/2 dark:block"
            style={{ backgroundColor: end.dark }}
          />
        </>
      )}
    </span>
  );
}

export function LockToggle({
  label,
  locked,
  onToggle,
}: {
  label: string;
  locked: boolean;
  onToggle: () => void;
}) {
  return (
    <TooltipIconButton
      tooltip={locked ? "Unlock" : "Lock"}
      aria-label={`Lock ${label.toLowerCase()}`}
      side="top"
      aria-pressed={locked}
      onClick={onToggle}
      className={cn(
        "text-muted-foreground hover:text-foreground size-6 shrink-0 rounded-sm opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100",
        locked && "text-foreground opacity-100",
      )}
    >
      {locked ? (
        <LockIcon className="size-3.5" />
      ) : (
        <LockOpenIcon className="size-3.5" />
      )}
    </TooltipIconButton>
  );
}

export function RailRow({
  lock,
  children,
}: {
  lock?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="group/row flex min-w-0 items-center gap-0.5 pe-1">
      <div className="min-w-0 flex-1">{children}</div>
      {lock}
    </div>
  );
}

export type PickerOption<T extends string> = {
  id: T;
  name: string;
  glyph?: ReactNode;
  style?: CSSProperties;
};

export function OptionPicker<T extends string>({
  label,
  value,
  options,
  onValueChange,
  glyph,
  valueStyle,
  extra,
}: {
  label: string;
  value: T | null;
  options: readonly PickerOption<T>[];
  onValueChange: (value: T) => void;
  glyph?: ReactNode;
  valueStyle?: CSSProperties;
  extra?: { name: string };
}) {
  const placement = usePickerPlacement();
  const current = options.find((option) => option.id === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={railRow}>
        <RowContent
          label={label}
          value={current?.name ?? extra?.name ?? ""}
          glyph={glyph}
          {...(valueStyle ? { valueStyle } : {})}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent {...placement} className="w-52">
        <DropdownMenuRadioGroup
          aria-label={label}
          value={current ? current.id : (extra?.name ?? "")}
          onValueChange={(next: string) => {
            const option = options.find((entry) => entry.id === next);
            if (option) onValueChange(option.id);
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem
              key={option.id}
              value={option.id}
              closeOnClick
            >
              {option.glyph && (
                <span
                  aria-hidden
                  className="text-muted-foreground flex w-5 shrink-0 items-center justify-center"
                >
                  {option.glyph}
                </span>
              )}
              <span className="truncate text-[13px]" style={option.style}>
                {option.name}
              </span>
            </DropdownMenuRadioItem>
          ))}
          {extra && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuRadioItem value={extra.name} disabled>
                <span className="text-[13px]">{extra.name}</span>
              </DropdownMenuRadioItem>
            </>
          )}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const pressedSwatch = "data-[pressed=true]:bg-foreground/[0.06]";

const hueSwatch = (tint: number | null) =>
  tint === null ? "oklch(0.6 0 0)" : `oklch(0.6 0.06 ${tint})`;

export function BaseColorPicker({
  theme,
  onThemeChange,
}: {
  theme: CreateTheme;
  onThemeChange: (patch: Partial<CreateTheme>) => void;
}) {
  const placement = usePickerPlacement();
  const sliderLabelId = useId();
  const [draft, setDraft] = useState<number | null>(null);
  const current = baseColorOf(theme);
  const currentName =
    BASE_COLORS.find((color) => color.id === current)?.name ??
    `Hue ${theme.tint}`;
  const hue = draft ?? theme.tint;
  const rowSwatch = hueSwatch(theme.tintAmount === "none" ? null : theme.tint);

  return (
    <Popover>
      <PopoverTrigger className={railRow}>
        <RowContent
          label="Base color"
          value={currentName}
          glyph={
            <Swatch
              light={rowSwatch}
              dark={rowSwatch}
              className="rounded-full"
            />
          }
        />
      </PopoverTrigger>
      <PopoverContent
        {...placement}
        aria-label="Base color"
        className="w-60 gap-3"
      >
        <div
          role="group"
          aria-label="Base colors"
          className="grid grid-cols-7 gap-1"
        >
          {BASE_COLORS.map((color) => {
            const swatch = hueSwatch(color.tint);
            const pressed = current === color.id;
            return (
              <TooltipIconButton
                key={color.id}
                tooltip={color.name}
                side="top"
                aria-pressed={pressed}
                data-pressed={pressed}
                onClick={() => onThemeChange(baseColorPatch(theme, color.id))}
                className={cn("size-7 rounded-md", pressedSwatch)}
              >
                <Swatch
                  light={swatch}
                  dark={swatch}
                  className="size-4 rounded-full"
                />
              </TooltipIconButton>
            );
          })}
        </div>
        <div
          // The kit's Slider keeps its Root props off the thumb, which carries role="slider".
          ref={(node) => {
            node
              ?.querySelector('[role="slider"]')
              ?.setAttribute("aria-labelledby", sliderLabelId);
          }}
          className="flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              id={sliderLabelId}
              className="text-muted-foreground text-xs leading-4"
            >
              Hue
            </span>
            <span
              aria-hidden
              className="text-foreground text-xs leading-4 tabular-nums"
            >
              {hue}
            </span>
          </div>
          <Slider
            min={0}
            max={360}
            step={1}
            value={[hue]}
            onValueChange={(values) => setDraft(values[0] ?? theme.tint)}
            onValueCommit={(values) => {
              setDraft(null);
              const next = values[0];
              if (next !== undefined) onThemeChange(tintPatch(theme, next));
            }}
            className="py-1.5"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

const CUSTOM_FALLBACK = { light: "#2563eb", dark: "#3b82f6" } as const;

export function accentSwatch(theme: CreateTheme) {
  const vars = themeCssVars(theme);
  return { light: vars.light["primary"]!, dark: vars.dark["primary"]! };
}

function accentName(accent: ThemeAccent) {
  if (accent.kind === "neutral") return "Neutral";
  if (accent.kind === "custom") return "Custom";
  return ACCENT_COLORS.find((color) => color.id === accent.id)?.name ?? "";
}

export function AccentPicker({
  theme,
  onThemeChange,
}: {
  theme: CreateTheme;
  onThemeChange: (patch: Partial<CreateTheme>) => void;
}) {
  const placement = usePickerPlacement();
  const { accent } = theme;
  const custom = accent.kind === "custom" ? accent : CUSTOM_FALLBACK;
  const current = accentSwatch(theme);
  const neutral = accentSwatch({ ...theme, accent: { kind: "neutral" } });

  const setCustom = (mode: "light" | "dark", value: string) =>
    onThemeChange({
      accent: {
        kind: "custom",
        light: custom.light,
        dark: custom.dark,
        [mode]: value,
      },
    });

  return (
    <Popover>
      <PopoverTrigger className={railRow}>
        <RowContent
          label="Accent"
          value={accentName(accent)}
          glyph={<Swatch light={current.light} dark={current.dark} />}
        />
      </PopoverTrigger>
      <PopoverContent {...placement} aria-label="Accent" className="w-60 gap-3">
        <div
          role="group"
          aria-label="Accent colors"
          className="grid grid-cols-6 gap-1"
        >
          <TooltipIconButton
            tooltip="Neutral"
            side="top"
            aria-pressed={accent.kind === "neutral"}
            data-pressed={accent.kind === "neutral"}
            onClick={() => onThemeChange({ accent: { kind: "neutral" } })}
            className={cn("size-7 rounded-md", pressedSwatch)}
          >
            <Swatch
              light={neutral.light}
              dark={neutral.dark}
              className="size-4"
            />
          </TooltipIconButton>
          {ACCENT_COLORS.map((color) => {
            const pressed = accent.kind === "color" && accent.id === color.id;
            return (
              <TooltipIconButton
                key={color.id}
                tooltip={color.name}
                side="top"
                aria-pressed={pressed}
                data-pressed={pressed}
                onClick={() =>
                  onThemeChange({ accent: { kind: "color", id: color.id } })
                }
                className={cn("size-7 rounded-md", pressedSwatch)}
              >
                <Swatch
                  light={color.light}
                  dark={color.dark}
                  className="size-4"
                />
              </TooltipIconButton>
            );
          })}
        </div>
        <div
          role="group"
          aria-label="Custom accent"
          className={cn(
            "border-foreground/10 flex h-8 items-center justify-between gap-2 rounded-md border px-2",
            accent.kind === "custom" && "bg-foreground/[0.06]",
          )}
        >
          <span className="text-foreground text-[13px]">Custom</span>
          <div className="flex items-center gap-3">
            {(["light", "dark"] as const).map((mode) => (
              <div
                key={mode}
                role="group"
                aria-label={mode === "light" ? "Light mode" : "Dark mode"}
                // The shared ColorPicker takes no label, so its input is named here.
                ref={(node) => {
                  node
                    ?.querySelector('input[type="color"]')
                    ?.setAttribute(
                      "aria-label",
                      mode === "light"
                        ? "Light mode accent"
                        : "Dark mode accent",
                    );
                }}
                className="flex items-center gap-1.5"
              >
                <span aria-hidden className="text-muted-foreground text-xs">
                  {mode === "light" ? "Light" : "Dark"}
                </span>
                <ColorPicker
                  value={custom[mode]}
                  onChange={(value) => setCustom(mode, value)}
                />
              </div>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
