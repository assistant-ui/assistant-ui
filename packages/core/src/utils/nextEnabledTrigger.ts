export const nextEnabledTrigger = <T extends { disabled: boolean }>(
  triggers: readonly (T | null)[],
  current: T,
  key: "ArrowDown" | "ArrowUp",
): T | undefined => {
  const enabled = triggers.filter(
    (node): node is T => node !== null && !node.disabled,
  );
  return enabled[enabled.indexOf(current) + (key === "ArrowDown" ? 1 : -1)];
};
