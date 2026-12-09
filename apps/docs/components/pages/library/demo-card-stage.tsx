"use client";

import type { ReactNode } from "react";
import { LibraryDemo } from "@/components/pages/library/library-demo";

/** A Library card's size at a 1280px window, the box its demo plays in on a section page. */
const DEMO_CARD = { width: 400, height: 300 };

/** How many grid columns a Library card spans. */
export type CardSpan = 1 | 2 | 3;

/** Each card's size at a 1280px window, by the columns it spans. */
export const DEMO_CARDS: Record<CardSpan, { width: number; height: number }> = {
  1: DEMO_CARD,
  2: { width: 824, height: DEMO_CARD.height },
  3: { width: 1248, height: 420 },
};

/** The stage a Library card plays its demo on. */
export function DemoCardStage({
  demo,
  children,
}: {
  demo: string;
  /** What plays in place of the demo, such as one of its states. */
  children?: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 w-full items-center justify-center">
      {children ?? <LibraryDemo demo={demo} />}
    </div>
  );
}
