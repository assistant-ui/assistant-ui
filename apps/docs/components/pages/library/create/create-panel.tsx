"use client";

import { MenuIcon } from "lucide-react";
import { useTheme } from "next-themes";
import type { ReactNode } from "react";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  AccentPicker,
  BaseColorPicker,
  LockToggle,
  OptionPicker,
  type PickerOption,
  RailRow,
  Swatch,
  accentSwatch,
  toolbarButton,
  useIsApple,
  usePickerPlacement,
} from "./create-panel-pickers";
import type { CreateStateApi } from "./create-state";
import {
  type CreateTheme,
  HIGHLIGHTS,
  type Highlights,
  RADII,
  TEXT_SIZES,
  THEME_FONTS,
  THEME_PRESETS,
  TINT_AMOUNTS,
  type TextSize,
  type ThemeRadius,
  type TintAmount,
  isDefaultTheme,
  radiusValue,
  themeCssVars,
} from "./create-theme";
import type { LockableKey } from "./create-types";

type CreatePanelProps = {
  state: CreateStateApi;
  onNavigate: () => void;
  footer?: ReactNode;
};

const LOADED_FONTS: Partial<Record<string, string>> = {
  "public-sans": "var(--font-public-sans)",
  "jetbrains-mono": "var(--font-jetbrains-mono)",
};

const FONT_OPTIONS: readonly PickerOption<CreateTheme["font"]>[] = [
  { id: "default", name: "Default" },
  ...THEME_FONTS.map((font) => {
    const family = LOADED_FONTS[font.id];
    return {
      id: font.id,
      name: font.name,
      ...(family ? { style: { fontFamily: family } } : {}),
    };
  }),
];

const TEXT_SIZE_GLYPH: Record<TextSize, string> = {
  small: "text-[11px]",
  default: "text-[13px]",
  large: "text-[15px]",
};

function Corner({ radius }: { radius: ThemeRadius }) {
  return (
    <span
      aria-hidden
      className="border-foreground/50 inline-block size-3.5 border-s-[1.5px] border-t-[1.5px]"
      style={{
        borderStartStartRadius: `calc(${radiusValue(radius) ?? "0.5rem"} * 0.6)`,
      }}
    />
  );
}

function Meter({ level }: { level: number }) {
  return (
    <span aria-hidden className="flex h-3.5 items-end gap-0.5">
      {[1, 2, 3].map((step) => (
        <span
          key={step}
          className={cn(
            "w-[3px] rounded-[1px]",
            step <= level ? "bg-foreground/50" : "bg-foreground/15",
          )}
          style={{ height: `${4 + step * 3}px` }}
        />
      ))}
    </span>
  );
}

function Separator() {
  return (
    <div
      aria-hidden
      className="bg-foreground/10 col-span-full mx-3 my-1 hidden h-px lg:block"
    />
  );
}

function RailMenu({
  state,
  onNavigate,
}: {
  state: CreateStateApi;
  onNavigate: () => void;
}) {
  const placement = usePickerPlacement();
  const apple = useIsApple();
  const { resolvedTheme, setTheme } = useTheme();
  const { isCopied, copyToClipboard } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  const mod = (key: string, shift = false) =>
    apple
      ? `${shift ? "⇧" : ""}⌘${key}`
      : `Ctrl+${shift ? "Shift+" : ""}${key}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(toolbarButton, "w-full justify-between font-medium")}
      >
        Menu
        <MenuIcon aria-hidden className="text-muted-foreground size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent {...placement} className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={onNavigate}>
            Navigate
            <DropdownMenuShortcut>{mod("P")}</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={state.shuffle}>
            Shuffle
            <DropdownMenuShortcut>R</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            Light/Dark
            <DropdownMenuShortcut>D</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            disabled={!state.canUndo}
            closeOnClick={false}
            onClick={state.undo}
          >
            Undo
            <DropdownMenuShortcut>{mod("Z")}</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!state.canRedo}
            closeOnClick={false}
            onClick={state.redo}
          >
            Redo
            <DropdownMenuShortcut>{mod("Z", true)}</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={isDefaultTheme(state.theme)}
            onClick={state.reset}
          >
            Reset
            <DropdownMenuShortcut>
              {apple ? "⇧R" : "Shift+R"}
            </DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          closeOnClick={false}
          onClick={() => copyToClipboard(state.shareUrl)}
        >
          <span aria-live="polite">
            {isCopied ? "Link copied" : "Copy link"}
          </span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function CreatePanel({ state, onNavigate, footer }: CreatePanelProps) {
  const { theme, setTheme, locks, toggleLock } = state;
  const vars = themeCssVars(theme);
  const isDefault = isDefaultTheme(theme);
  const loadedFont = LOADED_FONTS[theme.font];
  const tintLevel = TINT_AMOUNTS.findIndex(
    (entry) => entry.id === theme.tintAmount,
  );

  const lock = (key: LockableKey, label: string) => (
    <LockToggle
      label={label}
      locked={locks.has(key)}
      onToggle={() => toggleLock(key)}
    />
  );

  const presetSwatch = (id: string) => {
    const preset = THEME_PRESETS.find((entry) => entry.id === id);
    return preset ? accentSwatch(preset.theme) : null;
  };
  const currentPresetSwatch = accentSwatch(theme);

  return (
    <div className="flex min-w-0 flex-col gap-3 lg:h-full lg:min-h-0">
      <div className="lg:px-1">
        <RailMenu state={state} onNavigate={onNavigate} />
      </div>

      <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-3 lg:-m-1 lg:min-h-0 lg:flex-1 lg:grid-cols-1 lg:content-start lg:overflow-y-auto lg:p-1">
        <RailRow lock={<span aria-hidden className="size-6 shrink-0" />}>
          <OptionPicker
            label="Preset"
            value={state.preset?.id ?? null}
            options={THEME_PRESETS.map((preset) => {
              const swatch = presetSwatch(preset.id);
              return {
                id: preset.id,
                name: preset.name,
                ...(swatch
                  ? {
                      glyph: <Swatch light={swatch.light} dark={swatch.dark} />,
                    }
                  : {}),
              };
            })}
            onValueChange={state.applyPreset}
            {...(state.preset ? {} : { extra: { name: "Custom" } })}
            glyph={
              <Swatch
                light={currentPresetSwatch.light}
                dark={currentPresetSwatch.dark}
              />
            }
          />
        </RailRow>

        <Separator />

        <RailRow lock={lock("baseColor", "Base color")}>
          <BaseColorPicker theme={theme} onThemeChange={setTheme} />
        </RailRow>

        <RailRow lock={lock("tintAmount", "Tint amount")}>
          <OptionPicker<TintAmount>
            label="Tint amount"
            value={theme.tintAmount}
            options={TINT_AMOUNTS.map((entry, index) => ({
              id: entry.id,
              name: entry.name,
              glyph: <Meter level={index} />,
            }))}
            onValueChange={(tintAmount) => setTheme({ tintAmount })}
            glyph={<Meter level={tintLevel} />}
          />
        </RailRow>

        <RailRow lock={lock("accent", "Accent")}>
          <AccentPicker theme={theme} onThemeChange={setTheme} />
        </RailRow>

        <RailRow lock={lock("highlights", "Highlights")}>
          <OptionPicker<Highlights>
            label="Highlights"
            value={theme.highlights}
            options={HIGHLIGHTS.map((entry) => ({
              id: entry.id,
              name: entry.name,
            }))}
            onValueChange={(highlights) => setTheme({ highlights })}
            glyph={
              <Swatch
                light={vars.light["accent"]!}
                dark={vars.dark["accent"]!}
                end={{
                  light: vars.light["primary"]!,
                  dark: vars.dark["primary"]!,
                }}
              />
            }
          />
        </RailRow>

        <Separator />

        <RailRow lock={lock("radius", "Radius")}>
          <OptionPicker<ThemeRadius>
            label="Radius"
            value={theme.radius}
            options={RADII.map((entry) => ({
              id: entry.id,
              name: entry.name,
              glyph: <Corner radius={entry.id} />,
            }))}
            onValueChange={(radius) => setTheme({ radius })}
            glyph={<Corner radius={theme.radius} />}
          />
        </RailRow>

        <RailRow lock={lock("font", "Font")}>
          <OptionPicker
            label="Font"
            value={theme.font}
            options={FONT_OPTIONS}
            onValueChange={(font) => setTheme({ font })}
            {...(loadedFont ? { valueStyle: { fontFamily: loadedFont } } : {})}
            glyph={
              <span
                className="text-foreground/70 text-[13px] leading-none"
                style={loadedFont ? { fontFamily: loadedFont } : undefined}
              >
                Aa
              </span>
            }
          />
        </RailRow>

        <RailRow lock={lock("size", "Text size")}>
          <OptionPicker<TextSize>
            label="Text size"
            value={theme.size}
            options={TEXT_SIZES.map((entry) => ({
              id: entry.id,
              name: entry.name,
              glyph: (
                <span className={cn("leading-none", TEXT_SIZE_GLYPH[entry.id])}>
                  A
                </span>
              ),
            }))}
            onValueChange={(size) => setTheme({ size })}
            glyph={
              <span
                className={cn(
                  "text-foreground/70 leading-none",
                  TEXT_SIZE_GLYPH[theme.size],
                )}
              >
                A
              </span>
            }
          />
        </RailRow>
      </div>

      <div className="flex flex-col gap-2 lg:px-1">
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={state.shuffle}>
            Shuffle
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={isDefault}
            focusableWhenDisabled
            className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
            onClick={state.reset}
          >
            Reset
          </Button>
        </div>
        {footer}
      </div>
    </div>
  );
}
