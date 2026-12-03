"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/** Each block by its key under /view, loaded on its own as the demos are. */
export const BLOCK_DEMOS: Record<string, ComponentType> = {
  "blocks/file-job": dynamic(() =>
    import("./file-job").then((m) => m.FileJobBlock),
  ),
  "blocks/terminal-run": dynamic(() =>
    import("./terminal-run").then((m) => m.TerminalRunBlock),
  ),
};
