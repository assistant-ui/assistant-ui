import type { ComponentType, FC } from "react";
import { useAuiState } from "@assistant-ui/store";
import type { Attachment } from "../../../types/attachment";

export type AttachmentsComponentConfig = {
  Image?: ComponentType | undefined;
  Document?: ComponentType | undefined;
  File?: ComponentType | undefined;
  Attachment?: ComponentType | undefined;
};

const getComponent = (
  components: AttachmentsComponentConfig | undefined,
  attachment: Attachment,
) => {
  const type = attachment.type;
  switch (type) {
    case "image":
      return components?.Image ?? components?.Attachment;
    case "document":
      return components?.Document ?? components?.Attachment;
    case "file":
      return components?.File ?? components?.Attachment;
    default:
      return components?.Attachment;
  }
};

export const renderAttachment = (
  components: AttachmentsComponentConfig | undefined,
  attachment: Attachment,
) => {
  const Component = getComponent(components, attachment);
  if (!Component) return null;
  return <Component />;
};

export const AttachmentComponent: FC<{
  components: AttachmentsComponentConfig | undefined;
}> = ({ components }) => {
  const attachment = useAuiState((s) => s.attachment);
  if (!attachment) return null;
  return renderAttachment(components, attachment);
};

export const areAttachmentComponentsEqual = (
  prev: AttachmentsComponentConfig | undefined,
  next: AttachmentsComponentConfig | undefined,
) =>
  prev?.Image === next?.Image &&
  prev?.Document === next?.Document &&
  prev?.File === next?.File &&
  prev?.Attachment === next?.Attachment;
