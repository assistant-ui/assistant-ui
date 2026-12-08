"use client";

import {
  EmptyState,
  EmptyStateComposer,
  EmptyStateGreeting,
  EmptyStateSuggestion,
  EmptyStateSuggestions,
} from "@/components/assistant-ui/elements/empty-state";

const SUGGESTIONS = [
  "Explain this repo",
  "Find a bug",
  "Write a migration",
] as const;
export function EmptyStateLive() {
  return (
    <EmptyState>
      <EmptyStateGreeting>What are we building?</EmptyStateGreeting>
      <EmptyStateSuggestions>
        {SUGGESTIONS.map((suggestion, i) => (
          <EmptyStateSuggestion key={suggestion} index={i}>
            {suggestion}
          </EmptyStateSuggestion>
        ))}
      </EmptyStateSuggestions>
      <EmptyStateComposer placeholder="Ask anything" onSend={() => undefined} />
    </EmptyState>
  );
}
const noop = () => {};
export function EmptyStateNoSuggestions() {
  return (
    <EmptyState>
      <EmptyStateGreeting>What are we building?</EmptyStateGreeting>
      <EmptyStateComposer placeholder="Ask anything" onSend={noop} />
    </EmptyState>
  );
}

export function EmptyStateDisabled() {
  return (
    <EmptyState>
      <EmptyStateGreeting>What are we building?</EmptyStateGreeting>
      <EmptyStateSuggestions>
        {["Explain this repo", "Find a bug", "Write a migration"].map(
          (suggestion, i) => (
            <EmptyStateSuggestion key={suggestion} index={i} disabled>
              {suggestion}
            </EmptyStateSuggestion>
          ),
        )}
      </EmptyStateSuggestions>
      <EmptyStateComposer placeholder="Ask anything" />
    </EmptyState>
  );
}

export function EmptyStateManyPrompts() {
  return (
    <EmptyState>
      <EmptyStateGreeting>
        Good morning, Harry. Where do we start?
      </EmptyStateGreeting>
      <EmptyStateSuggestions>
        {[
          "Explain this repo",
          "Find why the converter drops empty parts",
          "Write a migration for 0.14",
          "Summarize yesterday's PRs",
          "Add a regression test",
          "Review my open diff",
        ].map((suggestion, i) => (
          <EmptyStateSuggestion key={suggestion} index={i}>
            {suggestion}
          </EmptyStateSuggestion>
        ))}
      </EmptyStateSuggestions>
      <EmptyStateComposer placeholder="Ask anything" onSend={noop} />
    </EmptyState>
  );
}
