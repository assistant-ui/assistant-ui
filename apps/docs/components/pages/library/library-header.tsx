"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { McpDialog } from "@/components/pages/library/mcp-dialog";
import { SetupDialog } from "@/components/pages/library/setup-dialog";
import {
  LIBRARY_NAV,
  type LibraryNavCategory,
} from "@/components/pages/library/library-nav";
import { HeaderBrandLink } from "@/components/shared/header-brand-link";
import { NavGlyph } from "@/components/shared/nav-glyph";
import { NavItemsRoot } from "@/components/shared/nav-items";
import { buttonVariants } from "@/components/ui/button";
import {
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  headerBarClassName,
  headerSlashClassName,
} from "@/components/shared/header-chrome";
import { useScrolled } from "@/hooks/use-scrolled";
import type { LibrarySectionSlug, SetupProvider } from "@/lib/registry";
import { cn } from "@/lib/utils";

const tabClassName =
  "flex h-7 shrink-0 items-center rounded-md px-1.5 text-sm transition-colors sm:px-2";

type Section = { slug: string; name: string };

function sectionHref(slug: string) {
  return `/library/${slug}`;
}

function isSectionActive(pathname: string, slug: string) {
  const href = sectionHref(slug);
  return pathname === href || pathname.startsWith(`${href}/`);
}

function CategoryCard({
  section,
  category,
}: {
  section: string;
  category: LibraryNavCategory;
}) {
  return (
    <NavigationMenuLink
      closeOnClick
      render={
        <Link
          href={`${sectionHref(section)}#${category.slug}`}
          data-nav-glyph-motion
          className="group/navlink flex flex-col gap-2"
        >
          <NavGlyph kind={category.glyph} size="lg" />
          <span className="group-hover/navlink:bg-muted flex flex-col rounded-md px-2 py-2 transition-colors">
            <span className="text-sm">{category.label}</span>
            <span className="text-muted-foreground text-xs">
              {category.description}
            </span>
          </span>
        </Link>
      }
    />
  );
}

function SectionMenu({ section }: { section: Section }) {
  const pathname = usePathname();
  const href = sectionHref(section.slug);
  const active = isSectionActive(pathname, section.slug);
  const categories = LIBRARY_NAV[section.slug as LibrarySectionSlug] ?? [];

  if (categories.length === 0) {
    return (
      <NavigationMenuItem value={section.slug}>
        <NavigationMenuLink
          closeOnClick
          render={
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                tabClassName,
                active
                  ? "text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {section.name}
            </Link>
          }
        />
      </NavigationMenuItem>
    );
  }

  const columns =
    categories.length <= 2
      ? "grid-cols-2"
      : categories.length === 3
        ? "grid-cols-3"
        : categories.length === 4
          ? "grid-cols-2 lg:grid-cols-4"
          : "grid-cols-2 lg:grid-cols-5";

  return (
    <NavigationMenuItem value={section.slug}>
      <NavigationMenuTrigger
        className={cn(
          tabClassName,
          "data-[popup-open]:text-foreground group/trigger cursor-pointer gap-1",
          active
            ? "text-foreground font-medium"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        {section.name}
        <ChevronDown className="size-3 opacity-60 transition-[rotate] duration-200 group-data-[popup-open]/trigger:rotate-180 motion-reduce:transition-none" />
      </NavigationMenuTrigger>
      <NavigationMenuContent className="w-full">
        <div className="mx-auto w-full max-w-7xl px-4 pt-7 pb-6">
          <div className={cn("grid gap-x-6 gap-y-4 lg:gap-x-8", columns)}>
            {categories.map((category) => (
              <CategoryCard
                key={category.slug}
                section={section.slug}
                category={category}
              />
            ))}
          </div>
          <div className="border-foreground/10 mt-6 border-t pt-4">
            <NavigationMenuLink
              closeOnClick
              render={
                <Link
                  href={href}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm transition-colors"
                >
                  All {section.name.toLowerCase()}
                </Link>
              }
            />
          </div>
        </div>
      </NavigationMenuContent>
    </NavigationMenuItem>
  );
}

export function LibraryHeader({
  sections,
  setup,
}: {
  sections: readonly Section[];
  setup: { providers: SetupProvider[]; page: string };
}) {
  const pathname = usePathname();
  const scrolled = useScrolled();

  return (
    <header className="sticky top-0 z-50 w-full shrink-0">
      <NavItemsRoot label="Library">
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

          {/* Below md the tabs stay plain links; the glyph menu only mounts where it can open. */}
          <nav
            aria-label="Library sections"
            className="order-last -mx-1.5 flex h-10 w-[calc(100%+0.75rem)] [scrollbar-width:none] items-center gap-0.5 overflow-x-auto md:hidden [&::-webkit-scrollbar]:hidden"
          >
            {sections.map((section) => {
              const href = sectionHref(section.slug);
              const active = isSectionActive(pathname, section.slug);
              return (
                <Link
                  key={section.slug}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    tabClassName,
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

          <NavigationMenuList className="order-last -mx-1.5 hidden h-12 w-auto flex-1 items-center gap-1 md:order-none md:mx-0 md:ms-6 md:flex">
            {sections.map((section) => (
              <SectionMenu key={section.slug} section={section} />
            ))}
          </NavigationMenuList>

          <div className="flex items-center gap-1 sm:gap-2">
            <SetupDialog providers={setup.providers} page={setup.page} />
            <McpDialog />
            <Link
              href="/library/create"
              aria-current={pathname === "/library/create" ? "page" : undefined}
              className={buttonVariants({ size: "sm" })}
            >
              Create
            </Link>
          </div>
        </div>
      </NavItemsRoot>
    </header>
  );
}
