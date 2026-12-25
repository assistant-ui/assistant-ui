import type { ComponentProps, FC } from "react";
import { Text } from "ink";
import { useAuiState } from "@assistant-ui/store";
import { attachmentThumbLabel } from "@assistant-ui/core/store/internal";
import { sanitizeTerminalText } from "@assistant-ui/core/internal";

export type AttachmentThumbProps = ComponentProps<typeof Text>;

export const AttachmentThumb: FC<AttachmentThumbProps> = ({
  children,
  ...textProps
}) => {
  const label = useAuiState(attachmentThumbLabel);
  return <Text {...textProps}>{children ?? sanitizeTerminalText(label)}</Text>;
};
