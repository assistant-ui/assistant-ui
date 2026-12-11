"use client";

import Image from "next/image";
import { useState } from "react";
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

  if (started)
    return (
      <iframe
        ref={focusFrame}
        src={src}
        title={title}
        {...(allow ? { allow } : {})}
        className="h-full w-full border-none"
      />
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
