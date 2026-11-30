"use client";

import { useAui } from "@assistant-ui/react";
import { useEffect, useState } from "react";
import { ImageGallery } from "@/components/assistant-ui/elements/image-gallery";
import { mono } from "@/components/assistant-ui/elements/surfaces";
import { savedPictures, type SavedPicture } from "../../lib/saved-chats";
import { cn } from "@/lib/utils";
import { showChat } from "./overlays";
import { primaryButton } from "./ui";

/** Every picture made in this browser's chats, newest first. */
export function ImagesPage() {
  const aui = useAui();
  const [pictures, setPictures] = useState<readonly SavedPicture[] | null>(
    null,
  );

  useEffect(() => {
    let current = true;
    savedPictures().then(
      (found) => {
        if (current) setPictures(found);
      },
      () => {
        if (current) setPictures([]);
      },
    );
    return () => {
      current = false;
    };
  }, []);

  if (pictures === null) return null;
  if (pictures.length === 0)
    return (
      <div className="flex flex-col items-start gap-3 px-1 py-6">
        <p className="text-muted-foreground text-[13.5px]">
          No pictures yet. Describe one in a new chat and it shows up here.
        </p>
        <button
          type="button"
          className={primaryButton}
          onClick={() => {
            aui.threads().switchToNewThread();
            showChat();
          }}
        >
          Make a picture
        </button>
      </div>
    );

  return (
    <section className="flex flex-col gap-2" aria-label="Your images">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <span className={cn(mono, "text-muted-foreground")}>your images</span>
        <span className={cn(mono, "text-muted-foreground tabular-nums")}>
          {pictures.length}
        </span>
      </div>
      <ImageGallery
        className="max-w-none"
        images={pictures.map((picture, index) => ({
          id: picture.id,
          src: picture.src,
          alt: `Picture ${index + 1} of ${pictures.length}`,
        }))}
        maxVisible={pictures.length}
      />
    </section>
  );
}
