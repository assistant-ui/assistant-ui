import { htmlBlockNames, htmlRawNames } from "micromark-util-html-tag-name";

const BACKTICK = 96;
const SPACE = 32;
const TAB = 9;
const CR = 13;
const LESS_THAN = 60;
const GT = 62;
const SLASH = 47;
const ASTERISK = 42;
const PLUS = 43;
const DASH = 45;
const DOT = 46;
const CLOSE_PAREN = 41;
const BANG = 33;
const HASH = 35;
const DOUBLE_QUOTE = 34;
const APOSTROPHE = 39;
const COLON = 58;
const EQUALS = 61;
const QUESTION = 63;
const UNDERSCORE = 95;

export const isSpace = (c: number) => c === SPACE || c === TAB || c === CR;
export const isDigit = (c: number) => c >= 48 && c <= 57;
const isAsciiAlpha = (c: number) =>
  (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
const isAttributeNameStart = (c: number) =>
  isAsciiAlpha(c) || c === COLON || c === UNDERSCORE;
const isAttributeNameChar = (c: number) =>
  isAttributeNameStart(c) || isDigit(c) || c === DASH || c === DOT;

export function includesChar(
  text: string,
  code: number,
  from: number,
  to: number,
): boolean {
  for (let i = from; i < to; i += 1) {
    if (text.charCodeAt(i) === code) return true;
  }
  return false;
}

export function onlyWhitespace(
  text: string,
  from: number,
  to: number,
): boolean {
  for (let i = from; i < to; i += 1) {
    if (!isSpace(text.charCodeAt(i))) return false;
  }
  return true;
}

export function listMarkerEnd(
  text: string,
  from: number,
  lineEnd: number,
): number {
  let end = from;
  while (end < lineEnd && end - from < 9 && isDigit(text.charCodeAt(end))) {
    end += 1;
  }
  const c = text.charCodeAt(end);
  const isMarker =
    end > from
      ? c === DOT || c === CLOSE_PAREN
      : c === DASH || c === ASTERISK || c === PLUS;
  let next = end + 1;
  while (next < lineEnd && isSpace(text.charCodeAt(next))) next += 1;
  return !isMarker || next === end + 1 ? from : next;
}

function endsUnquotedValue(c: number): boolean {
  return (
    isSpace(c) ||
    c === DOUBLE_QUOTE ||
    c === APOSTROPHE ||
    c === SLASH ||
    c === LESS_THAN ||
    c === EQUALS ||
    c === GT ||
    c === BACKTICK
  );
}

/**
 * The end of the value an attribute name ending at `from` carries, or -1 where micromark rejects the tag: an unquoted value may take another `=` and value, and a quoted one must be followed by `/`, `>` or whitespace.
 */
function attributeEnd(text: string, from: number, lineEnd: number): number {
  let i = from;
  for (;;) {
    while (i < lineEnd && isSpace(text.charCodeAt(i))) i += 1;
    if (text.charCodeAt(i) !== EQUALS) return i;
    i += 1;
    while (i < lineEnd && isSpace(text.charCodeAt(i))) i += 1;
    const c = text.charCodeAt(i);
    if (
      i === lineEnd ||
      c === LESS_THAN ||
      c === EQUALS ||
      c === GT ||
      c === BACKTICK
    ) {
      return -1;
    }
    if (c === DOUBLE_QUOTE || c === APOSTROPHE) {
      i += 1;
      while (i < lineEnd && text.charCodeAt(i) !== c) i += 1;
      if (i === lineEnd) return -1;
      const after = text.charCodeAt(i + 1);
      return after === SLASH || after === GT || isSpace(after) ? i + 1 : -1;
    }
    while (i < lineEnd && !endsUnquotedValue(text.charCodeAt(i))) i += 1;
  }
}

/**
 * Whether the tag whose name ends at `from` is complete and followed by nothing but whitespace on its line, as micromark reads the tag that opens an HTML block of the seventh kind.
 */
function completeTagEnds(
  text: string,
  from: number,
  lineEnd: number,
  closing: boolean,
): boolean {
  let i = from;
  while (!closing) {
    while (i < lineEnd && isSpace(text.charCodeAt(i))) i += 1;
    if (text.charCodeAt(i) === SLASH) {
      i += 1;
      break;
    }
    if (!isAttributeNameStart(text.charCodeAt(i))) break;
    i += 1;
    while (i < lineEnd && isAttributeNameChar(text.charCodeAt(i))) i += 1;
    i = attributeEnd(text, i, lineEnd);
    if (i === -1) return false;
  }
  if (closing) {
    while (i < lineEnd && isSpace(text.charCodeAt(i))) i += 1;
  }
  return (
    i < lineEnd &&
    text.charCodeAt(i) === GT &&
    onlyWhitespace(text, i + 1, lineEnd)
  );
}

/**
 * The kind, numbered one to seven as CommonMark numbers them, of the HTML block that the `<` at `from` opens, or 0. `complete` says whether a line holding only a complete tag of any other name may open the seventh kind there.
 */
export function htmlBlockKind(
  text: string,
  from: number,
  lineEnd: number,
  complete: boolean,
): number {
  let i = from + 1;
  const c = text.charCodeAt(i);
  if (c === BANG) {
    if (text.startsWith("--", i + 1)) return 2;
    if (text.startsWith("[CDATA[", i + 1)) return 5;
    return isAsciiAlpha(text.charCodeAt(i + 1)) ? 4 : 0;
  }
  if (c === QUESTION) return 3;
  const closing = c === SLASH;
  if (closing) i += 1;
  if (!isAsciiAlpha(text.charCodeAt(i))) return 0;
  const nameStart = i;
  while (
    i < lineEnd &&
    (isAsciiAlpha(text.charCodeAt(i)) ||
      isDigit(text.charCodeAt(i)) ||
      text.charCodeAt(i) === DASH)
  ) {
    i += 1;
  }
  const after = text.charCodeAt(i);
  if (i < lineEnd && after !== GT && after !== SLASH && !isSpace(after)) {
    return 0;
  }
  const name = text.slice(nameStart, i).toLowerCase();
  if (!closing && after !== SLASH && htmlRawNames.includes(name)) return 1;
  if (htmlBlockNames.includes(name)) {
    return after !== SLASH || text.charCodeAt(i + 1) === GT ? 6 : 0;
  }
  return complete && completeTagEnds(text, i, lineEnd, closing) ? 7 : 0;
}

export function isAtxHeading(
  text: string,
  from: number,
  lineEnd: number,
): boolean {
  let end = from;
  while (end < lineEnd && text.charCodeAt(end) === HASH) end += 1;
  return (
    end > from &&
    end - from <= 6 &&
    (end === lineEnd || isSpace(text.charCodeAt(end)))
  );
}

/**
 * Whether the line from `from` is a thematic break, or a setext underline when `underline` says a paragraph line precedes it.
 */
export function isRuleLine(
  text: string,
  from: number,
  lineEnd: number,
  underline: boolean,
): boolean {
  const marker = text.charCodeAt(from);
  if (
    marker !== DASH &&
    marker !== ASTERISK &&
    marker !== UNDERSCORE &&
    marker !== EQUALS
  ) {
    return false;
  }
  let count = 0;
  let spaced = false;
  let run = true;
  for (let k = from; k < lineEnd; k += 1) {
    const c = text.charCodeAt(k);
    if (c === marker) {
      count += 1;
      if (spaced) run = false;
    } else if (isSpace(c)) {
      spaced = true;
    } else {
      return false;
    }
  }
  return (
    (marker !== EQUALS && count >= 3) ||
    (underline && run && (marker === EQUALS || marker === DASH))
  );
}
