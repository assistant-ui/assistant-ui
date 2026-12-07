import type { FC, PropsWithChildren } from "react";
import {
  useAui,
  AuiConfig,
  AuiProvider,
  Derived,
  type AssistantClient,
} from "@assistant-ui/store";
import type { AttachmentMethods } from "../../store/scopes/attachment";
import type { MessageState } from "../../store/scopes/message";
import { useLastValidCache } from "./useLastValidCache";

const countMessageAttachments = (aui: AssistantClient) => {
  const state = aui.message.getState() as MessageState;
  return (state.submission?.attachments ?? state.attachments)?.length ?? 0;
};

const countComposerAttachments = (aui: AssistantClient) =>
  aui.composer.getState().attachments?.length ?? 0;

/**
 * Scopes the subtree to the attachment at `index` of the current message.
 *
 * Removing an attachment shrinks the array while the removed row's scope is
 * still mounted for one more notification, so it briefly resolves past the end.
 * The cache serves the last valid attachment across that window; if the index
 * is still out of bounds on the next microtask, the cache is dropped and
 * reported, and the next resolution throws.
 */
export const MessageAttachmentByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();
  const isValid = (client: AssistantClient) =>
    index < countMessageAttachments(client);

  const cache = useLastValidCache<AttachmentMethods>(aui, {
    name: "MessageAttachmentByIndexProvider",
    key: index,
    isValid,
  });

  const config = AuiConfig({
    attachment: Derived({
      source: "message",
      query: { type: "index", index },
      get: (aui) =>
        cache.resolve(isValid(aui), () => aui.message.attachment({ index })),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};

/**
 * Scopes the subtree to the pending attachment at `index` of the composer.
 * Same shrink window as `MessageAttachmentByIndexProvider` above.
 */
export const ComposerAttachmentByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();
  const isValid = (client: AssistantClient) =>
    index < countComposerAttachments(client);

  const cache = useLastValidCache<AttachmentMethods>(aui, {
    name: "ComposerAttachmentByIndexProvider",
    key: index,
    isValid,
  });

  const config = AuiConfig({
    attachment: Derived({
      source: "composer",
      query: { type: "index", index },
      get: (aui) =>
        cache.resolve(isValid(aui), () => aui.composer.attachment({ index })),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
