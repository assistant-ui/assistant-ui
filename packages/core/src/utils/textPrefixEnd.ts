export const textPrefixEnd = (text: string, limit: number) => {
  if (limit <= 0 || limit >= text.length) return limit;
  // Hermes has no Intl.Segmenter.
  if (typeof Intl.Segmenter === "undefined") {
    const last = text.charCodeAt(limit - 1);
    return last >= 0xd800 && last <= 0xdbff ? limit - 1 : limit;
  }
  const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return graphemes.segment(text).containing(limit)!.index;
};
