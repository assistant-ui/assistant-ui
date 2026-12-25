export function sliceAtCodePoint(text: string, limit: number): string {
  if (limit <= 0) return "";
  if (text.length <= limit) return text;
  const split = text.codePointAt(limit - 1)! > 0xffff;
  return text.slice(0, split ? limit - 1 : limit);
}

export const truncateMessage = (text: string, limit = 1_000) =>
  text.length > limit ? `${sliceAtCodePoint(text, limit)}…` : text;
