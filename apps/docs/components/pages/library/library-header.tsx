"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { McpDialog } from "@/components/pages/library/mcp-dialog";
import { SetupDialog } from "@/components/pages/library/setup-dialog";
import { Button } from "@/components/ui/button";
import { HeaderActions } from "@/components/shared/header-actions";
import { HeaderBrandLink } from "@/components/shared/header-brand-link";
import {
  headerBarClassName,
  headerSlashClassName,
} from "@/components/shared/header-chrome";
import { useScrolled } from "@/hooks/use-scrolled";
import type { SetupProvider } from "@/lib/registry";
import { cn } from "@/lib/utils";

const GITHUB_URL =
  "https://github.com/assistant-ui/assistant-ui/tree/main/apps/registry";

const NAV_ITEMS: readonly { label: string; href?: string }[] = [
  { label: "Components", href: "/library/components" },
  { label: "Examples", href: "/library/examples" },
  { label: "Packages", href: "/library/packages" },
  { label: "Utilities", href: "/library/utilities" },
  { label: "Skills", href: "/library/skills" },
];

const navItem =
  "flex h-7 items-center rounded-md px-2 text-sm transition-colors";

export function LibraryHeader({
  setup,
}: {
  setup: { providers: SetupProvider[]; page: string };
}) {
  const pathname = usePathname();
  const scrolled = useScrolled();

  return (
    <header className="sticky top-0 z-50 w-full shrink-0">
      <div
        className={cn(
          "relative flex h-12 w-full items-center justify-between gap-2 px-4",
          headerBarClassName(scrolled, "mx-auto max-w-7xl"),
        )}
      >
        <div className="flex min-w-0 items-center">
          <HeaderBrandLink showLabel={false} />
          <span className={headerSlashClassName}>/</span>
          <Link
            href="/library"
            className="text-foreground hover:text-foreground/80 text-sm font-medium transition-colors"
          >
            Library
          </Link>
          <nav
            aria-label="Library"
            className="ms-3 flex min-w-0 [scrollbar-width:none] items-center gap-0.5 overflow-x-auto sm:ms-6 sm:gap-1 [&::-webkit-scrollbar]:hidden [&>*]:shrink-0"
          >
            {NAV_ITEMS.map((item) => {
              if (!item.href) {
                return (
                  <span
                    key={item.label}
                    aria-disabled="true"
                    title="Coming soon"
                    className={cn(
                      navItem,
                      "text-muted-foreground/50 cursor-default",
                    )}
                  >
                    {item.label}
                  </span>
                );
              }
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    navItem,
                    active
                      ? "text-foreground font-medium"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <HeaderActions
          githubHref={GITHUB_URL}
          githubLabel="View on GitHub"
          githubClassName="hidden sm:flex"
        >
          <SetupDialog providers={setup.providers} page={setup.page} />
          <McpDialog />
          <Button size="sm">Create</Button>
        </HeaderActions>
      </div>
    </header>
  );
}
