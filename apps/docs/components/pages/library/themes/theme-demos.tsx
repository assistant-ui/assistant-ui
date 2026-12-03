"use client";

import type { ComponentType } from "react";
import { FileJobBlock } from "../blocks/file-job";
import { ThemeStyle } from "./theme-style";
import { CUSTOM_THEME_KEY, LIBRARY_THEMES, themeDemoKey } from "./themes";

/** Each theme's preview by its key under /view: a block wearing the theme. */
export const THEME_DEMOS: Record<string, ComponentType> = Object.fromEntries(
  [...LIBRARY_THEMES.map((theme) => theme.key), CUSTOM_THEME_KEY].map((key) => [
    themeDemoKey(key),
    function ThemeDemo() {
      return (
        <>
          <ThemeStyle theme={key} />
          <FileJobBlock />
        </>
      );
    },
  ]),
);
