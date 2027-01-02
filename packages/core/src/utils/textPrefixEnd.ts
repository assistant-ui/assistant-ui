// Older Hermes versions cannot parse Unicode property escapes in literals.
const marks = (() => {
  try {
    return new RegExp("\\p{M}", "u");
  } catch {
    // Devanagari and Bengali signs on engines without property escapes.
    return /[\u0900-\u0903\u093a-\u093c\u093e-\u094f\u0951-\u0957\u0962\u0963\u0981-\u0983\u09bc\u09be-\u09c4\u09c7\u09c8\u09cb-\u09cd\u09d7\u09e2\u09e3]/;
  }
})();

const virama = /[\u094d\u09cd\u0acd\u0b4d\u0c4d\u0d4d]/;
const consonant =
  /[\u0915-\u0939\u0958-\u095f\u0995-\u09b9\u09dc-\u09df\u0a95-\u0ab9\u0b15-\u0b39\u0c15-\u0c39\u0d15-\u0d3a]/;

let graphemes: Intl.Segmenter | undefined;

export const textPrefixEnd = (text: string, limit: number) => {
  if (limit <= 0 || limit >= text.length) return limit;
  // Hermes has no Intl.Segmenter, and some builds have no Intl at all.
  if (typeof Intl === "undefined" || typeof Intl.Segmenter === "undefined") {
    let end = limit;
    while (end > 0) {
      const next = text.charAt(end);
      if (marks.test(next) || next === "\u200d") {
        end--;
        continue;
      }
      // A final virama belongs to the preceding letter even before a space.
      const before = text.charAt(end - 1) === "\u200d" ? end - 2 : end - 1;
      if (!consonant.test(next) || !virama.test(text.charAt(before))) break;
      end = before;
    }
    const last = text.charCodeAt(end - 1);
    return last >= 0xd800 && last <= 0xdbff ? end - 1 : end;
  }
  graphemes ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return graphemes.segment(text).containing(limit)!.index;
};
