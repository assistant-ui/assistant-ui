"use client";

import { Link } from "@farm.js/core/client";
import { usePathname } from "@farm.js/core/navigation";
import { McpDialog } from "@/components/pages/library/mcp-dialog";
import { SavedSheet } from "@/components/pages/library/saved-sheet";
import { DesignMenu } from "@/components/pages/library/library-design";
import { ThemeMenu } from "@/components/pages/library/themes/theme-menu";
import { SetupDialog } from "@/components/pages/library/setup-dialog";
import { HeaderBrandLink } from "@/components/shared/header-brand-link";
import {
  headerBarClassName,
  headerSlashClassName,
} from "@/components/shared/header-chrome";
import { useScrolled } from "@/hooks/use-scrolled";
import type { SetupProvider } from "@/lib/registry";
import { cn } from "@/lib/utils";

const navItem =
  "flex h-7 shrink-0 items-center rounded-[var(--lib-press,9999px)] px-1.5 text-sm transition-colors sm:px-2";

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

        <div className="flex items-center gap-1 sm:gap-2">
          <SetupDialog providers={setup.providers} page={setup.page} />
          <McpDialog />
          <DesignMenu />
          <ThemeMenu />
          <SavedSheet />
        </div>
      </div>
    </header>
  );
}
