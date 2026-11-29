"use client";

import Image from "next/image";
import Link from "next/link";
import { CheckIcon, CopyIcon } from "lucide-react";
import { DemoCard } from "@/components/pages/elements/demo-card";
import { LibraryDemo } from "@/components/pages/library/library-demo";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";
import type { IndexItem } from "./types";

export function CopyCommand({
  command,
  label,
  className,
}: {
  command: string;
  label: string;
  className?: string;
}) {
  const { isCopied, copyToClipboard } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  return (
    <button
      type="button"
      onClick={() => copyToClipboard(command)}
      aria-label={`Copy the install command for ${label}`}
      className={cn(
        "group/copy text-muted-foreground hover:text-foreground flex max-w-full min-w-0 items-center gap-2 font-mono text-xs transition-colors",
        className,
      )}
    >
      <span className="truncate">{command}</span>
      {isCopied ? (
        <CheckIcon aria-hidden className="size-3.5 shrink-0" />
      ) : (
        <CopyIcon
          aria-hidden
          className="size-3.5 shrink-0 opacity-50 group-hover/copy:opacity-100"
        />
      )}
    </button>
  );
}

/** A live preview, or the item's still when it has no demo. */
export function VisualCard({ item }: { item: IndexItem }) {
  if (item.demo)
    return (
      <div
        className={cn("min-w-0", item.wide && "md:col-span-2 xl:col-span-3")}
      >
        <DemoCard
          href={item.href}
          title={item.title}
          description={item.description}
        >
          <LibraryDemo demo={item.demo} />
        </DemoCard>
      </div>
    );
  if (!item.screenshot) return null;

  return (
    <Link href={item.href} className="group flex min-w-0 flex-col">
      <div className="border-foreground/10 group-hover:border-foreground/25 rounded-document relative aspect-[16/10] overflow-hidden border transition-colors">
        <Image
          src={item.screenshot}
          alt=""
          fill
          sizes="(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw"
          className="object-cover object-top"
        />
      </div>
      <h3 className="mt-3.5 text-[13.5px] font-medium underline-offset-4 group-hover:underline">
        {item.title}
      </h3>
      {item.description && (
        <p className="text-muted-foreground mt-1 text-[13px] leading-relaxed">
          {item.description}
        </p>
      )}
    </Link>
  );
}

/** A bordered tile for an item that has nothing to show but its text. */
export function TextCard({ item }: { item: IndexItem }) {
  return (
    <div className="border-foreground/10 hover:border-foreground/25 rounded-document relative flex min-w-0 flex-col border p-4 transition-colors">
      <h3 className="text-[13.5px] font-medium">
        <Link href={item.href} className="after:absolute after:inset-0">
          {item.title}
        </Link>
      </h3>
      {item.description && (
        <p className="text-muted-foreground mt-1 line-clamp-2 text-[13px] leading-relaxed">
          {item.description}
        </p>
      )}
      {item.command && (
        <div className="mt-auto pt-4">
          <CopyCommand
            command={item.command}
            label={item.title}
            className="relative z-10"
          />
        </div>
      )}
    </div>
  );
}
