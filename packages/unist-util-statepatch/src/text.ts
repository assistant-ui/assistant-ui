export const codePointLength = (text: string): number => {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) i++;
    }
    count++;
  }
  return count;
};

/** The UTF-16 index of code point `offset` in `text`, or -1 past its end. */
export const utf16Index = (text: string, offset: number): number => {
  let index = 0;
  for (let remaining = offset; remaining > 0; remaining--) {
    if (index >= text.length) return -1;
    index += text.codePointAt(index)! > 0xffff ? 2 : 1;
  }
  return index;
};

/**
 * The last string an append produced and its length in code points: a
 * stream of appends to one text finds its end without counting it again.
 */
let lastAppend: { text: string; length: number } | undefined;

/** `text` with `inserted` at code point `offset`, or undefined when `offset` is past its end. */
export const insertText = (
  text: string,
  offset: number,
  inserted: string,
): string | undefined => {
  const atEnd =
    lastAppend !== undefined &&
    lastAppend.text === text &&
    lastAppend.length === offset;
  const index = atEnd ? text.length : utf16Index(text, offset);
  if (index < 0) return undefined;
  const next = text.slice(0, index) + inserted + text.slice(index);
  if (index === text.length)
    lastAppend = { text: next, length: offset + codePointLength(inserted) };
  return next;
};
