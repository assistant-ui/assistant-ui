"use client";

import { ImageIcon, PlusIcon } from "lucide-react";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  field,
  inkButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";
import {
  createButton,
  PageHeader,
  PageSearch,
} from "@/registry/blocks/full-chat/components/chat/page-header";
import { ImageViewer } from "./image-viewer";
import { MakePictureDialog } from "./make-picture";

export interface ChatImage {
  id: string;
  src: string;
  alt: string;
  prompt?: string | undefined;
  /** An ISO date string or epoch milliseconds. */
  createdAt: string | number;
  chatId?: string | undefined;
  chatTitle?: string | undefined;
}

export interface ImagesPageProps {
  images: readonly ChatImage[];
  onOpenChat?: ((chatId: string) => void) | undefined;
  /** Makes a picture from a prompt; when set, the page shows New picture, which opens a prompt field and kinds of picture. */
  onMake?: ((prompt: string) => void) | undefined;
}

const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (time: number) => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

const groupLabel = (time: number, now: number) => {
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  const date = new Date(time);
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  if (days < 30)
    return date.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      ...(sameYear ? {} : { year: "numeric" }),
    });
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
};

const subscribe = () => () => {};

const emptyAction = cn(
  inkButton,
  "flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium [&_svg]:size-3.5",
);

export function ImagesPage({ images, onOpenChat, onMake }: ImagesPageProps) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const thumbnails = useRef(new Map<string, HTMLButtonElement>());
  const [making, setMaking] = useState(false);
  const makeOpener = useRef<HTMLElement | null>(null);
  const openMake = (opener: HTMLElement) => {
    makeOpener.current = opener;
    setMaking(true);
  };

  const sorted = useMemo(
    () =>
      images
        .map((image) => ({ image, time: new Date(image.createdAt).getTime() }))
        .sort((a, b) => b.time - a.time),
    [images],
  );

  const needle = query.trim().toLowerCase();
  const shown = needle
    ? sorted.filter(({ image }) =>
        [image.prompt, image.chatTitle, image.alt].some((text) =>
          text?.toLowerCase().includes(needle),
        ),
      )
    : sorted;

  const groups: { label: string; items: typeof shown }[] = [];
  if (hydrated) {
    const now = Date.now();
    for (const item of shown) {
      const label = groupLabel(item.time, now);
      const last = groups.at(-1);
      if (last?.label === label) last.items.push(item);
      else groups.push({ label, items: [item] });
    }
  }

  const viewing = shown.map(({ image }) => image);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Images"
        description="Every picture made or shared in your chats."
      >
        <PageSearch
          value={query}
          onValueChange={setQuery}
          placeholder="Search images"
          aria-label="Search images by prompt or chat"
        />
        {onMake && (
          <button
            type="button"
            className={createButton}
            onClick={(event) => openMake(event.currentTarget)}
          >
            <PlusIcon aria-hidden />
            New picture
          </button>
        )}
      </PageHeader>

      {images.length === 0 ? (
        <div className="flex flex-col items-center gap-4 px-4 py-16 text-center">
          <span
            className={cn(
              field,
              "text-muted-foreground flex size-10 items-center justify-center rounded-full",
            )}
          >
            <ImageIcon aria-hidden className="size-4" />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="text-[13.5px] font-medium tracking-normal">
              No images yet
            </h2>
            <p className="text-muted-foreground max-w-xs text-[13px]">
              {onMake
                ? "Make one from a description, or share one in a chat."
                : "Pictures you make or share in a chat show up here."}
            </p>
          </div>
          {onMake && (
            <button
              type="button"
              className={emptyAction}
              onClick={(event) => openMake(event.currentTarget)}
            >
              <PlusIcon aria-hidden />
              Make a picture
            </button>
          )}
        </div>
      ) : (
        <span className={cn(mono, "text-muted-foreground -mt-2 tabular-nums")}>
          {needle
            ? `${shown.length} of ${images.length}`
            : `${images.length} ${images.length === 1 ? "image" : "images"}`}
        </span>
      )}

      {hydrated && images.length > 0 && shown.length === 0 ? (
        <p className="text-muted-foreground text-[13px]">
          No images match “{query.trim()}”.
        </p>
      ) : null}

      {groups.map((group) => (
        <section
          key={group.label}
          aria-label={group.label}
          className="flex flex-col gap-2.5"
        >
          <h2
            className={cn(
              mono,
              "text-muted-foreground font-normal tracking-tight",
            )}
          >
            {group.label}
          </h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {group.items.map(({ image }) => (
              <li key={image.id}>
                <button
                  ref={(node) => {
                    if (node) thumbnails.current.set(image.id, node);
                    else thumbnails.current.delete(image.id);
                  }}
                  type="button"
                  aria-label={`Open image: ${image.prompt ?? image.alt}`}
                  onClick={() => setOpenId(image.id)}
                  className={cn(
                    field,
                    "focus-visible:ring-foreground/30 relative block aspect-square w-full overflow-hidden rounded-xl transition-[transform,background-color] duration-150 outline-none hover:scale-[1.01] focus-visible:ring-1 active:scale-[0.98] motion-reduce:transition-none",
                  )}
                >
                  <picture className="contents">
                    <img
                      src={image.src}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="size-full object-cover"
                    />
                  </picture>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <ImageViewer
        images={viewing}
        openId={openId}
        onOpenIdChange={setOpenId}
        returnFocus={(id) => thumbnails.current.get(id) ?? null}
        {...(onOpenChat ? { onOpenChat } : {})}
      />

      {onMake && (
        <MakePictureDialog
          open={making}
          onOpenChange={setMaking}
          onMake={onMake}
          returnFocus={() =>
            makeOpener.current?.isConnected ? makeOpener.current : null
          }
        />
      )}
    </div>
  );
}
