import { onDestroy } from "svelte";
import { flushTapSync } from "@assistant-ui/tap";
import {
  actionBarCopyDisabled,
  actionBarEditDisabled,
  actionBarReloadDisabled,
  createCopyFeedbackSession,
  defaultCopyToClipboard,
} from "@assistant-ui/core/store/internal";
import { getAuiContext, type ScopeTarget } from "../context";
import { useAuiState } from "../useAuiState";

const resolveTarget = (item: ScopeTarget | undefined): ScopeTarget =>
  item ?? getAuiContext();

/**
 * Builder for the edit button. Spread `props` onto a `<button>`. Begins
 * editing the scoped message; disabled while already editing. Caller handlers
 * compose the same way as `composerSend`.
 */
export const actionBarEdit = (options?: { item?: ScopeTarget | undefined }) => {
  const item = resolveTarget(options?.item);
  const { aui } = item;
  const disabled = useAuiState(actionBarEditDisabled, { item });

  return {
    props: {
      type: "button" as const,
      get disabled() {
        return disabled.current;
      },
      onclick: (event?: MouseEvent) => {
        if (event?.defaultPrevented || disabled.current) return;
        aui.composer.beginEdit();
      },
    },
  };
};

/**
 * Builder for the reload button. Spread `props` onto a `<button>`.
 * Regenerates the scoped assistant message; disabled while a run is in
 * flight, the thread is disabled, or the message is not an assistant
 * message.
 */
export const actionBarReload = (options?: {
  item?: ScopeTarget | undefined;
}) => {
  const item = resolveTarget(options?.item);
  const { aui } = item;
  const disabled = useAuiState(actionBarReloadDisabled, { item });

  return {
    props: {
      type: "button" as const,
      get disabled() {
        return disabled.current;
      },
      onclick: (event?: MouseEvent) => {
        if (event?.defaultPrevented || disabled.current) return;
        aui.message.reload();
      },
    },
  };
};

/**
 * Builder for the copy button. Spread `props` onto a `<button>`. Copies the
 * scoped message's text (or, while editing, the edit composer text) and
 * reflects the copied window through `isCopied` for `copiedDuration`
 * milliseconds. Disabled while an assistant message is still running or the
 * message has no text.
 *
 * Constructed during component initialization the builder clears its timer
 * and copied state with the component; constructed elsewhere (with `item`)
 * there is no lifecycle to bind, and late completions are contained by the
 * copied message's id guard alone.
 */
export const actionBarCopy = (options?: {
  item?: ScopeTarget | undefined;
  copiedDuration?: number | undefined;
  copyToClipboard?: ((text: string) => void | Promise<void>) | undefined;
}) => {
  const item = resolveTarget(options?.item);
  const { aui } = item;
  const copiedDuration = options?.copiedDuration;
  const copyToClipboard = options?.copyToClipboard ?? defaultCopyToClipboard;

  const disabled = useAuiState(actionBarCopyDisabled, { item });
  const isCopied = useAuiState((s) => s.message.isCopied, { item });

  const session = createCopyFeedbackSession(
    () => aui.message.getState().id,
    flushTapSync,
  );
  try {
    onDestroy(session.dispose);
  } catch {
    /* An explicit item can be used outside component initialization. */
  }

  const onclick = (event?: MouseEvent) => {
    if (event?.defaultPrevented || disabled.current) return;
    session.copy({
      message: aui.message,
      composer: aui.composer.getState(),
      copiedDuration,
      copyToClipboard,
    });
  };

  return {
    get isCopied() {
      return isCopied.current;
    },
    props: {
      type: "button" as const,
      get disabled() {
        return disabled.current;
      },
      get "data-copied"() {
        return isCopied.current ? "" : undefined;
      },
      onclick,
    },
  };
};
