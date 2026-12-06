import {
  type FC,
  type PropsWithChildren,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  useAui,
  AuiConfig,
  AuiProvider,
  Derived,
  type AssistantClient,
} from "@assistant-ui/store";
import {
  createLastValidCache,
  createStaleReporter,
} from "@assistant-ui/store/client";
import type { AttachmentMethods } from "../../store/scopes/attachment";
import type { MessageState } from "../../store/scopes/message";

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
 * `createLastValidCache` serves the last valid attachment across that window;
 * if the index is still out of bounds once the render flush settles, the cache
 * is dropped and reported, and the next resolution throws.
 */
export const MessageAttachmentByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();

  const auiRef = useRef(aui);
  auiRef.current = aui;
  const indexRef = useRef(index);
  indexRef.current = index;
  const disposedRef = useRef(false);
  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
    };
  }, []);

  const cache = useMemo(
    () =>
      createLastValidCache<AttachmentMethods>(
        createStaleReporter({
          name: "MessageAttachmentByIndexProvider",
          index,
          isCurrent: () => !disposedRef.current && indexRef.current === index,
          isValid: () => index < countMessageAttachments(auiRef.current),
        }),
        queueMicrotask,
      ),
    [index],
  );

  const config = AuiConfig({
    attachment: Derived({
      source: "message",
      query: { type: "index", index },
      get: (aui) =>
        cache.resolve(index < countMessageAttachments(aui), () =>
          aui.message.attachment({ index }),
        ),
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
 * Same shrink window as the message variant above.
 */
export const ComposerAttachmentByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();

  const auiRef = useRef(aui);
  auiRef.current = aui;
  const indexRef = useRef(index);
  indexRef.current = index;
  const disposedRef = useRef(false);
  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
    };
  }, []);

  const cache = useMemo(
    () =>
      createLastValidCache<AttachmentMethods>(
        createStaleReporter({
          name: "ComposerAttachmentByIndexProvider",
          index,
          isCurrent: () => !disposedRef.current && indexRef.current === index,
          isValid: () => index < countComposerAttachments(auiRef.current),
        }),
        queueMicrotask,
      ),
    [index],
  );

  const config = AuiConfig({
    attachment: Derived({
      source: "composer",
      query: { type: "index", index },
      get: (aui) =>
        cache.resolve(index < countComposerAttachments(aui), () =>
          aui.composer.attachment({ index }),
        ),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
