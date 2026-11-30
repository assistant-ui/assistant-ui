import Link from "next/link";
import type { IndexItem } from "@/components/pages/library/section/types";
import { SkillGlyph } from "./skill-glyphs";
import { SKILL_INFO } from "./skill-info";

/** A skill as a small card: its glyph, its name, one line on what it does, and the command that calls it. */
export function SkillCard({ item }: { item: IndexItem }) {
  const info = SKILL_INFO[item.slug];
  return (
    <li className="flex min-w-0">
      <Link
        href={item.href}
        data-nav-glyph-motion
        className="group/navlink rounded-document bg-foreground/[0.03] hover:bg-foreground/[0.05] dark:bg-foreground/[0.045] dark:hover:bg-foreground/[0.07] focus-visible:ring-ring flex w-full min-w-0 flex-col gap-5 p-5 transition-colors outline-none focus-visible:ring-2"
      >
        <span className="bg-background grid h-12 w-16 place-items-center rounded-[4px]">
          <SkillGlyph name={item.slug} />
        </span>
        <div className="flex flex-col gap-1">
          <h3 className="truncate text-[13.5px] font-medium underline-offset-4 group-hover/navlink:underline">
            {info?.title ?? item.title}
          </h3>
          <p className="text-muted-foreground text-[13px] leading-relaxed text-pretty">
            {info?.summary ?? item.description}
          </p>
        </div>
        <span className="text-muted-foreground mt-auto font-mono text-xs [font-variant-ligatures:none]">
          /{item.slug}
        </span>
      </Link>
    </li>
  );
}
