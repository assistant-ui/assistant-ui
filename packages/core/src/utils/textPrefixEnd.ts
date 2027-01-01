// A \p{M} literal stops React Native before 0.75 from compiling the whole file,
// so build it at runtime and go without it there.
const createInsideLetter = () => {
  try {
    return new RegExp(
      "^[\\u094d\\u09cd\\u0acd\\u0b4d\\u0c4d\\u0d4d]|\\p{M}$",
      "u",
    );
  } catch {
    return undefined;
  }
};

// Matches when the two characters around a cut belong to one letter: the second is
// an attached sign, or the first is an Indic sign that joins two letters.
const insideLetter = createInsideLetter();

let graphemes: Intl.Segmenter | undefined;

export const textPrefixEnd = (text: string, limit: number) => {
  if (limit <= 0 || limit >= text.length) return limit;
  // Hermes has no Intl.Segmenter, and some builds have no Intl at all.
  if (typeof Intl === "undefined" || typeof Intl.Segmenter === "undefined") {
    let end = limit;
    while (end > 0 && insideLetter?.test(text.slice(end - 1, end + 1))) end--;
    const last = text.charCodeAt(end - 1);
    return last >= 0xd800 && last <= 0xdbff ? end - 1 : end;
  }
  graphemes ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return graphemes.segment(text).containing(limit)!.index;
};
