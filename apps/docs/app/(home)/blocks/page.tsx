import type { Metadata } from "@farm.js/core";
import { BlockCard } from "@/components/pages/blocks/block-card";
import { PageFrame } from "@/components/shared/page-frame";
import { typeDeck, typePage } from "@/components/shared/type";
import { BLOCKS } from "@/lib/blocks";
import { createOgMetadata } from "@/lib/og";
import { cn } from "@/lib/utils";

export const ppr = true;

const title = "Blocks";
const description =
  "Working agent apps built with assistant-ui. Try each one, read its files, and see what it needs to run.";

export const metadata: Metadata = {
  title,
  description,
  ...createOgMetadata(title, description),
};

export default function BlocksPage() {
  return (
    <PageFrame pad="sub">
      <header className="max-w-2xl">
        <h1 className={typePage}>Agent apps you can take apart.</h1>
        <p className={cn(typeDeck, "mt-4 max-w-[52ch]")}>
          Each block is a working app built with assistant-ui. Open one to try
          it, read its files, and see what it needs to run.
        </p>
      </header>

      <div className="border-foreground/10 mt-16 grid gap-x-8 gap-y-12 border-t pt-10 sm:grid-cols-2 md:mt-20 md:pt-12 lg:grid-cols-3">
        {BLOCKS.map((block, index) => (
          <BlockCard key={block.slug} index={index + 1} {...block} />
        ))}
      </div>
    </PageFrame>
  );
}
