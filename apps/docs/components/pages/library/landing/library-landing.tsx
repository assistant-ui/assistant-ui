"use client";

import { useState } from "react";
import Link from "next/link";
import { demoCanvasClass } from "@/components/demo/utils/canvas";
import { LibraryDemo } from "@/components/pages/library/library-demo";
import { CopyCommand } from "@/components/pages/library/section/item-cards";
import type {
  IndexItem,
  IndexSection,
} from "@/components/pages/library/section/types";
import { cn } from "@/lib/utils";

export function LibraryLanding({
  sections,
  featured,
}: {
  sections: IndexSection[];
  featured: IndexItem[];
}) {
  const [active, setActive] = useState(featured[0]?.slug);
  const item = featured.find((entry) => entry.slug === active) ?? featured[0];
  const total = sections.reduce((count, section) => count + section.count, 0);

  return (
    <div className="mx-auto max-w-5xl pb-24">
      <header>
        <h1 className="font-display tracking-section text-2xl font-[550]">
          Library
        </h1>
        <p className="text-muted-foreground mt-1 text-[14px] leading-relaxed text-pretty">
          {total} things to install: components, examples, packages, utilities
          and skills.
        </p>
      </header>

      {item?.demo && (
        <>
          <div className="border-foreground/10 rounded-document mt-8 overflow-hidden border">
            <div
              className={cn(demoCanvasClass, "h-[440px] rounded-none border-0")}
            >
              <LibraryDemo key={item.slug} demo={item.demo} />
            </div>
            <div className="border-foreground/10 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t px-4 py-3">
              <Link
                href={item.href}
                className="shrink-0 text-[13.5px] font-medium underline-offset-4 hover:underline"
              >
                {item.title}
              </Link>
              <p className="text-muted-foreground min-w-0 flex-1 truncate text-[13px]">
                {item.description}
              </p>
              {item.command && (
                <CopyCommand command={item.command} label={item.title} />
              )}
            </div>
          </div>
          <div
            role="group"
            aria-label="Preview"
            className="mt-3 flex flex-wrap gap-1"
          >
            {featured.map((entry) => {
              const pressed = entry.slug === item.slug;
              return (
                <button
                  key={entry.slug}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => setActive(entry.slug)}
                  className={cn(
                    "rounded-control h-7 px-2 text-[13px] transition-colors",
                    pressed
                      ? "bg-foreground/[0.06] text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {entry.title}
                </button>
              );
            })}
          </div>
        </>
      )}

      <ul className="border-foreground/10 mt-14 grid gap-x-8 gap-y-6 border-t pt-6 sm:grid-cols-2 lg:grid-cols-5">
        {sections.map((section) => (
          <li key={section.slug}>
            <Link href={section.href} className="group block">
              <span className="flex items-baseline gap-2 text-sm font-medium">
                <span className="underline-offset-4 group-hover:underline">
                  {section.name}
                </span>
                <span className="text-muted-foreground text-xs font-normal tabular-nums">
                  {section.count}
                </span>
              </span>
              <span className="text-muted-foreground mt-1 block text-[13px] leading-relaxed">
                {section.description}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
