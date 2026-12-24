import {
  useInsertionEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Box, useFocus, useInput, useStdin } from "ink";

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
  const canPressRef = useRef(false);

  // Ink subscribes useInput in a passive effect, after the focused frame is painted; gating here keeps input active across focus changes so a key pressed right after focus is not dropped.
  useInsertionEffect(() => {
    canPressRef.current = isFocused && !isDisabled;
  }, [isFocused, isDisabled]);

  useInput(
    (input, key) => {
      if (!canPressRef.current) {
        return;
      }
      if ((key.return || input === " ") && onPress) {
        onPress();
      }
    },
    // Ink's useInput throws when it enables raw mode on a stdin that does not support it.
    { isActive: isRawModeSupported && !isDisabled },
  );

  return (
    <Box {...boxProps}>
      {typeof children === "function"
        ? children({ isFocused, disabled: isDisabled })
        : children}
    </Box>
  );
};
