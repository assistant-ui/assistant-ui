"use client";

import { useEffect, useRef, useState } from "react";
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

/** An app running on a page of its own, live and usable at full size across the row. */
function LiveFrameCard({ item, frame }: { item: IndexItem; frame: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const visible = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          visible.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    visible.observe(box);
    return () => visible.disconnect();
  }, []);

  return (
    <div className="flex min-w-0 flex-col md:col-span-2 xl:col-span-3">
      <div
        ref={boxRef}
        className="border-foreground/10 rounded-document bg-background relative h-[34rem] overflow-hidden border"
      >
        {near && (
          <iframe
            src={frame}
            title={`${item.title} demo`}
            loading="lazy"
            className="absolute inset-0 size-full border-none"
          />
        )}
      </div>
      <Link
        href={item.href}
        className="mt-3.5 self-start text-[13.5px] font-medium underline-offset-4 hover:underline"
      >
        <h3>{item.title}</h3>
      </Link>
      {item.description && (
        <p className="text-muted-foreground mt-1 text-[13px] leading-relaxed">
          {item.description}
        </p>
      )}
    </div>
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
  if (item.frame) return <LiveFrameCard item={item} frame={item.frame} />;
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
