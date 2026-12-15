"use client";

import { Suspense } from "react";
import { lazyComponent } from "@/lib/lazy-component";
import type { ShikiHighlighterProps } from "react-shiki";

// react-shiki puts `className` on a wrapper div; the plain code keeps that
// wrapper so a caller's code-sheet styles apply while Shiki loads, or if it
// fails to.
function PlainCode({ className, children }: ShikiHighlighterProps) {
  const code = (
    <pre>
      <code>{children}</code>
    </pre>
  );
  return className ? <div className={className}>{code}</div> : code;
}

const ShikiHighlighter = lazyComponent(
  () => import("react-shiki").then((mod) => mod.default),
  PlainCode,
);

export function DeferredHighlight(props: ShikiHighlighterProps) {
  return (
    <Suspense fallback={<PlainCode {...props} />}>
      <ShikiHighlighter engine="javascript" {...props} />
    </Suspense>
  );
}
