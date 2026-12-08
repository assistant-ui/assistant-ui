"use client";

import {
  WebSearch,
  type WebSearchResult,
} from "@/components/assistant-ui/elements/web-search";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const QUERY = "assistant-ui draft persistence";

const RESULTS: readonly WebSearchResult[] = [
  {
    title: "Persisting composer state across threads",
    domain: "assistant-ui.com",
  },
  {
    title: "Draft autosave patterns in chat UIs",
    domain: "patterns.dev",
  },
  {
    title: "useSyncExternalStore and derived state",
    domain: "react.dev",
  },
];

const PHASES = [1800, 500, 500, 500, 3000] as const;

export function WebSearchLive() {
  const { phase } = useStoryPhases(PHASES);
  const visibleResults = Math.min(phase, RESULTS.length);
  const searching = phase < RESULTS.length + 1;

  return (
    <div className="w-full max-w-sm px-2.5">
      <WebSearch
        query={QUERY}
        results={RESULTS}
        visibleResults={visibleResults}
        searching={searching}
        cycle={0}
      />
    </div>
  );
}

export function WebSearchSearching() {
  return (
    <WebSearch
      query={QUERY}
      results={RESULTS}
      visibleResults={0}
      searching
      cycle={0}
    />
  );
}

export function WebSearchPartial() {
  return (
    <WebSearch
      query={QUERY}
      results={RESULTS}
      visibleResults={2}
      searching
      cycle={0}
    />
  );
}

export function WebSearchDone() {
  return (
    <WebSearch
      query={QUERY}
      results={RESULTS}
      visibleResults={RESULTS.length}
      searching={false}
      cycle={0}
    />
  );
}

export function WebSearchNoResults() {
  return (
    <WebSearch
      query="assistant-ui draft persistence on a fax machine"
      results={[]}
      visibleResults={0}
      searching={false}
      cycle={0}
    />
  );
}

export function WebSearchLongTitles() {
  return (
    <WebSearch
      query="how to keep a composer draft when a remote thread reloads in assistant-ui"
      results={[
        {
          title:
            "Persisting composer drafts across reloads with a remote thread list adapter",
          domain: "assistant-ui.com",
        },
        {
          title:
            "Autosave, restore, and conflict handling for unsent messages in chat interfaces",
          domain: "smashingmagazine.com",
        },
        {
          title:
            "Synchronizing external stores with React using useSyncExternalStore",
          domain: "react.dev",
        },
      ]}
      visibleResults={3}
      searching={false}
      cycle={0}
    />
  );
}
