"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type NavGroup = {
  name: string;
  /** The heading drawn over the first of a run of groups that share it. */
  parent?: string;
  components: readonly { slug: string; title: string }[];
};

/** The sidebar's list: each group folds away under its name and count, and an open group's rows hang off a hairline that marks the page being read. A lone group named like the list shows its rows alone. */
export function SidebarNav({
  label,
  groups,
  current,
  href,
  filtering,
}: {
  label: string;
  groups: readonly NavGroup[];
  current: string;
  href: (slug: string) => string;
  /** Whether a filter narrowed the groups, which opens every one of them. */
  filtering: boolean;
}) {
  const home = groups.find((group) =>
    group.components.some((component) => component.slug === current),
  )?.name;
  const [state, setState] = useState<{
    page: string;
    toggled: Record<string, boolean>;
  }>({ page: current, toggled: {} });
  const toggled = state.page === current ? state.toggled : {};
  const isOpen = (name: string) =>
    filtering || (toggled[name] ?? (home ? name === home : true));

  const lone = groups.length === 1 && groups[0]?.name === label;

  return (
    <nav aria-label={label} className="mt-2 flex flex-col gap-1">
      {groups.map((group, index) => {
        const open = lone || isOpen(group.name);
        const before = groups[index - 1]?.parent;
        return (
          <div key={group.name} className="flex flex-col gap-0.5">
            {group.parent && group.parent !== before && (
              <p className="text-muted-foreground px-2 pb-1 text-xs">
                {group.parent}
              </p>
            )}
            {!group.parent && before && (
              <div aria-hidden className="bg-foreground/10 mx-2 my-2 h-px" />
            )}
            {!lone && (
              <button
                type="button"
                aria-expanded={open}
                disabled={filtering}
                onClick={() =>
                  setState({
                    page: current,
                    toggled: { ...toggled, [group.name]: !open },
                  })
                }
                className="hover:bg-foreground/[0.04] focus-visible:ring-ring/50 flex h-7 w-full items-center gap-1.5 rounded-[var(--lib-field,12px)] px-2 text-left text-[13px] font-medium transition-colors outline-none focus-visible:ring-1 motion-reduce:transition-none"
              >
                <ChevronRightIcon
                  className={cn(
                    "text-muted-foreground size-3.5 shrink-0 transition-transform motion-reduce:transition-none",
                    open && "rotate-90",
                  )}
                />
                <span className="min-w-0 flex-1 truncate">{group.name}</span>
                <span className="text-muted-foreground text-xs font-normal tabular-nums">
                  {group.components.length}
                </span>
              </button>
            )}
            {open && (
              <div
                className={cn(
                  "border-foreground/10 mb-2 flex flex-col border-s",
                  lone ? "ms-2" : "ms-[15px]",
                )}
              >
                {group.components.map((component) => {
                  const active = component.slug === current;
                  return (
                    <Link
                      key={component.slug}
                      href={href(component.slug)}
                      scroll={false}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "-ms-px flex h-7 items-center border-s ps-3 pe-2 text-[13px] transition-colors motion-reduce:transition-none",
                        active
                          ? "border-foreground text-foreground"
                          : "text-muted-foreground hover:border-foreground/30 hover:text-foreground border-transparent",
                      )}
                    >
                      <span className="min-w-0 truncate">
                        {component.title}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
