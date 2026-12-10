"use client";

import { useState } from "react";
import { useRouter } from "@farm.js/core/navigation";
import { Menu } from "@base-ui/react/menu";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import { MenuPopup, menuItem } from "@/components/pages/library/preview-stage";
import { floating } from "@/components/assistant-ui/elements/surfaces";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";
import {
  setCustomTheme,
  setLibraryThemeKey,
  useCustomTheme,
  useLibraryThemeKey,
} from "./theme-store";
import {
  CUSTOM_THEME_KEY,
  getLibraryTheme,
  LIBRARY_THEMES,
  parseThemeCss,
  THEME_SCALES,
  THEME_TOKENS,
  themeCss,
  type ThemeMode,
  type ThemeScaleKey,
} from "./themes";

const pill =
  "bg-foreground/[0.04] hover:bg-foreground/[0.08] dark:bg-foreground/[0.06] dark:hover:bg-foreground/[0.1] flex h-7 shrink-0 items-center gap-1.5 rounded-[var(--lib-press,9999px)] px-3 font-medium transition-colors [&_svg]:size-3.5";

const input =
  "bg-foreground/[0.04] dark:bg-foreground/[0.06] focus-visible:ring-ring/50 h-7 min-w-0 flex-1 rounded-[var(--lib-press,9999px)] px-2.5 font-mono text-xs outline-none focus-visible:ring-2";

const sizes = (...rems: number[]) =>
  rems.map((rem) => ({ key: `${rem}rem`, label: `${rem * 16}px` }));

/** The choices each type setting offers. A value from a pasted theme joins them. */
const TYPE_OPTIONS: Partial<
  Record<ThemeScaleKey, readonly { key: string; label: string }[]>
> = {
  "font-sans": [
    { key: '"Public Sans", sans-serif', label: "Public Sans" },
    { key: "Inter, ui-sans-serif, system-ui, sans-serif", label: "Inter" },
    { key: "ui-sans-serif, system-ui, sans-serif", label: "System sans" },
    { key: "ui-rounded, system-ui, sans-serif", label: "System rounded" },
    { key: "Georgia, ui-serif, serif", label: "Serif" },
    { key: "ui-monospace, SFMono-Regular, monospace", label: "Mono" },
  ],
  "icon-stroke": [
    { key: "1", label: "Thin" },
    { key: "1.5", label: "Light" },
    { key: "2", label: "Regular" },
    { key: "2.5", label: "Bold" },
  ],
  "text-xs": sizes(0.6875, 0.75, 0.8125, 0.875),
  "text-sm": sizes(0.8125, 0.875, 0.9375, 1),
  "text-base": sizes(0.9375, 1, 1.0625, 1.125),
  "font-weight-normal": [300, 400, 500].map((weight) => ({
    key: String(weight),
    label: String(weight),
  })),
  "font-weight-medium": [400, 500, 600].map((weight) => ({
    key: String(weight),
    label: String(weight),
  })),
  "font-weight-semibold": [500, 600, 700, 800].map((weight) => ({
    key: String(weight),
    label: String(weight),
  })),
};

function ScaleSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { key: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const choices = options.some((option) => option.key === value)
    ? options
    : [...options, { key: value, label: value }];
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        className={cn(
          input,
          "data-popup-open:bg-foreground/[0.08] flex items-center justify-between gap-2 font-sans text-xs",
        )}
      >
        <span className="truncate">
          {choices.find((option) => option.key === value)?.label}
        </span>
        <ChevronDownIcon
          aria-hidden
          className="text-muted-foreground size-3 shrink-0"
        />
      </Menu.Trigger>
      <MenuPopup side="bottom" align="end" className="min-w-40">
        <Menu.RadioGroup value={value} onValueChange={onChange}>
          {choices.map((option) => (
            <Menu.RadioItem
              key={option.key}
              value={option.key}
              closeOnClick
              className={menuItem}
            >
              {option.label}
              <Menu.RadioItemIndicator className="ms-auto flex ps-3">
                <CheckIcon className="size-3.5" />
              </Menu.RadioItemIndicator>
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </MenuPopup>
    </Menu.Root>
  );
}

const SECTIONS = ["Colors", "Shape", "Spacing", "Type", "Icons"] as const;

const segment = (active: boolean) =>
  cn(
    "h-6 rounded-[var(--lib-press,9999px)] px-2.5 font-medium capitalize transition-colors",
    active
      ? "bg-background text-foreground/90"
      : "text-muted-foreground hover:text-foreground/70",
  );

const segments =
  "bg-foreground/[0.04] dark:bg-foreground/[0.06] flex gap-0.5 rounded-[var(--lib-press,9999px)] p-0.5";

/** Every value of the reader's own theme, each written straight into the previews as it is typed. */
function ThemeEditor() {
  const theme = useCustomTheme();
  const [section, setSection] = useState<(typeof SECTIONS)[number]>("Colors");
  // The editor opens on a click, in the mode the page is showing.
  const [mode, setMode] = useState<ThemeMode>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );
  const [pasted, setPasted] = useState("");
  const pastedTheme = pasted.trim() ? parseThemeCss(pasted) : null;

  return (
    <div className="flex max-h-[min(32rem,70vh)] flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div className="flex items-center gap-2">
        <div role="group" aria-label="Section" className={segments}>
          {SECTIONS.map((entry) => (
            <button
              key={entry}
              type="button"
              aria-pressed={section === entry}
              onClick={() => setSection(entry)}
              className={segment(section === entry)}
            >
              {entry}
            </button>
          ))}
        </div>
        {section === "Colors" && (
          <div
            role="group"
            aria-label="Mode"
            className={cn(segments, "ms-auto")}
          >
            {(["light", "dark"] as const).map((entry) => (
              <button
                key={entry}
                type="button"
                aria-pressed={mode === entry}
                onClick={() => setMode(entry)}
                className={segment(mode === entry)}
              >
                {entry}
              </button>
            ))}
          </div>
        )}
      </div>
      {section === "Colors" ? (
        <>
          <ul className="flex flex-col gap-1">
            {THEME_TOKENS.map((token) => (
              <li key={token}>
                <label className="flex items-center gap-2">
                  <span className="w-32 shrink-0 truncate">{token}</span>
                  <span
                    aria-hidden
                    className="border-foreground/15 size-4 shrink-0 rounded-full border"
                    style={{ background: theme[mode][token] }}
                  />
                  <input
                    value={theme[mode][token]}
                    onChange={(event) =>
                      setCustomTheme({
                        ...theme,
                        [mode]: { ...theme[mode], [token]: event.target.value },
                      })
                    }
                    spellCheck={false}
                    className={input}
                  />
                </label>
              </li>
            ))}
          </ul>
          <label className="flex flex-col gap-1.5">
            <span className="text-muted-foreground">
              Or paste a theme: a stylesheet with a :root and a .dark block
            </span>
            <textarea
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              spellCheck={false}
              rows={3}
              className="bg-foreground/[0.04] dark:bg-foreground/[0.06] focus-visible:ring-ring/50 resize-none rounded-[var(--lib-field,12px)] p-2.5 font-mono text-xs outline-none focus-visible:ring-2"
            />
          </label>
          {pasted.trim() !== "" && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pastedTheme}
                onClick={() => {
                  if (!pastedTheme) return;
                  setCustomTheme(pastedTheme);
                  setPasted("");
                }}
                className={cn(
                  pill,
                  "disabled:pointer-events-none disabled:opacity-40",
                )}
              >
                Use pasted theme
              </button>
              {!pastedTheme && (
                <span className="text-muted-foreground">
                  Some colours or the radius are missing.
                </span>
              )}
            </div>
          )}
        </>
      ) : (
        <ul className="flex flex-col gap-1">
          {THEME_SCALES.filter((entry) => entry.group === section).map(
            (entry) => {
              const options = TYPE_OPTIONS[entry.key];
              const set = (value: string) =>
                setCustomTheme({
                  ...theme,
                  scale: { ...theme.scale, [entry.key]: value },
                });
              return (
                <li key={entry.key} className="flex items-center gap-2">
                  {options ? (
                    <>
                      <span className="w-32 shrink-0 truncate">
                        {entry.label}
                      </span>
                      <ScaleSelect
                        label={entry.label}
                        value={theme.scale[entry.key]}
                        options={options}
                        onChange={set}
                      />
                    </>
                  ) : (
                    <label className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="w-32 shrink-0 truncate">
                        {entry.label}
                      </span>
                      <input
                        value={theme.scale[entry.key]}
                        onChange={(event) => set(event.target.value)}
                        spellCheck={false}
                        className={input}
                      />
                    </label>
                  )}
                </li>
              );
            },
          )}
        </ul>
      )}
      <div className="border-foreground/10 flex flex-wrap items-center gap-1.5 border-t pt-3">
        <span className="text-muted-foreground me-1.5">Reset to</span>
        {LIBRARY_THEMES.map((preset) => (
          <button
            key={preset.key}
            type="button"
            onClick={() => setCustomTheme(preset)}
            className={pill}
          >
            {preset.name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** What a theme's page offers under its preview. */
export function ThemeActions({ theme }: { theme: string }) {
  const router = useRouter();
  const active = useLibraryThemeKey() === theme;
  const custom = useCustomTheme();
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  const preset = getLibraryTheme(theme);

  return (
    <div className="mt-4 flex h-7 items-center gap-1.5 text-xs md:me-3">
      <button
        type="button"
        aria-pressed={active}
        onClick={() => setLibraryThemeKey(theme)}
        className={pill}
      >
        {active && <CheckIcon />}
        {active ? "Used in every preview" : "Use in every preview"}
      </button>
      {preset ? (
        <button
          type="button"
          onClick={() => {
            setCustomTheme(preset);
            setLibraryThemeKey(CUSTOM_THEME_KEY);
            router.push(`/library/themes/${CUSTOM_THEME_KEY}`);
          }}
          className={pill}
        >
          <SlidersHorizontalIcon />
          Customize
        </button>
      ) : (
        <>
          <Popover>
            <PopoverTrigger className={pill}>
              <SlidersHorizontalIcon />
              Edit theme
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="start"
              sideOffset={8}
              className={cn(
                floating,
                "w-96 gap-0 rounded-[var(--lib-float,18px)] p-0 shadow-lg ring-0",
              )}
            >
              <ThemeEditor />
            </PopoverContent>
          </Popover>
          <button
            type="button"
            onClick={() => copyToClipboard(themeCss(custom))}
            className={pill}
          >
            {isCopied ? <CheckIcon /> : <CopyIcon />}
            {isCopied ? "Copied" : "Copy CSS"}
          </button>
        </>
      )}
    </div>
  );
}
