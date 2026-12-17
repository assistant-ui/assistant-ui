import type { Metadata, PageProps } from "@farm.js/core";
import { notFound } from "@farm.js/core/navigation";
import { createOgMetadata } from "@/lib/og";
import { DemoCard } from "@/components/pages/elements/demo-card";
import {
  SectionHeader,
  SectionIndex,
} from "@/components/pages/elements/section-index";
import { CartToggle } from "@/components/pages/elements/cart/cart-toggle";
import { ElementsCart } from "@/components/pages/elements/cart/elements-cart";
import { PageFrame } from "@/components/shared/page-frame";
import { UiLibDemo } from "@/components/ui-libs/demos";
import { typeDeck, typePage } from "@/components/shared/type";
import { getUiLib, uiLibRegistryName } from "@/lib/ui-libs";
import { cn } from "@/lib/utils";
import UiLibEntryPage from "./(detail)/[slug]/page";

export const ppr = true;

const sectionId = (label: string) => label.toLowerCase().replace(/\s+/g, "-");

export async function generateMetadata({
  params,
}: PageProps<"/ui/[lib]">): Promise<Metadata> {
  const lib = getUiLib(params.lib);
  if (!lib) return {};
  return {
    title: lib.title,
    description: lib.description,
    ...createOgMetadata(lib.title, lib.description),
  };
}

export default async function UiLibPage(props: PageProps<"/ui/[lib]">) {
  const { params } = props;
  const lib = getUiLib(params.lib);
  if (!lib) notFound();
  const { sections } = lib.registry;
  const entries = sections.flatMap((section) => section.elements);
  if (entries.length === 1) {
    return (
      <PageFrame pad="sub">
        <UiLibEntryPage
          {...props}
          params={{ ...params, slug: entries[0]!.slug }}
        />
      </PageFrame>
    );
  }
  // The cart is shared with /elements, so a library's entries are keyed by
  // their path to keep them apart.
  const cartKey = (slug: string) => `${lib.id}/${slug}`;
  let runningIndex = 0;

  return (
    <PageFrame pad="sub">
      <header className="max-w-xl">
        <h1 className={typePage}>{lib.title}</h1>
        <p className={cn("mt-4", typeDeck)}>{lib.description}</p>
      </header>

      {sections.length > 1 ? (
        <SectionIndex
          sections={sections.map((section) => ({
            id: sectionId(section.label),
            label: section.label,
            count: section.elements.length,
          }))}
        />
      ) : null}

      <div className="mt-20 flex flex-col gap-20">
        {sections.map((section, sectionIndex) => (
          <section
            key={section.label}
            id={sectionId(section.label)}
            className="border-foreground/10 scroll-mt-24 border-t pt-6"
          >
            <SectionHeader
              index={sectionIndex + 1}
              label={section.label}
              count={section.elements.length}
              noun={section.elements.length === 1 ? "block" : "blocks"}
            />
            <p className="text-muted-foreground mt-2 text-[13px]">
              {section.description}
            </p>
            <div className="mt-8 grid gap-x-6 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
              {section.elements.map((entry) => {
                runningIndex += 1;
                return (
                  <DemoCard
                    key={entry.slug}
                    href={`/ui/${lib.id}/${entry.slug}`}
                    index={runningIndex}
                    title={entry.title}
                    description={entry.description}
                    {...(entry.wide ? { wide: true } : {})}
                    captionAction={
                      <CartToggle
                        slug={cartKey(entry.slug)}
                        title={entry.title}
                      />
                    }
                  >
                    <UiLibDemo lib={lib.id} slug={entry.slug} />
                  </DemoCard>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <ElementsCart
        elements={Object.fromEntries(
          entries.map((entry) => [
            cartKey(entry.slug),
            {
              title: entry.title,
              registryName: uiLibRegistryName(lib, entry.slug),
              href: `/ui/${lib.id}/${entry.slug}`,
            },
          ]),
        )}
      />
    </PageFrame>
  );
}
