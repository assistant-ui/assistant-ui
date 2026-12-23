import { getAttachmentKeys } from "../../../utils/getAttachmentKeys";
import type { Attachment } from "../../../types/attachment";
import { type FC, type ReactNode, memo, useMemo } from "react";
import { RenderChildrenWithAccessor, useAuiState } from "@assistant-ui/store";
import { useShallowSelector } from "@assistant-ui/store/internal";
import { ComposerAttachmentByIndexProvider } from "../../providers/AttachmentByIndexProvider";
import {
  AttachmentComponent,
  type AttachmentsComponentConfig,
  areAttachmentComponentsEqual,
  renderAttachment,
} from "../attachment/AttachmentComponent";

export namespace ComposerPrimitiveAttachments {
  export type Props =
    | {
        /** @deprecated Use the children render function instead. */
        components: AttachmentsComponentConfig;
        children?: never;
      }
    | {
        /** Render function called for each attachment. Receives the attachment. */
        children: (value: { attachment: Attachment }) => ReactNode;
        components?: never;
      };
}

export namespace ComposerPrimitiveAttachmentByIndex {
  export type Props = {
    index: number;
    components?: AttachmentsComponentConfig;
  };
}

/**
 * Renders a single attachment at the specified index within the composer.
 */
export const ComposerPrimitiveAttachmentByIndex: FC<ComposerPrimitiveAttachmentByIndex.Props> =
  memo(
    ({ index, components }) => {
      return (
        <ComposerAttachmentByIndexProvider index={index}>
          <AttachmentComponent components={components} />
        </ComposerAttachmentByIndexProvider>
      );
    },
    (prev, next) =>
      prev.index === next.index &&
      areAttachmentComponentsEqual(prev.components, next.components),
  );

ComposerPrimitiveAttachmentByIndex.displayName =
  "ComposerPrimitive.AttachmentByIndex";

const ComposerPrimitiveAttachmentsInner: FC<{
  children: (value: { attachment: Attachment }) => ReactNode;
}> = ({ children }) => {
  const attachmentKeys = useAuiState(
    useShallowSelector((s) => getAttachmentKeys(s.composer.attachments)),
  );

  return useMemo(
    () =>
      attachmentKeys.map((attachmentKey, index) => (
        <ComposerAttachmentByIndexProvider key={attachmentKey} index={index}>
          <RenderChildrenWithAccessor
            getItemState={(aui) =>
              aui.composer.attachment({ index }).getState()
            }
          >
            {(getItem) =>
              children({
                get attachment() {
                  return getItem();
                },
              })
            }
          </RenderChildrenWithAccessor>
        </ComposerAttachmentByIndexProvider>
      )),
    [attachmentKeys, children],
  );
};

export const ComposerPrimitiveAttachments: FC<
  ComposerPrimitiveAttachments.Props
> = ({ components, children }) => {
  if (components) {
    return (
      <ComposerPrimitiveAttachmentsInner>
        {({ attachment }) => renderAttachment(components, attachment)}
      </ComposerPrimitiveAttachmentsInner>
    );
  }
  return (
    <ComposerPrimitiveAttachmentsInner>
      {children}
    </ComposerPrimitiveAttachmentsInner>
  );
};

ComposerPrimitiveAttachments.displayName = "ComposerPrimitive.Attachments";
