"use client";

import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { CheckIcon, PaletteIcon } from "lucide-react";
import { menuItem } from "@/components/pages/library/preview-stage";
import {
  setLibraryThemeKey,
  useCustomTheme,
  useLibraryThemeKey,
} from "./theme-store";
import { CUSTOM_THEME_KEY, LIBRARY_THEMES, type ThemeValues } from "./themes";

/** The theme's ground and main action, as it shows in the mode the page is in. */
export function ThemeSwatch({ values }: { values: ThemeValues }) {
  return (
    <span
      aria-hidden
      className="border-foreground/15 grid size-4 shrink-0 place-items-center rounded-full border bg-(--ground) dark:bg-(--ground-dark)"
      style={
        {
          "--ground": values.light.background,
          "--ground-dark": values.dark.background,
          "--action": values.light.primary,
          "--action-dark": values.dark.primary,
        } as React.CSSProperties
      }
    >
      <span className="size-2 rounded-full bg-(--action) dark:bg-(--action-dark)" />
    </span>
  );
}

/** The menu items that pick the theme every preview in the Library wears, and lead to the editor of the reader's own. */
export function ThemeItems() {
  const themeKey = useLibraryThemeKey();
  const custom = useCustomTheme();

  return (
    <>
      <Menu.RadioGroup
        value={themeKey}
        onValueChange={setLibraryThemeKey}
        className="flex flex-col gap-0.5"
      >
        {[
          ...LIBRARY_THEMES,
          { ...custom, key: CUSTOM_THEME_KEY, name: "Your theme" },
        ].map((theme) => (
          <Menu.RadioItem
            key={theme.key}
            value={theme.key}
            className={menuItem}
          >
            <ThemeSwatch values={theme} />
            {theme.name}
            <Menu.RadioItemIndicator className="ms-auto flex ps-3">
              <CheckIcon className="size-3.5" />
            </Menu.RadioItemIndicator>
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
      <Menu.Item
        className={menuItem}
        nativeButton={false}
        render={<Link href={`/library/themes/${CUSTOM_THEME_KEY}`} />}
      >
        <PaletteIcon />
        Edit your theme
      </Menu.Item>
    </>
  );
}
