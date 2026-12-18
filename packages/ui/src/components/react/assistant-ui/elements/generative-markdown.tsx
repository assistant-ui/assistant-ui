"use client";

import { createContext, useContext, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

export type GenerativeMarkdownProps = {
  value?: string | undefined;
  children?: ReactNode;
  /**
   * The `imageOrigins` list the renderer was given. With a list, an image from
   * an origin outside it shows its alt text, like the built-in `Image`.
   */
  $imageOrigins?: readonly string[] | undefined;
};

const ImageOriginsContext = createContext<readonly string[] | undefined>(
  undefined,
);

const originOf = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
};

const isAllowedImage = (
  src: string | undefined,
  origins: readonly string[] | undefined,
) => {
  if (origins === undefined) return true;
  if (src === undefined || !/^https?:\/\//i.test(src)) return false;
  const origin = originOf(src);
  return (
    origin !== undefined && origins.some((entry) => originOf(entry) === origin)
  );
};

const components: Components = {
  img: function Image({ node: _node, src, alt, ...props }) {
    const origins = useContext(ImageOriginsContext);
    const url = typeof src === "string" ? src : undefined;
    if (!isAllowedImage(url, origins)) return alt;
    return (
      // A picture wrapper marks a deliberate native img for the Next.js lint, because
      // next/image needs per-host config for runtime URLs and only exists in Next.js.
      <picture className="contents">
        <img
          src={url}
          alt={alt ?? ""}
          referrerPolicy="no-referrer"
          {...props}
        />
      </picture>
    );
  },
};

export function GenerativeMarkdown({
  value,
  children,
  $imageOrigins,
}: GenerativeMarkdownProps) {
  return (
    <div data-aui="markdown">
      <ImageOriginsContext.Provider value={$imageOrigins}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {value ?? ""}
        </ReactMarkdown>
      </ImageOriginsContext.Provider>
      {children}
    </div>
  );
}
