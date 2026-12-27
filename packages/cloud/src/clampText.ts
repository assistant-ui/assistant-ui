export const clampText = (value: string, max: number): string => {
  if (value.length <= max) return value;
  const splitsPair = value.codePointAt(max - 1)! > 0xffff;
  return value.slice(0, splitsPair ? max - 1 : max);
};
