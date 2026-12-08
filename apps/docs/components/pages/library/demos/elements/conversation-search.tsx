"use client";

import { useState } from "react";
import {
  ConversationSearch,
  type SearchHit,
} from "@/components/assistant-ui/elements/conversation-search";

const HITS: readonly SearchHit[] = [
  {
    id: "1",
    before: "The composer reads the ",
    match: "draft",
    after: " from a per-thread slot.",
    position: 12,
  },
  {
    id: "2",
    before: "Clearing the ",
    match: "draft",
    after: " on switch fixes it at the source.",
    position: 46,
  },
  {
    id: "3",
    before: "Add a regression test for ",
    match: "draft",
    after: " restore.",
    position: 78,
  },
];
export function ConversationSearchLive() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [query, setQuery] = useState("draft");

  return (
    <ConversationSearch
      query={query}
      hits={query === "" ? [] : HITS}
      activeIndex={activeIndex}
      onQueryChange={setQuery}
      onStep={(delta) =>
        setActiveIndex(
          (current) => (current + delta + HITS.length) % HITS.length,
        )
      }
    />
  );
}
const noop = () => {};
export function ConversationSearchEmpty() {
  return (
    <ConversationSearch
      query=""
      hits={[]}
      activeIndex={0}
      onQueryChange={noop}
      onStep={noop}
    />
  );
}

export function ConversationSearchNoMatches() {
  return (
    <ConversationSearch
      query="checkpoint"
      hits={[]}
      activeIndex={0}
      onQueryChange={noop}
      onStep={noop}
    />
  );
}

export function ConversationSearchLastMatch() {
  return (
    <ConversationSearch
      query="draft"
      hits={HITS}
      activeIndex={2}
      onQueryChange={noop}
      onStep={noop}
    />
  );
}

export function ConversationSearchNoStepper() {
  return (
    <ConversationSearch
      query="draft"
      hits={HITS}
      activeIndex={0}
      onQueryChange={noop}
    />
  );
}

export function ConversationSearchManyHits() {
  const hits: SearchHit[] = Array.from({ length: 14 }, (_, i) => ({
    id: String(i + 1),
    before:
      i === 4
        ? "When the remote thread list hydrates after a reload, the composer briefly points at the old slot, so the "
        : "The ",
    match: "thread id",
    after:
      i === 4
        ? " it uses to read the draft is stale for one render and the previous text is copied forward."
        : " changes.",
    position: 4 + i * 7,
  }));
  return (
    <ConversationSearch
      query="thread id"
      hits={hits}
      activeIndex={4}
      onQueryChange={noop}
      onStep={noop}
    />
  );
}
