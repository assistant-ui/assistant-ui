// Hindi and Bengali signs that attach to the letter before them, and joined letters.
// Spelled out because older Hermes versions can't compile \p{M}.
const INSIDE_LETTER =
  /^[\u094d\u09cd]|[\u0900-\u0903\u093a-\u093c\u093e-\u094f\u0951-\u0957\u0962\u0963\u0981-\u0983\u09bc\u09be-\u09cd\u09d7\u09e2\u09e3\u09fe]$/;

export const textPrefixEnd = (text: string, limit: number) => {
  if (limit <= 0 || limit >= text.length) return limit;
  // Hermes has no Intl.Segmenter, and some builds have no Intl at all.
  if (typeof Intl === "undefined" || typeof Intl.Segmenter === "undefined") {
    let end = limit;
    while (end > 0 && INSIDE_LETTER.test(text.slice(end - 1, end + 1))) end--;
    const last = text.charCodeAt(end - 1);
    return last >= 0xd800 && last <= 0xdbff ? end - 1 : end;
  }
  const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return graphemes.segment(text).containing(limit)!.index;
};
