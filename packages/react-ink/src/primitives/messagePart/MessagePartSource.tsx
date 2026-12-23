import type { ComponentProps } from "react";
import { Text } from "ink";
import { useAuiState } from "@assistant-ui/store";
import { sanitizeTerminalText } from "@assistant-ui/core/internal";

export type MessagePartPrimitiveSourceProps = Omit<
  ComponentProps<typeof Text>,
  "children"
>;

export namespace MessagePartPrimitiveSource {
  export type Props = MessagePartPrimitiveSourceProps;
}

const formatSource = ({
  title,
  url,
}: {
  title?: string | undefined;
  url?: string | undefined;
}) => {
  if (title && url) return `[source: ${title} ${url}]`;
  if (title) return `[source: ${title}]`;
  if (url) return `[source: ${url}]`;
  return "[source]";
};

export const MessagePartPrimitiveSource = (
  props: MessagePartPrimitiveSource.Props,
) => {
  const label = useAuiState((s) => {
    if (s.part.type !== "source") return "";
    return formatSource(s.part);
  });
  return <Text {...props}>{sanitizeTerminalText(label)}</Text>;
};

MessagePartPrimitiveSource.displayName = "MessagePartPrimitive.Source";
