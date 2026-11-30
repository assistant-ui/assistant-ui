import Link from "next/link";
import type { IndexItem } from "@/components/pages/library/section/types";
import { UtilityGlyph } from "./utility-glyphs";
import { UTILITY_SUMMARIES } from "./utility-info";

/** A utility as a small card: its glyph, its name, one line on what it does, and the command that installs it. */
export function UtilityCard({ item }: { item: IndexItem }) {
  return (
    <li className="flex min-w-0">
      <Link
        href={item.href}
        data-nav-glyph-motion
        className="group/navlink rounded-document bg-foreground/[0.03] hover:bg-foreground/[0.05] dark:bg-foreground/[0.045] dark:hover:bg-foreground/[0.07] focus-visible:ring-ring flex w-full min-w-0 flex-col gap-5 p-5 transition-colors outline-none focus-visible:ring-2"
      >
        <span className="bg-background grid h-12 w-16 place-items-center rounded-[4px]">
          <UtilityGlyph name={item.slug} />
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="truncate text-[13.5px] font-medium underline-offset-4 group-hover/navlink:underline">
            {item.title}
          </h3>
          <p className="text-muted-foreground text-[13px] leading-relaxed text-pretty">
            {UTILITY_SUMMARIES[item.slug] ?? item.description}
          </p>
        </div>
        {item.command && (
          <span className="text-muted-foreground mt-auto font-mono text-xs [overflow-wrap:anywhere] [font-variant-ligatures:none]">
            {item.command}
          </span>
        )}
      </Link>
    </li>
  );
}
