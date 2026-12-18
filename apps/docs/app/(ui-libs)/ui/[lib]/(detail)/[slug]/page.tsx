import type { Metadata, PageProps } from "@farm.js/core";
import { Link } from "@farm.js/core/client";
import { notFound } from "@farm.js/core/navigation";
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react";
import {
  demoCanvasClass,
  demoFrameClass,
} from "@/components/demo/utils/canvas";
import { ShadcnInstallTabs } from "@/components/pages/docs/fumadocs/install/package-manager-tabs";
import { typeDeck, typePage } from "@/components/shared/type";
import { UiLibDemo } from "@/components/ui-libs/demos";
import { createOgMetadata } from "@/lib/og";
import { uiLibDocs } from "@/lib/source";
import {
  UI_LIBS,
  getUiLib,
  uiLibRegistryName,
  type UiLib,
} from "@/lib/ui-libs";
import { cn } from "@/lib/utils";
import { getMDXComponents } from "@/mdx-components";

export const ppr = true;

function tocTitle(node: unknown): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(tocTitle).join("");
  if (typeof node === "object" && "props" in node) {
    return tocTitle(
      (node as { props?: { children?: unknown } }).props?.children,
    );
  }
  return "";
}

function lookup(params: { lib: string; slug: string }) {
  const { lib: id, slug } = params;
  const lib = getUiLib(id);
  if (!lib) return undefined;
  const entries = lib.registry.sections.flatMap((section) => section.elements);
  const index = entries.findIndex((entry) => entry.slug === slug);
  if (index === -1) return undefined;
  return { lib, entries, index, entry: entries[index]! };
}

export function generateStaticParams({ params }: { params: { lib: string } }) {
  const lib = getUiLib(params.lib);
  if (!lib) return [];
  const { sections } = lib.registry;
  return sections.flatMap((section) =>
    section.elements.map((entry) => ({ slug: entry.slug })),
  );
}

export async function generateMetadata({
  params,
}: PageProps<"/ui/[lib]/[slug]">): Promise<Metadata> {
  const found = lookup(params);
  if (!found) return {};
  const title = `${found.entry.title} | ${found.lib.title}`;
  return {
    title,
    description: found.entry.description,
    ...createOgMetadata(found.entry.title, found.entry.description),
  };
}

function docsFor(lib: UiLib, slug: string) {
  const loader = uiLibDocs[lib.id as (typeof UI_LIBS)[number]["id"]];
  return loader?.getPage([slug]);
}

export default async function UiLibEntryPage({
  params,
}: PageProps<"/ui/[lib]/[slug]">) {
  const found = lookup(params);
  if (!found) notFound();
  const { lib, entries, index, entry } = found;
  const page = docsFor(lib, entry.slug);
  const data = page ? await page.data.load() : undefined;
  const Body = data?.body;
  const toc = [
    { title: "Installation", url: "#installation" },
    ...(data?.toc ?? [])
      .filter((item) => item.depth <= 2)
      .map((item) => ({ title: tocTitle(item.title), url: item.url })),
  ];
  const previous = entries[index - 1];
  const next = entries[index + 1];
  const href = (slug: string) => `/ui/${lib.id}/${slug}`;

  return (
    <div
      className={cn(
        "[&_article_h2]:scroll-mt-24 [&_article_h3]:scroll-mt-24 [&_section]:scroll-mt-24",
        toc.length >= 3 &&
          "xl:grid xl:grid-cols-[minmax(0,1fr)_10rem] xl:gap-12",
      )}
    >
      <div className="min-w-0">
        <header className="mt-8 lg:mt-0">
          <h1 className={typePage}>{entry.title}</h1>
          <p className={cn("mt-4", typeDeck)}>{entry.description}</p>
        </header>

        <figure className="mt-10">
          <div
            className={cn(
              entry.flush ? demoFrameClass : demoCanvasClass,
              entry.tall ? "h-[min(85vh,820px)]" : "h-[420px]",
            )}
          >
            <UiLibDemo lib={lib.id} slug={entry.slug} />
          </div>
          <figcaption className="text-muted-foreground mt-2.5 text-xs">
            fig. 01
          </figcaption>
        </figure>

        <article className="docs-prose prose mt-12 max-w-none">
          <section id="installation">
            <h2>Installation</h2>
            <div className="mt-4">
              <ShadcnInstallTabs
                urls={[`"@assistant-ui/${uiLibRegistryName(lib, entry.slug)}"`]}
              />
            </div>
          </section>
          {Body ? <Body components={getMDXComponents()} /> : null}
        </article>

        <nav
          aria-label={`Previous and next in ${lib.title}`}
          className="border-foreground/10 mt-16 flex items-center justify-between gap-4 border-t pt-6"
        >
          {previous ? (
            <Link
              href={href(previous.slug)}
              scroll={false}
              className="group text-muted-foreground hover:text-foreground flex items-center gap-2 text-[13px] transition-colors"
            >
              <ArrowLeftIcon className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
              {previous.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              href={href(next.slug)}
              scroll={false}
              className="group text-muted-foreground hover:text-foreground flex items-center gap-2 text-[13px] transition-colors"
            >
              {next.title}
              <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </div>
      {toc.length >= 3 ? (
        <nav aria-label="On this page" className="hidden xl:block">
          <div className="bg-background sticky top-12 -mt-20 flex max-h-[calc(100dvh-3rem)] w-40 [scrollbar-width:none] flex-col gap-2 overflow-y-auto pt-20 pb-8 text-xs [&::-webkit-scrollbar]:hidden">
            <span className="text-foreground/40">On this page</span>
            {toc.map((item) => (
              <a
                key={item.url}
                href={item.url}
                className="text-muted-foreground hover:text-foreground truncate transition-colors"
              >
                {item.title}
              </a>
            ))}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
