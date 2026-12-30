/**
 * The first `max` UTF-16 code units of `text`, or one fewer when the cut would
 * fall inside a surrogate pair, so a cut never leaves half an emoji behind
 * (which renders as U+FFFD).
 */
export const clipText = (text: string, max: number): string => {
  if (text.length <= max) return text;
  const last = text.charCodeAt(max - 1);
  return text.slice(0, last >= 0xd800 && last <= 0xdbff ? max - 1 : max);
};
