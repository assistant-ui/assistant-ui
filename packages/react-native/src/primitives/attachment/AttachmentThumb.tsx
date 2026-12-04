import type { FC } from "react";
import { Text, type TextProps } from "react-native";
import { useAuiState } from "@assistant-ui/store";
import { attachmentThumbLabel } from "@assistant-ui/core/store/internal";

export type AttachmentThumbProps = TextProps;

export const AttachmentThumb: FC<AttachmentThumbProps> = ({
  children,
  ...textProps
}) => {
  const label = useAuiState(attachmentThumbLabel);
  return <Text {...textProps}>{children ?? label}</Text>;
};
