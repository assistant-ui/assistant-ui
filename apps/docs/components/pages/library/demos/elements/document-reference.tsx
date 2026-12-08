"use client";

import { useState } from "react";
import {
  DocumentReference,
  type DocumentAnchor,
} from "@/components/assistant-ui/elements/document-reference";

const ANCHORS: readonly DocumentAnchor[] = [
  {
    page: 4,
    quote:
      "The composer owns its draft; parent state that mirrored it is no longer read.",
  },
  {
    page: 9,
    quote:
      "Each thread keeps its own slot, cleared on switch rather than reused.",
  },
];

export function DocumentReferenceLive() {
  const [activePage, setActivePage] = useState(4);

  return (
    <DocumentReference
      title="migration-0.14.pdf"
      pages={14}
      anchors={ANCHORS}
      activePage={activePage}
      onJump={setActivePage}
    />
  );
}

const noop = () => {};

export function DocumentReferenceOnePassage() {
  return (
    <DocumentReference
      title="security-review-2026-q3.pdf"
      pages={22}
      anchors={[
        {
          page: 17,
          quote:
            "Session tokens are rotated every 24 hours and revoked on password change.",
        },
      ]}
      activePage={17}
      onJump={noop}
    />
  );
}

export function DocumentReferenceReadOnly() {
  return (
    <DocumentReference
      title="migration-0.14.pdf"
      pages={14}
      anchors={ANCHORS}
      activePage={4}
    />
  );
}

export function DocumentReferenceSamePage() {
  return (
    <DocumentReference
      title="migration-0.14.pdf"
      pages={14}
      anchors={[
        ANCHORS[0]!,
        {
          page: 4,
          quote:
            "Remove onChange handlers that wrote the draft back into parent state.",
        },
        ANCHORS[1]!,
      ]}
      activePage={4}
      onJump={noop}
    />
  );
}

export function DocumentReferenceLongQuote() {
  return (
    <DocumentReference
      title="assistant-ui-runtime-architecture-and-migration-guide-v0.14-final-reviewed.pdf"
      pages={148}
      anchors={[
        {
          page: 112,
          quote:
            "When a thread is switched, the runtime detaches the previous composer, writes its pending draft to the per-thread slot, and only then mounts the next composer, so a draft is never visible in the wrong thread even for a single frame. Adapters that persist drafts remotely should debounce writes and treat the local slot as authoritative until the server acknowledges.",
        },
      ]}
      activePage={112}
      onJump={noop}
    />
  );
}
