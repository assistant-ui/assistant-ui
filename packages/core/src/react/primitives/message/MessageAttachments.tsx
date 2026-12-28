import { getAttachmentKeys } from "../../../utils/getAttachmentKeys";
import type { Attachment } from "../../../types/attachment";
import { type FC, type ReactNode, memo, useMemo } from "react";
import { RenderChildrenWithAccessor, useAuiState } from "@assistant-ui/store";
import { useShallowSelector } from "@assistant-ui/store/internal";
import { MessageAttachmentByIndexProvider } from "../../providers/AttachmentByIndexProvider";
import {
  AttachmentComponent,
  type AttachmentsComponentConfig,
  areAttachmentComponentsEqual,
  renderAttachment,
} from "../attachment/AttachmentComponent";

export namespace MessagePrimitiveAttachments {
  export type Props =
    | {
        /** @deprecated Use the children render function instead. */
        components: AttachmentsComponentConfig;
        children?: never;
      }
    | {
        /**
         * Render function called for each attachment. Receives the attachment,
         * which is still being prepared while the message is the composer's
         * submission.
         */
        children: (value: { attachment: Attachment }) => ReactNode;
        components?: never;
      };
}

export namespace MessagePrimitiveAttachmentByIndex {
  export type Props = {
    index: number;
    components?: AttachmentsComponentConfig;
  };
}

/**
 * Renders a single attachment at the specified index within the current message.
 */
export const MessagePrimitiveAttachmentByIndex: FC<MessagePrimitiveAttachmentByIndex.Props> =
  memo(
    ({ index, components }) => {
      return (
        <MessageAttachmentByIndexProvider index={index}>
          <AttachmentComponent components={components} />
        </MessageAttachmentByIndexProvider>
      );
    },
    (prev, next) =>
      prev.index === next.index &&
      areAttachmentComponentsEqual(prev.components, next.components),
  );

MessagePrimitiveAttachmentByIndex.displayName =
  "MessagePrimitive.AttachmentByIndex";

const MessagePrimitiveAttachmentsInner: FC<{
  children: (value: { attachment: Attachment }) => ReactNode;
}> = ({ children }) => {
  const attachmentKeys = useAuiState(
    useShallowSelector((s) => {
      if (s.message.role !== "user") return [];
      const attachments =
        s.message.submission?.attachments ?? s.message.attachments;
      return getAttachmentKeys(attachments ?? []);
    }),
  );

  return useMemo(
    () =>
      attachmentKeys.map((attachmentKey, index) => (
        <MessageAttachmentByIndexProvider key={attachmentKey} index={index}>
          <RenderChildrenWithAccessor
            getItemState={(aui) => aui.message.attachment({ index }).getState()}
          >
            {(getItem) =>
              children({
                get attachment() {
                  return getItem();
                },
              })
            }
          </RenderChildrenWithAccessor>
        </MessageAttachmentByIndexProvider>
      )),
    [attachmentKeys, children],
  );
};

export const MessagePrimitiveAttachments: FC<
  MessagePrimitiveAttachments.Props
> = ({ components, children }) => {
  if (components) {
    return (
      <MessagePrimitiveAttachmentsInner>
        {({ attachment }) => renderAttachment(components, attachment)}
      </MessagePrimitiveAttachmentsInner>
    );
  }
  return (
    <MessagePrimitiveAttachmentsInner>
      {children}
    </MessagePrimitiveAttachmentsInner>
  );
};

MessagePrimitiveAttachments.displayName = "MessagePrimitive.Attachments";
