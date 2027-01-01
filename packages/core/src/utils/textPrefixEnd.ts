export const textPrefixEnd = (text: string, limit: number) => {
  if (limit <= 0 || limit >= text.length) return limit;
  // Hermes has no Intl.Segmenter, and some builds have no Intl at all.
  if (typeof Intl === "undefined" || typeof Intl.Segmenter === "undefined") {
    const last = text.charCodeAt(limit - 1);
    return last >= 0xd800 && last <= 0xdbff ? limit - 1 : limit;
  }
  const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return graphemes.segment(text).containing(limit)!.index;
};
