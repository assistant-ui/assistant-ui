"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, CheckIcon, CopyIcon, ShuffleIcon } from "lucide-react";
import { LibraryDemo } from "@/components/pages/library/library-demo";
import type { IndexItem } from "@/components/pages/library/section/types";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";

export type PickerGroup = { name: string; items: IndexItem[] };

const iconButtonClass =
  "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] focus-visible:ring-ring inline-flex size-7 shrink-0 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2";

function CopyCommandButton({ command }: { command: string }) {
  const { isCopied, copyToClipboard } = useCopyToClipboard({
    copiedDuration: 1600,
  });
  return (
    <button
      type="button"
      onClick={() => copyToClipboard(command)}
      aria-label={`Copy ${command}`}
      className={iconButtonClass}
    >
      {isCopied ? (
        <CheckIcon aria-hidden className="size-3.5" />
      ) : (
        <CopyIcon aria-hidden className="size-3.5" />
      )}
      <span role="status" className="sr-only">
        {isCopied ? "Copied" : ""}
      </span>
    </button>
  );
}

/**
 * The library hero's aside: one component running, picked from a menu of every
 * component whose preview fits the frame, or at random.
 */
export function LibraryPicker({
  groups,
  initial,
}: {
  groups: readonly PickerGroup[];
  initial: string;
}) {
  const items = groups.flatMap((group) => group.items);
  const [slug, setSlug] = useState(initial);
  const item = items.find((entry) => entry.slug === slug) ?? items[0];
  if (!item?.demo) return null;

  const shuffle = () => {
    const others = items.filter((entry) => entry.slug !== item.slug);
    const next = others[Math.floor(Math.random() * others.length)];
    if (next) setSlug(next.slug);
  };

  return (
    <figure className="flex min-w-0 flex-col">
      <div
        className="border-foreground/10 rounded-document bg-background flex h-[28rem] flex-col overflow-hidden border"
        style={{
          boxShadow:
            "0 1px 2px rgb(0 0 0 / 0.05), 0 24px 48px -20px rgb(0 0 0 / 0.28)",
        }}
      >
        <div className="border-foreground/10 flex h-11 shrink-0 items-center gap-1 border-b ps-1.5 pe-2">
          <Select
            value={item.slug}
            onValueChange={(next) => next !== null && setSlug(next)}
            items={items.map((entry) => ({
              value: entry.slug,
              label: entry.title,
            }))}
          >
            <SelectTrigger
              size="sm"
              aria-label="Component"
              className="hover:bg-foreground/[0.05] h-7 shrink-0 bg-transparent px-2 text-[13px] font-medium data-[size=sm]:h-7"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              {groups.map((group) => (
                <SelectGroup key={group.name}>
                  <SelectLabel>{group.name}</SelectLabel>
                  {group.items.map((entry) => (
                    <SelectItem key={entry.slug} value={entry.slug}>
                      {entry.title}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
          <span className="text-muted-foreground hidden min-w-0 flex-1 truncate ps-2 text-end font-mono text-xs [font-variant-ligatures:none] sm:block">
            {item.command}
          </span>
          <span className="flex-1 sm:hidden" />
          {item.command && <CopyCommandButton command={item.command} />}
          <button
            type="button"
            onClick={shuffle}
            aria-label="Show another component"
            className={iconButtonClass}
          >
            <ShuffleIcon aria-hidden className="size-3.5" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-5">
          <LibraryDemo key={item.slug} demo={item.demo} />
        </div>
      </div>
      <figcaption className="flex items-baseline justify-between gap-4 pt-3 text-[13px]">
        <span className="text-muted-foreground min-w-0 text-pretty">
          {item.description}
        </span>
        <Link
          href={item.href}
          className="group/open text-foreground inline-flex shrink-0 items-center gap-1 font-medium"
        >
          Open
          <ArrowRightIcon
            aria-hidden
            className="size-3.5 transition-transform duration-200 group-hover/open:translate-x-0.5 motion-reduce:transition-none"
          />
        </Link>
      </figcaption>
    </figure>
  );
}
