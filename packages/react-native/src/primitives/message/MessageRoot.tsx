import { useEffect, type ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import { useAui } from "@assistant-ui/store";

export type MessageRootProps = ViewProps & {
  children: ReactNode;
};

export const MessageRoot = ({
  children,
  onPointerEnter,
  onPointerLeave,
  ...viewProps
}: MessageRootProps) => {
  const message = useAui().optional.message;
  useEffect(() => () => message?.setIsHovering(false), [message]);

  return (
    <View
      {...viewProps}
      onPointerEnter={(event) => {
        if (event.nativeEvent.pointerType !== "touch")
          message?.setIsHovering(true);
        onPointerEnter?.(event);
      }}
      onPointerLeave={(event) => {
        if (event.nativeEvent.pointerType !== "touch")
          message?.setIsHovering(false);
        onPointerLeave?.(event);
      }}
    >
      {children}
    </View>
  );
};
