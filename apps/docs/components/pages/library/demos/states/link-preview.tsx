"use client";

import { LinkPreview } from "@/components/assistant-ui/elements/link-preview";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

const layout = (variant: string | undefined) =>
  variant === "compact" ? "compact" : "card";

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "no-image",
    label: "No image",
    note: "The page has no preview image, so the preview shows text only.",
    Component: ({ variant }) => (
      <LinkPreview
        layout={layout(variant)}
        href="https://www.assistant-ui.com/docs/runtimes/custom/external-store"
        title="ExternalStoreRuntime"
        description="Bring your own state management for messages and threads."
        siteName="assistant-ui"
        favicon="/favicon/icon.svg"
      />
    ),
  },
  {
    key: "url-only",
    label: "URL only",
    note: "Nothing could be unfurled, so the host stands in for the title.",
    Component: ({ variant }) => (
      <LinkPreview
        layout={layout(variant)}
        href="https://docs.python.org/3/library/asyncio-task.html"
      />
    ),
  },
];
