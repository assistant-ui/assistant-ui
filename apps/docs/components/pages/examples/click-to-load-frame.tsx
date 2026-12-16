"use client";

import { Maximize2Icon, Minimize2Icon } from "lucide-react";
import Image from "@farm.js/core/image";
import { useState } from "react";
import { useFullscreenOverlay } from "@/components/pages/home/demo/fullscreen";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const focusFrame = (frame: HTMLIFrameElement | null) => frame?.focus();

/**
 * A still of a hosted app that becomes the live app in a frame on click, so
 * the page loads nothing from it for a visitor who never starts it. The frame
 * takes no theme parameter, so a theme switch does not reload it.
 */
export function ClickToLoadFrame({
  src,
  title,
  image,
  imageDark,
  allow,
}: {
  src: string;
  title: string;
  image: string;
  imageDark?: string;
  allow?: string;
}) {
  const [started, setStarted] = useState(false);
  const { expanded, toggle, overlayRef } = useFullscreenOverlay();

  // Full screen restyles this element in place: moving the iframe in the DOM
  // would reload the app and drop the visitor's chat.
  if (started)
    return (
      <div
        ref={overlayRef}
        tabIndex={-1}
        {...(expanded
          ? {
              role: "dialog",
              "aria-modal": true,
              "aria-label": `${title}, full screen`,
            }
          : {})}
        className={cn(
          "flex h-full w-full flex-col outline-none",
          expanded && "bg-background fixed inset-0 z-50",
        )}
      >
        <div className="border-foreground/10 text-muted-foreground flex h-9 shrink-0 items-center justify-between border-b ps-3 pe-1 text-xs">
          <span>{title}</span>
          <button
            type="button"
            onClick={toggle}
            aria-label={expanded ? "Exit full screen" : "Full screen"}
            className="hover:text-foreground rounded-control grid size-7 place-items-center transition-colors"
          >
            {expanded ? (
              <Minimize2Icon className="size-3.5" />
            ) : (
              <Maximize2Icon className="size-3.5" />
            )}
          </button>
        </div>
        <iframe
          ref={focusFrame}
          src={src}
          title={title}
          {...(allow ? { allow } : {})}
          className="min-h-0 w-full flex-1 border-none"
        />
      </div>
    );

  return (
    <div data-not-started="" className="relative h-full w-full">
      <Image
        src={image}
        alt={`${title}, before it starts`}
        fill
        sizes="(min-width: 1280px) 1200px, 100vw"
        className={cn(
          "object-cover object-top-left",
          imageDark && "dark:hidden",
        )}
      />
      {imageDark && (
        <Image
          src={imageDark}
          alt={`${title}, before it starts`}
          fill
          sizes="(min-width: 1280px) 1200px, 100vw"
          className="hidden object-cover object-top-left dark:block"
        />
      )}
      <div className="bg-background/30 absolute inset-0 grid place-items-center">
        <Button onClick={() => setStarted(true)}>Start the live app</Button>
      </div>
    </div>
  );
}
