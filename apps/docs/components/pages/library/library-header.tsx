"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { McpDialog } from "@/components/pages/library/mcp-dialog";
import { SetupDialog } from "@/components/pages/library/setup-dialog";
import { HeaderActions } from "@/components/shared/header-actions";
import { HeaderBrandLink } from "@/components/shared/header-brand-link";
import { buttonVariants } from "@/components/ui/button";
import {
  headerBarClassName,
  headerSlashClassName,
} from "@/components/shared/header-chrome";
import { useScrolled } from "@/hooks/use-scrolled";
import type { SetupProvider } from "@/lib/registry";
import { cn } from "@/lib/utils";

const GITHUB_URL =
  "https://github.com/assistant-ui/assistant-ui/tree/main/apps/registry";

const navItem =
  "flex h-7 shrink-0 items-center rounded-md px-1.5 text-sm transition-colors sm:px-2";

export function LibraryHeader({
  sections,
  setup,
}: {
  sections: readonly { slug: string; name: string }[];
  setup: { providers: SetupProvider[]; page: string };
}) {
  const pathname = usePathname();
  const scrolled = useScrolled();

  return (
    <header className="sticky top-0 z-50 w-full shrink-0">
      <div
        className={cn(
          "relative flex w-full flex-wrap items-center justify-between gap-x-2 px-4",
          headerBarClassName(scrolled, "mx-auto max-w-7xl"),
        )}
      >
        <div className="flex h-12 min-w-0 items-center">
          <HeaderBrandLink showLabel={false} />
          <span className={headerSlashClassName}>/</span>
          <Link
            href="/library"
            className="text-foreground hover:text-foreground/80 text-sm font-medium transition-colors"
          >
            Library
          </Link>
        </div>

        {/* Below sm the tabs take a row of their own, so none is cut off beside the actions. */}
        <nav
          aria-label="Library"
          className="order-last -mx-1.5 flex h-10 w-[calc(100%+0.75rem)] [scrollbar-width:none] items-center gap-0.5 overflow-x-auto sm:order-none sm:mx-0 sm:ms-6 sm:h-12 sm:w-auto sm:flex-1 sm:gap-1 [&::-webkit-scrollbar]:hidden"
        >
          {sections.map((section) => {
            const href = `/library/${section.slug}`;
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={section.slug}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  navItem,
                  active
                    ? "text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {section.name}
              </Link>
            );
          })}
        </nav>

        <HeaderActions
          githubHref={GITHUB_URL}
          githubLabel="View on GitHub"
          githubClassName="hidden sm:flex"
        >
          <SetupDialog providers={setup.providers} page={setup.page} />
          <McpDialog />
          <Link
            href="/library/create"
            aria-current={pathname === "/library/create" ? "page" : undefined}
            className={buttonVariants({ size: "sm" })}
          >
            Create
          </Link>
        </HeaderActions>
      </div>
    </header>
  );
}
