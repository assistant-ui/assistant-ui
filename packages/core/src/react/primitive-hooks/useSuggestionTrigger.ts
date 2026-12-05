import { useCallback } from "react";
import { useAui, useAuiState } from "@assistant-ui/store";
import {
  suggestionTriggerDisabled,
  triggerSuggestion,
} from "../../store/primitive-predicates";

export type UseSuggestionTriggerOptions = {
  prompt: string;
  /** Set as `metadata.custom` on the message a send appends. */
  custom?: Record<string, unknown> | undefined;
  send?: boolean | undefined;
  clearComposer?: boolean | undefined;
};

export const useSuggestionTrigger = ({
  prompt,
  custom,
  send,
  clearComposer = true,
}: UseSuggestionTriggerOptions) => {
  const aui = useAui();
  const resolvedSend = send ?? false;
  const disabled = useAuiState((s) =>
    suggestionTriggerDisabled(s, resolvedSend),
  );

  const trigger = useCallback(() => {
    triggerSuggestion(aui, {
      prompt,
      custom,
      send: resolvedSend,
      clearComposer,
    });
  }, [aui, resolvedSend, clearComposer, prompt, custom]);

  return { trigger, disabled };
};
