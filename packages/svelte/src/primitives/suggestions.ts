import { flushTapSync } from "@assistant-ui/tap";
import {
  suggestionTriggerDisabled,
  triggerSuggestion,
} from "@assistant-ui/core/store/internal";
import { getAuiContext } from "../context";
import { useAuiState } from "../useAuiState";

/**
 * Builder for a suggestion button. Spread `props` onto a `<button>`. Iterate
 * `s.suggestions.suggestions` and address the suggestion by `index`. With
 * `send`, the prompt is appended as a message (queued sends never clear a
 * draft the user is still composing); without it, the prompt replaces the
 * composer text, or is appended to it when `clearComposer` is false. Caller
 * handlers compose the same way as `composerSend`. Call during component
 * initialization. `index` is captured at construction, so iterate with an
 * unkeyed `{#each}` the way `threadMessages` documents.
 */
export const suggestionTrigger = (options: {
  index: number;
  send?: boolean | undefined;
  clearComposer?: boolean | undefined;
}) => {
  const { index, send = false, clearComposer = true } = options;
  const { aui } = getAuiContext();
  const disabled = useAuiState((s) => suggestionTriggerDisabled(s, send));

  return {
    props: {
      type: "button" as const,
      get disabled() {
        return disabled.current;
      },
      onclick: (event?: MouseEvent) => {
        if (event?.defaultPrevented || disabled.current) return;
        const suggestion = aui.suggestions.getState().suggestions[index];
        if (suggestion === undefined) return;
        const { prompt, custom } = suggestion;
        flushTapSync(() => {
          triggerSuggestion(aui, { prompt, custom, send, clearComposer });
        });
      },
    },
  };
};
