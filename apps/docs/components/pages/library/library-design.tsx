"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Menu } from "@base-ui/react/menu";
import { CheckIcon, ShapesIcon } from "lucide-react";
import { MenuPopup, menuItem } from "@/components/pages/library/preview-stage";

const KEY = "aui-library-design";
const CHANGE = "aui-library-design-change";

/**
 * The two ways the Library's own chrome can be shaped. Its classes read the
 * `--lib-*` radii and fall back to the first; the second sets them to the
 * scale in `content/design.md`.
 */
const DESIGNS = [
  {
    key: "library",
    name: "Library",
    note: "Pill controls, soft frames",
  },
  {
    key: "site",
    name: "assistant-ui",
    note: "8px controls, 6px frames",
  },
] as const;

type Design = (typeof DESIGNS)[number]["key"];

const SITE_RADII =
  ':root[data-library-design="site"]{--lib-press:var(--radius-control);--lib-field:var(--radius-control);--lib-frame:var(--radius-document);--lib-float:var(--radius-surface)}';

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}

let remembered: Design = "library";

function read(): Design {
  try {
    return window.localStorage.getItem(KEY) === "site" ? "site" : "library";
  } catch {
    return remembered;
  }
}

function useLibraryDesign() {
  return useSyncExternalStore(subscribe, read, () => "library" as const);
}

function setLibraryDesign(design: Design) {
  remembered = design;
  try {
    window.localStorage.setItem(KEY, design);
  } catch {
    // Blocked storage keeps the pick in memory for this page.
  }
  window.dispatchEvent(new Event(CHANGE));
}

/** Applies the reader's pick to the page: any page that draws Library chrome renders it once. */
export function LibraryDesignStyle() {
  const design = useLibraryDesign();
  useEffect(() => {
    document.documentElement.dataset["libraryDesign"] = design;
    return () => {
      delete document.documentElement.dataset["libraryDesign"];
    };
  }, [design]);
  return <style>{SITE_RADII}</style>;
}

/** Switches the Library's chrome between its own shapes and the site's design rules. */
export function DesignMenu() {
  const design = useLibraryDesign();

  return (
    <Menu.Root>
      <LibraryDesignStyle />
      <Menu.Trigger
        aria-label="Design"
        className="text-muted-foreground hover:text-foreground data-popup-open:text-foreground focus-visible:ring-ring/50 flex h-7 items-center gap-1.5 rounded-[var(--lib-press,9999px)] px-2 text-sm transition-colors outline-none focus-visible:ring-1"
      >
        <ShapesIcon className="size-4 sm:hidden" />
        <span className="hidden sm:inline">Design</span>
      </Menu.Trigger>
      <MenuPopup side="bottom" align="end" className="min-w-56">
        <Menu.RadioGroup
          value={design}
          onValueChange={setLibraryDesign}
          className="flex flex-col gap-0.5"
        >
          {DESIGNS.map((entry) => (
            <Menu.RadioItem
              key={entry.key}
              value={entry.key}
              className={menuItem}
            >
              {entry.name}
              <span className="text-muted-foreground font-normal">
                {entry.note}
              </span>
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
