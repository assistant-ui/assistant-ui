"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { DemoCard } from "@/components/pages/elements/demo-card";
import { LibraryDemo } from "@/components/pages/library/library-demo";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";
import type { ExamplePicture } from "@/lib/registry";
import type { Themed } from "@/registry/demos/examples/_registry";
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

/** The width the framed page lays out at before it is scaled into its card. */
const FRAME_WIDTH = 1280;

/** An app running on a page of its own, scaled down into a card. */
function LiveFrameCard({ item, frame }: { item: IndexItem; frame: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const resize = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / FRAME_WIDTH);
    });
    const visible = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          visible.disconnect();
        }
      },
      { rootMargin: "240px 0px" },
    );
    resize.observe(box);
    visible.observe(box);
    return () => {
      resize.disconnect();
      visible.disconnect();
    };
  }, []);

  return (
    <Link href={item.href} className="group flex min-w-0 flex-col">
      <div
        ref={boxRef}
        className="border-foreground/10 group-hover:border-foreground/25 rounded-document bg-background relative aspect-[16/10] overflow-hidden border transition-colors"
      >
        {near && scale > 0 && (
          <iframe
            src={frame}
            title={`${item.title} preview`}
            tabIndex={-1}
            aria-hidden
            loading="lazy"
            className="pointer-events-none absolute start-0 top-0 origin-top-left border-none"
            style={{
              width: FRAME_WIDTH,
              height: FRAME_WIDTH / 1.6,
              transform: `scale(${scale})`,
            }}
          />
        )}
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
  if (!item.picture) return null;

  return <PictureCard item={item} picture={item.picture} />;
}

const CARD_SIZES = "(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw";

/** A still in each theme; a recording plays over it while the card is hovered or focused. */
function PictureCard({
  item,
  picture,
}: {
  item: IndexItem;
  picture: ExamplePicture;
}) {
  const [playing, setPlaying] = useState(false);
  const recording = picture.recording;
  const play = recording ? () => setPlaying(true) : undefined;
  const stop = recording ? () => setPlaying(false) : undefined;

  return (
    <Link
      href={item.href}
      onPointerEnter={play}
      onPointerLeave={stop}
      onFocus={play}
      onBlur={stop}
      className="group flex min-w-0 flex-col"
    >
      <div className="border-foreground/10 group-hover:border-foreground/25 rounded-document relative aspect-[16/10] overflow-hidden border transition-colors">
        <Image
          src={picture.still.light}
          alt=""
          fill
          sizes={CARD_SIZES}
          className="object-cover object-top dark:hidden"
        />
        <Image
          src={picture.still.dark}
          alt=""
          fill
          sizes={CARD_SIZES}
          className="hidden object-cover object-top dark:block"
        />
        {recording && playing && <RecordingLoop src={recording.preview} />}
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

/** The card's recording in the current theme, looping while it is mounted. */
function RecordingLoop({ src }: { src: Themed }) {
  const mode = useTheme().resolvedTheme === "dark" ? "dark" : "light";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    return null;

  return (
    <video
      key={mode}
      src={src[mode]}
      autoPlay
      muted
      loop
      playsInline
      aria-hidden
      tabIndex={-1}
      className="absolute inset-0 size-full object-cover object-top"
    />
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
