"use client";

import { useState } from "react";
import {
  PromptLibrary,
  type SavedPrompt,
} from "@/components/assistant-ui/elements/prompt-library";

const PROMPTS: readonly SavedPrompt[] = [
  {
    id: "1",
    name: "Review this PR",
    body: "Review {branch} against the repo conventions.",
    variables: ["branch"],
  },
  {
    id: "2",
    name: "Write a changeset",
    body: "Write a patch changeset for {package} in lowercase, one line.",
    variables: ["package"],
  },
  {
    id: "3",
    name: "Explain this file",
    body: "Explain what this file does and which invariants it protects.",
    variables: [],
  },
];
export function PromptLibraryLive() {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("1");

  return (
    <PromptLibrary
      prompts={PROMPTS}
      query={query}
      selectedId={selectedId}
      onQueryChange={setQuery}
      onSelect={setSelectedId}
      onInsert={setSelectedId}
    />
  );
}
const noop = () => {};
const STATE_PROMPTS: readonly SavedPrompt[] = [
  {
    id: "1",
    name: "Review this PR",
    body: "Review {branch} against the repo conventions. Judge whether it should exist before checking correctness.",
    variables: ["branch"],
  },
  {
    id: "2",
    name: "Write a changeset",
    body: "Write a patch changeset for {package} in lowercase, one line.",
    variables: ["package"],
  },
  {
    id: "3",
    name: "Explain this file",
    body: "Explain what this file does and which invariants it protects.",
    variables: [],
  },
];
const LONG_PROMPT: SavedPrompt = {
  id: "4",
  name: "Draft a customer incident report for the enterprise support channel",
  body: "Write an incident report for {customer} covering the outage on {date}. Start with impact in one sentence, then the timeline from {start_time} to {end_time}, the root cause in plain words, and what {team} is changing so it does not happen again. Keep it under 300 words and avoid internal service names.",
  variables: ["customer", "date", "start_time", "end_time", "team"],
};
const handlers = { onQueryChange: noop, onSelect: noop, onInsert: noop };
export function PromptLibraryFiltered() {
  return (
    <PromptLibrary
      prompts={STATE_PROMPTS}
      query="write"
      selectedId="2"
      {...handlers}
    />
  );
}

export function PromptLibraryNoMatches() {
  return (
    <PromptLibrary
      prompts={STATE_PROMPTS}
      query="deploy checklist"
      selectedId="1"
      {...handlers}
    />
  );
}

export function PromptLibraryNoSelection() {
  return (
    <PromptLibrary
      prompts={STATE_PROMPTS}
      query="write"
      selectedId="1"
      {...handlers}
    />
  );
}

export function PromptLibraryLongPrompt() {
  return (
    <PromptLibrary
      prompts={[LONG_PROMPT, ...STATE_PROMPTS]}
      query=""
      selectedId="4"
      {...handlers}
    />
  );
}
