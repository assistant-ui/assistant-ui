"use client";

import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { useId, useState } from "react";
import { SearchField } from "@/components/pages/library/section/section-search";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type BlockElementLink = {
  slug: string;
  title: string;
  description: string;
  /** The Elements section it belongs to (Messages, Tool use, …), or its Library category. */
  section: string;
  kind: "element" | "primitive";
  names: readonly string[];
  /** Where the badge goes; the element's page on /elements when absent. */
  href?: string;
};

type View = "used" | "unused";

const uniqueBySlug = (links: readonly BlockElementLink[]) => {
  const seen = new Set<string>();
  return links.filter((link) => {
    if (seen.has(link.slug)) return false;
    seen.add(link.slug);
    return true;
  });
};

/** Links by section, keeping the order they come in. */
const bySection = (links: readonly BlockElementLink[]) => {
  const groups = new Map<string, BlockElementLink[]>();
  for (const link of links)
    groups.set(link.section, [...(groups.get(link.section) ?? []), link]);
  return [...groups];
};

/**
 * A block's Elements as badges grouped by section, each group folding away,
 * with a search and, when given, the Elements it does not use yet.
 */
export function BlockElements({
  elements,
  unused = [],
}: {
  elements: readonly BlockElementLink[];
  unused?: readonly BlockElementLink[];
}) {
  const id = useId();
  const used = uniqueBySlug(elements);
  const left = uniqueBySlug(unused);
  const [open, setOpen] = useState(true);
  const [view, setView] = useState<View>("used");
  const [query, setQuery] = useState("");
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());

  const needle = query.trim().toLowerCase();
  const shown = (view === "used" ? used : left).filter(
    (link) =>
      !needle ||
      link.title.toLowerCase().includes(needle) ||
      link.names.some((name) => name.toLowerCase().includes(needle)),
  );
  const toggleGroup = (section: string) =>
    setFolded((current) => {
      const next = new Set(current);
      if (!next.delete(section)) next.add(section);
      return next;
    });

  return (
    <nav aria-labelledby={`${id}-title`}>
      <h2
        id={`${id}-title`}
        className="border-foreground/10 border-t pt-5 text-sm font-medium"
      >
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => setOpen((current) => !current)}
          className="flex w-full items-center gap-2 text-start"
        >
          <ChevronRightIcon
            aria-hidden
            className={cn(
              "text-muted-foreground size-3.5 shrink-0 transition-transform",
              open && "rotate-90",
            )}
          />
          Elements
          <span className="text-muted-foreground ms-auto text-xs font-normal tabular-nums">
            {left.length > 0
              ? `${used.length} used, ${left.length} left`
              : used.length}
          </span>
        </button>
      </h2>

      {open && (
        <div id={`${id}-body`} className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {left.length > 0 && (
              <Tabs
                value={view}
                onValueChange={(value) => setView(value as View)}
              >
                <TabsList className="*:h-6 *:gap-1.5 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8">
                  <TabsTrigger value="used">
                    In this block
                    <span className="tabular-nums opacity-60">
                      {used.length}
                    </span>
                  </TabsTrigger>
                  <TabsTrigger value="unused">
                    Not used yet
                    <span className="tabular-nums opacity-60">
                      {left.length}
                    </span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            )}
            <div className="flex min-w-0 flex-1 sm:max-w-72 sm:[&>div]:h-8">
              <SearchField
                value={query}
                onValueChange={setQuery}
                label="Elements"
              />
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="text-muted-foreground text-[13px]">
              {needle ? "No Elements match." : "Every Element is in use."}
            </p>
          ) : (
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
              {bySection(shown).map(([section, links]) => {
                const expanded = needle !== "" || !folded.has(section);
                return (
                  <div key={section} className="contents">
                    <dt>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        disabled={needle !== ""}
                        onClick={() => toggleGroup(section)}
                        className="text-muted-foreground hover:text-foreground flex h-6 w-full items-center gap-1.5 text-start text-[13px] transition-colors disabled:hover:text-current"
                      >
                        <ChevronRightIcon
                          aria-hidden
                          className={cn(
                            "size-3 shrink-0 transition-transform",
                            expanded && "rotate-90",
                          )}
                        />
                        <span className="truncate">{section}</span>
                        <span className="text-xs tabular-nums opacity-70">
                          {links.length}
                        </span>
                      </button>
                    </dt>
                    <dd className={cn(!expanded && "max-sm:hidden")}>
                      {expanded && (
                        <ul className="flex flex-wrap items-center gap-1.5">
                          {links.map((element) => (
                            <li key={element.slug}>
                              <Link
                                href={
                                  element.href ?? `/elements/${element.slug}`
                                }
                                title={element.description}
                                className="border-foreground/10 text-muted-foreground hover:text-foreground hover:border-foreground/20 inline-flex h-6 items-center rounded-full border px-2.5 text-[12px] transition-colors"
                              >
                                {element.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}
        </div>
      )}
    </nav>
  );
}
