import type { ComponentProps, ReactNode } from "react";
import { Box, useFocus, useInput, useStdin } from "ink";
import { useLatestRef } from "@assistant-ui/core/react/internal";

export type PressableState = {
  isFocused: boolean;
  disabled: boolean;
};

export type PressableProps = Omit<ComponentProps<typeof Box>, "children"> & {
  children: ReactNode | ((state: PressableState) => ReactNode);
  onPress?: (() => void) | undefined;
  disabled?: boolean | undefined;
};

export const Pressable = ({
  children,
  onPress,
  disabled,
  ...boxProps
}: PressableProps) => {
  const isDisabled = !!disabled;
  const { isFocused } = useFocus({ isActive: !isDisabled });
  const { isRawModeSupported } = useStdin();
  const press = useLatestRef(isFocused && !isDisabled ? onPress : undefined);

  useInput(
    (input, key) => {
      if (key.return || input === " ") press.current?.();
    },
    { isActive: !!isRawModeSupported && !isDisabled },
  );

  return (
    <Box {...boxProps}>
      {typeof children === "function"
        ? children({ isFocused, disabled: isDisabled })
        : children}
    </Box>
  );
};
