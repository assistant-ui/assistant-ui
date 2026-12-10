"use client";

import { Link } from "@farm.js/core/client";
import { ArrowUpRightIcon } from "lucide-react";

type RelatedGroup = {
  label: string;
  items: readonly { title: string; href: string }[];
};

const KINDS: Record<string, string> = {
  components: "Component",
  utilities: "Utility",
  blocks: "Block",
  themes: "Theme",
  examples: "Example",
  packages: "Package",
  skills: "Skill",
};

/** What kind of item a Library link opens, read from its section. */
export const kindOf = (href: string) =>
  KINDS[href.split("/")[2] ?? ""] ?? "Item";

const heading = "text-muted-foreground flex items-baseline gap-2 text-xs";

/** One full-width row per item: its name, what kind of thing it is, and an arrow. */
export function RelatedList({ related }: { related: readonly RelatedGroup[] }) {
  return (
    <div className="flex flex-col gap-8 p-6">
      {related.map((group) => (
        <section key={group.label} aria-label={group.label}>
          <h2 className={heading}>
            {group.label}
            <span className="tabular-nums">{group.items.length}</span>
          </h2>
          <ul className="divide-foreground/10 mt-2 divide-y">
            {group.items.map((entry) => (
              <li key={entry.href}>
                <Link
                  href={entry.href}
                  className="group/row hover:bg-foreground/[0.03] -mx-2 flex h-10 items-center gap-3 rounded-[var(--lib-field,12px)] px-2 text-sm transition-colors motion-reduce:transition-none"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {entry.title}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {kindOf(entry.href)}
                  </span>
                  <ArrowUpRightIcon className="text-muted-foreground group-hover/row:text-foreground size-3.5 transition-colors motion-reduce:transition-none" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
