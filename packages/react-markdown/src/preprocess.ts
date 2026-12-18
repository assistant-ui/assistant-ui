import { htmlBlockNames, htmlRawNames } from "micromark-util-html-tag-name";

/**
 * Text transforms for the `preprocess` prop of `MarkdownTextPrimitive` and `StreamdownTextPrimitive`.
 *
 * Language models routinely emit math in delimiters that remark-math does not
 * recognize (LaTeX `\(...\)` / `\[...\]` brackets, `[/math]` / `[/inline]` tags),
 * and they write currency amounts (`$5`) that single-dollar math otherwise eats.
 * These helpers normalize that output to the `$...$` / `$$...$$` form remark-math
 * parses. During streaming, smoothing reveals the raw accumulated text first,
 * then `preprocess` runs on that revealed prefix before the parser sees it.
 * Compose them in `preprocess`.
 */

const BACKTICK = 96;
const TILDE = 126;
const DOLLAR = 36;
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
const DIGIT_ONE = 49;
const COLON = 58;
const EQUALS = 61;
const LBRACKET = 91;
const RBRACKET = 93;
const CARET = 94;
const QUESTION = 63;
const UNDERSCORE = 95;

const isSpace = (c: number) => c === SPACE || c === TAB || c === CR;
const isDigit = (c: number) => c >= 48 && c <= 57;

function includesChar(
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

function onlyWhitespace(text: string, from: number, to: number): boolean {
  for (let i = from; i < to; i += 1) {
    if (!isSpace(text.charCodeAt(i))) return false;
  }
  return true;
}

function listMarkerEnd(text: string, from: number, lineEnd: number): number {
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

function skipListMarkers(text: string, from: number, lineEnd: number): number {
  let content = from;
  for (;;) {
    const next = listMarkerEnd(text, content, lineEnd);
    if (next === content) return content;
    content = next;
  }
}

function columns(text: string, from: number, to: number): number {
  let column = 0;
  for (let i = from; i < to; i += 1) {
    column += text.charCodeAt(i) === TAB ? 4 - (column % 4) : 1;
  }
  return column;
}

const HTML_CLOSERS = ["", "", "-->", "?>", ">"];
const RAW_END_TAGS = htmlRawNames.map((name) => `</${name}>`);

const isAsciiAlpha = (c: number) =>
  (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
const isAttributeNameStart = (c: number) =>
  isAsciiAlpha(c) || c === COLON || c === UNDERSCORE;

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

const isAttributeNameChar = (c: number) =>
  isAttributeNameStart(c) || isDigit(c) || c === DASH || c === DOT;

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

function htmlBlockKind(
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

function isAtxHeading(text: string, from: number, lineEnd: number): boolean {
  let end = from;
  while (end < lineEnd && text.charCodeAt(end) === HASH) end += 1;
  return (
    end > from &&
    end - from <= 6 &&
    (end === lineEnd || isSpace(text.charCodeAt(end)))
  );
}

function isRuleLine(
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

function htmlBlockEnds(
  text: string,
  kind: number,
  from: number,
  lineEnd: number,
): boolean {
  if (kind === 5) {
    for (let i = from; i < lineEnd; i += 1) {
      if (text.charCodeAt(i) === 93 && text.charCodeAt(i + 1) === 93) {
        i += 1;
        if (text.charCodeAt(i + 1) === GT) return true;
      }
    }
    return false;
  }
  const line = text.slice(from, lineEnd);
  if (kind !== 1) return line.includes(HTML_CLOSERS[kind]!);
  const lower = line.toLowerCase();
  return RAW_END_TAGS.some((tag) => lower.includes(tag));
}

function htmlBlockRanges(text: string): {
  ranges: number[];
  blockStarts: number[];
} {
  const ranges: number[] = [];
  const blockStarts: number[] = [];
  const listItems: { content: number; depth: number; footnote: boolean }[] = [];
  const closeLists = (depth: number, indent = Number.POSITIVE_INFINITY) => {
    while (
      listItems.length > 0 &&
      (depth < listItems[listItems.length - 1]!.depth ||
        (depth === listItems[listItems.length - 1]!.depth &&
          indent < listItems[listItems.length - 1]!.content))
    )
      listItems.pop();
  };
  let codeStart = -1;
  let codeIndent = 0;
  let codeQuoteDepth = 0;
  let previousBlank = true;
  let previousHeading = false;
  let previousFenceClose = false;
  let htmlKind = 0;
  let htmlStart = 0;
  let htmlQuoteDepth = 0;
  let htmlItemIndent = 0;
  let htmlQuoteIndents: number[] = [];
  let fenceChar = 0;
  let fenceRun = 0;
  let fenceIndent = 0;
  let fenceQuoteDepth = 0;
  let mathEnd = 0;
  let mathQuoteDepth = 0;
  let mathItemIndent = 0;
  let mathQuoteIndents: number[] = [];
  // Start of the next closer of each kind: 0 until searched, -1 once none is
  // left. Lines are walked in order, so a position found for an earlier opener
  // that still lies ahead is what a new search would return. Reusing it keeps
  // openers that never close from each scanning the rest of the text.
  const nextMathClose = { "\\]": 0, "[/math]": 0 };
  let inParagraph = false;
  let paragraphItemIndent = 0;
  let lastQuoteDepth = 0;

  for (let lineStart = 0; lineStart < text.length;) {
    let lineEnd = lineStart;
    while (
      lineEnd < text.length &&
      text.charCodeAt(lineEnd) !== 10 &&
      text.charCodeAt(lineEnd) !== CR
    )
      lineEnd += 1;
    const nextLine =
      text.charCodeAt(lineEnd) === CR && text.charCodeAt(lineEnd + 1) === 10
        ? lineEnd + 2
        : lineEnd + 1;
    const blockQuoteDepth =
      htmlKind !== 0
        ? htmlQuoteDepth
        : lineStart < mathEnd
          ? mathQuoteDepth
          : fenceQuoteDepth;
    let i = lineStart;
    let depth = 0;
    let quoteStart = lineStart;
    let blockContentStart = lineStart;
    let contentStart = lineStart;
    let column = 0;
    let contentColumn = 0;
    let indentedMarker = false;
    let literalQuoteDepth = -1;
    const quoteIndents: number[] = [];
    while (i < lineEnd) {
      const c = text.charCodeAt(i);
      if (c === GT) {
        const quoteIndent = column - contentColumn;
        const item = listItems.findLast((item) => item.depth === depth);
        const itemIndent =
          item && quoteIndent >= item.content ? item.content : 0;
        if (
          literalQuoteDepth === -1 &&
          !item?.footnote &&
          quoteIndent >= itemIndent + 4
        ) {
          literalQuoteDepth = depth;
        }
        quoteIndents.push(quoteIndent);
        if (quoteIndent > 3) indentedMarker = true;
        if (depth === blockQuoteDepth) quoteStart = i;
        depth += 1;
        contentStart = text.charCodeAt(i + 1) === SPACE ? i + 2 : i + 1;
        const padding = text.charCodeAt(i + 1);
        contentColumn = column + (padding === SPACE || padding === TAB ? 2 : 1);
        if (depth === blockQuoteDepth) blockContentStart = contentStart;
      } else if (!isSpace(c)) {
        break;
      }
      column += c === TAB ? 4 - (column % 4) : 1;
      i += 1;
    }
    const first = i < lineEnd ? text.charCodeAt(i) : -1;
    const indent = column - contentColumn;
    const codeDepth = literalQuoteDepth === -1 ? depth : literalQuoteDepth;
    const codeLineIndent = quoteIndents[codeDepth] ?? indent;
    if (
      htmlKind !== 0 &&
      (depth < htmlQuoteDepth ||
        htmlQuoteIndents.some(
          (indent, level) => quoteIndents[level]! < indent,
        ) ||
        (htmlItemIndent !== 0 &&
          (depth > htmlQuoteDepth
            ? columns(text, blockContentStart, quoteStart) < htmlItemIndent
            : first !== -1 && indent < htmlItemIndent)))
    ) {
      ranges.push(htmlStart, lineStart);
      htmlKind = 0;
    }
    if (htmlKind !== 0) {
      if (htmlKind > 5 && onlyWhitespace(text, blockContentStart, lineEnd)) {
        ranges.push(htmlStart, lineStart);
        htmlKind = 0;
      } else {
        if (
          htmlKind < 6 &&
          htmlBlockEnds(text, htmlKind, blockContentStart, lineEnd)
        ) {
          ranges.push(htmlStart, lineEnd);
          htmlKind = 0;
        }
        previousBlank = false;
        previousHeading = false;
        previousFenceClose = false;
        lineStart = nextLine;
        continue;
      }
    }
    if (
      fenceChar !== 0 &&
      (depth < fenceQuoteDepth ||
        (fenceChar === DOLLAR && first !== -1 && indent < fenceIndent))
    )
      fenceChar = 0;
    if (fenceChar !== 0) {
      let end = i;
      while (end < lineEnd && text.charCodeAt(end) === fenceChar) end += 1;
      const closesFence =
        depth === fenceQuoteDepth &&
        (fenceChar === DOLLAR ? indent : i - contentStart) <= fenceIndent + 3 &&
        end - i >= fenceRun &&
        onlyWhitespace(text, end, lineEnd);
      if (closesFence) fenceChar = 0;
      previousBlank = false;
      previousHeading = false;
      previousFenceClose = closesFence;
      lineStart = nextLine;
      continue;
    }
    if (lineStart < mathEnd) {
      if (
        depth < mathQuoteDepth ||
        mathQuoteIndents.some(
          (indent, level) => quoteIndents[level]! < indent,
        ) ||
        (mathItemIndent !== 0 &&
          (depth > mathQuoteDepth
            ? columns(text, blockContentStart, quoteStart) < mathItemIndent
            : first !== -1 && indent < mathItemIndent))
      ) {
        mathEnd = 0;
      } else {
        previousBlank = false;
        previousHeading = false;
        previousFenceClose = false;
        lineStart = nextLine;
        continue;
      }
    }
    if (codeStart !== -1) {
      const continuationIndent = quoteIndents[codeQuoteDepth] ?? indent;
      if (
        first === -1 ||
        (depth >= codeQuoteDepth && continuationIndent >= codeIndent)
      ) {
        previousBlank = first === -1;
        lineStart = nextLine;
        continue;
      }
      ranges.push(codeStart, lineStart);
      codeStart = -1;
    }
    if (!inParagraph) closeLists(codeDepth);
    if (previousBlank && first !== -1) {
      while (listItems.length > 0) {
        const item = listItems[listItems.length - 1]!;
        if (codeDepth !== item.depth || codeLineIndent >= item.content) break;
        listItems.pop();
      }
    }
    const listItem = listItems.at(-1);
    const codeColumn = listItem?.footnote
      ? Number.POSITIVE_INFINITY
      : (listItem?.content ?? 0) + 4;
    const nestedQuote =
      codeDepth > 0 &&
      !listItem?.footnote &&
      (listItem == null || listItem.depth < codeDepth);
    const requiredCodeIndent = nestedQuote ? 4 : codeColumn;
    if (
      first !== -1 &&
      codeLineIndent >= requiredCodeIndent &&
      (previousBlank || previousHeading || previousFenceClose) &&
      !(first === TILDE && opensTildeFence(text, i)) &&
      !(first === BACKTICK && opensBacktickFence(text, i))
    ) {
      codeStart = lineStart;
      codeIndent = requiredCodeIndent;
      codeQuoteDepth = codeDepth;
      previousBlank = false;
      previousHeading = false;
      previousFenceClose = false;
      lineStart = nextLine;
      continue;
    }
    const containerIndent =
      listItems.findLast(
        (item) => item.depth === depth && indent >= item.content,
      )?.content ?? 0;
    let blockStart = skipListMarkers(text, i, lineEnd);
    let blockItemIndent =
      blockStart === i ? 0 : columns(text, contentStart, blockStart);
    const outerListIndent = blockItemIndent;
    const outerListDepth = depth;
    const shallow = !indentedMarker && indent - containerIndent < 4;
    const markersInProse: boolean =
      blockStart !== i &&
      inParagraph &&
      depth === lastQuoteDepth &&
      indent >= paragraphItemIndent &&
      isDigit(first) &&
      (first !== DIGIT_ONE || isDigit(text.charCodeAt(i + 1)));

    const blockQuoteIndents: number[] = [];
    if (!markersInProse) {
      while (blockStart < lineEnd && text.charCodeAt(blockStart) === GT) {
        blockQuoteIndents[depth] = blockItemIndent;
        depth += 1;
        blockStart += 1;
        if (text.charCodeAt(blockStart) === SPACE) blockStart += 1;
        contentStart = blockStart;
        while (blockStart < lineEnd && isSpace(text.charCodeAt(blockStart)))
          blockStart += 1;
        const next = skipListMarkers(text, blockStart, lineEnd);
        blockItemIndent =
          next === blockStart ? 0 : columns(text, contentStart, next);
        blockStart = next;
      }
    }
    const blockFirst = blockStart < lineEnd ? text.charCodeAt(blockStart) : -1;

    if (first !== -1 && !markersInProse) {
      if (blockStart !== i) closeLists(outerListDepth);
      if (outerListIndent !== 0 && depth > outerListDepth) {
        while (
          listItems.length > 0 &&
          outerListDepth === listItems[listItems.length - 1]!.depth &&
          indent < listItems[listItems.length - 1]!.content
        )
          listItems.pop();
        listItems.push({
          content: outerListIndent,
          depth: outerListDepth,
          footnote: false,
        });
      }
      const footnote = isFootnoteDef(text, i, lineEnd);
      const bareMarker = bareMarkerWidth(text, i, lineEnd);
      if (
        blockItemIndent !== 0 ||
        (outerListIndent !== 0 && depth === outerListDepth) ||
        bareMarker !== 0 ||
        footnote
      ) {
        closeLists(depth);
        while (
          listItems.length > 0 &&
          depth === listItems[listItems.length - 1]!.depth &&
          indent < listItems[listItems.length - 1]!.content
        )
          listItems.pop();
        listItems.push({
          content: footnote
            ? 4
            : blockStart !== i
              ? blockItemIndent || outerListIndent
              : indent + bareMarker + 1,
          depth,
          footnote,
        });
      }
    }

    const itemIndent =
      blockItemIndent ||
      (depth === lastQuoteDepth && indent >= paragraphItemIndent
        ? paragraphItemIndent
        : 0);
    const mathFence = blockFirst === DOLLAR;
    if (blockFirst === BACKTICK || blockFirst === TILDE || mathFence) {
      let end = blockStart;
      while (end < lineEnd && text.charCodeAt(end) === blockFirst) end += 1;
      if (
        end - blockStart >= (mathFence ? 2 : 3) &&
        (blockFirst === TILDE ||
          !includesChar(text, blockFirst, end, lineEnd)) &&
        (!mathFence ||
          (!markersInProse &&
            !indentedMarker &&
            columns(text, contentStart, blockStart) - itemIndent < 4))
      ) {
        fenceChar = blockFirst;
        fenceRun = end - blockStart;
        fenceIndent = mathFence ? itemIndent : blockStart - contentStart;
        fenceQuoteDepth = depth;
      }
    }
    const mathStart = text.startsWith("\\\\[", blockStart)
      ? blockStart + 1
      : blockStart;
    const mathClose = text.startsWith("\\[", mathStart)
      ? "\\]"
      : text.startsWith("[/math]", mathStart)
        ? "[/math]"
        : "";
    if (mathClose !== "") {
      const bodyStart = mathStart + mathClose.length;
      let close = nextMathClose[mathClose];
      if (close !== -1 && close < bodyStart) {
        close = text.indexOf(mathClose, bodyStart);
        nextMathClose[mathClose] = close;
      }
      if (close !== -1) {
        mathEnd = close + mathClose.length;
        mathQuoteDepth = depth;
        mathItemIndent = itemIndent;
        mathQuoteIndents = blockQuoteIndents;
      }
    }
    let closesBlock = false;
    if (
      blockFirst === LESS_THAN &&
      shallow &&
      !markersInProse &&
      fenceChar === 0
    ) {
      htmlKind = htmlBlockKind(
        text,
        blockStart,
        lineEnd,
        !inParagraph || depth > lastQuoteDepth || blockStart !== i,
      );
      if (htmlKind !== 0) {
        if (
          htmlKind < 6 &&
          htmlBlockEnds(text, htmlKind, blockStart, lineEnd)
        ) {
          ranges.push(lineStart, lineEnd);
          htmlKind = 0;
          closesBlock = true;
        } else {
          htmlStart = lineStart;
          htmlQuoteDepth = depth;
          htmlQuoteIndents = blockQuoteIndents;
          htmlItemIndent = itemIndent;
        }
      }
    }
    const continued: boolean = inParagraph;
    const ruleLine: boolean =
      shallow &&
      (isRuleLine(text, i, lineEnd, continued && depth === lastQuoteDepth) ||
        (blockStart !== i &&
          !markersInProse &&
          isRuleLine(text, listMarkerEnd(text, i, lineEnd), lineEnd, false)));
    inParagraph =
      first !== -1 &&
      fenceChar === 0 &&
      mathEnd <= lineEnd &&
      htmlKind === 0 &&
      !closesBlock &&
      !ruleLine &&
      !(
        shallow && isAtxHeading(text, markersInProse ? i : blockStart, lineEnd)
      );
    if (!inParagraph) {
      closeLists(
        depth,
        first === -1 ? Number.POSITIVE_INFINITY : blockItemIndent || indent,
      );
    }
    if (
      first !== -1 &&
      !(
        continued &&
        inParagraph &&
        codeDepth <= lastQuoteDepth &&
        (blockStart === i || markersInProse || indent >= containerIndent + 4)
      )
    ) {
      blockStarts.push(lineStart);
    }
    if (inParagraph) {
      paragraphItemIndent =
        blockStart !== i && !markersInProse
          ? blockItemIndent
          : continued
            ? paragraphItemIndent
            : 0;
    } else if (
      blockStart === i &&
      first !== -1 &&
      indent < paragraphItemIndent
    ) {
      paragraphItemIndent = 0;
    }
    lastQuoteDepth = depth;
    previousBlank = first === -1;
    previousHeading =
      ruleLine ||
      (shallow && isAtxHeading(text, markersInProse ? i : blockStart, lineEnd));
    previousFenceClose = false;
    lineStart = nextLine;
  }
  if (htmlKind !== 0) ranges.push(htmlStart, text.length);
  if (codeStart !== -1) ranges.push(codeStart, text.length);
  return { ranges, blockStarts };
}

function rewriteOutsideBlocks(
  text: string,
  rewrite: (text: string, blockStarts: number[], offset: number) => string,
): string {
  const { ranges, blockStarts } = htmlBlockRanges(text);
  let next = 0;
  const rewriteSlice = (from: number, to: number) => {
    while (next < blockStarts.length && blockStarts[next]! <= from) next += 1;
    const sliceStarts: number[] = [];
    while (next < blockStarts.length && blockStarts[next]! < to) {
      sliceStarts.push(blockStarts[next]! - from);
      next += 1;
    }
    return rewrite(text.slice(from, to), sliceStarts, from);
  };
  let out = "";
  let cursor = 0;
  for (let i = 0; i < ranges.length; i += 2) {
    const from = ranges[i]!;
    const to = ranges[i + 1]!;
    out += rewriteSlice(cursor, from) + text.slice(from, to);
    cursor = to;
  }
  return out + rewriteSlice(cursor, text.length);
}

// An opener whose line holds no closer falls to the second alternative, which
// takes the rest of that line with it. A closer for any later opener on the
// line would have closed this one too, so none of them needs its own scan.
const LATEX_INLINE_DELIMITER = /\\{1,2}\(([^\n]+?)\\{1,2}\)|\\{1,2}\([^\n]*/g;
const LATEX_DISPLAY_MARKER = /\\{1,2}[[\]]/g;

// A closer has to sit at its opener's blockquote depth, counted in markers so
// `> ~~~` and `>~~~` are the same line, and at most three characters deeper
// than the opener past the last marker, as the remend scan reads it. The
// opener's indentation stands in for a list item's content column, which this
// walker does not track, so a fence written past that column still closes on
// its own line.
const FENCE_CLOSE = {
  "`": /^(`{3,})[ \t\r]*$/,
  "~": /^(~{3,})[ \t\r]*$/,
};
// What may precede a fence opener on its line: the blockquote and list markers
// whose containers a fence opens inside of, nested in either order, and the
// indentation between them. Each marker takes its own trailing whitespace, so a
// prefix that fails cannot be re-split across two markers, and a list marker
// still requires the space that separates it from its content.
const FENCE_OPEN_PREFIX = /^[ \t]*(?:>[ \t]*|(?:[-*+]|\d{1,9}[.)])[ \t]+)*$/;
// Every character FENCE_OPEN_PREFIX can match.
const FENCE_OPEN_PREFIX_CHAR = /[ \t>*+\-0-9.)]/;
const QUOTE_PREFIX = /^[ \t>]*/;

function quoteDepth(prefix: string): number {
  let depth = 0;
  for (const char of prefix) if (char === ">") depth += 1;
  return depth;
}

function indentPastQuote(prefix: string): number {
  const marker = prefix.lastIndexOf(">");
  if (marker === -1) return prefix.length;
  return prefix.length - marker - (prefix[marker + 1] === " " ? 2 : 1);
}

/**
 * End index (exclusive) of the fence opened by the `marker` run at `start`,
 * which the caller has verified opens one: the end of the first later line
 * carrying a closing run of at least the same length, or the end of the
 * container when no line does, since an unclosed fence is one still streaming
 * in. A root fence's container is the whole input; a quoted one ends where its
 * blockquote does, on the first line with fewer markers than the opener, a
 * blank line included, because a fence body takes no lazy continuation and a
 * blank line closes a blockquote. The opener's depth counts every marker ahead
 * of its run, since list markers can separate them on that line, while a later
 * line continues a list item by indentation alone, which this walker does not
 * measure, so a fence opened in a list item does not end with it.
 */
function fenceEnd(text: string, start: number, marker: "`" | "~"): number {
  const fenceLength = runLength(text, start, marker);
  const opener = text.slice(text.lastIndexOf("\n", start - 1) + 1, start);
  const depth = quoteDepth(opener);
  const indent = indentPastQuote(opener);
  let lineStart = text.indexOf("\n", start);

  while (lineStart !== -1) {
    const lineEnd = text.indexOf("\n", lineStart + 1);
    const line = text.slice(
      lineStart + 1,
      lineEnd === -1 ? undefined : lineEnd,
    );
    const prefix = QUOTE_PREFIX.exec(line)![0];
    const lineDepth = quoteDepth(prefix);
    if (lineDepth < depth) return lineStart;
    if (lineDepth === depth && indentPastQuote(prefix) <= indent + 3) {
      const close = FENCE_CLOSE[marker].exec(line.slice(prefix.length));
      if (close && close[1]!.length >= fenceLength) {
        return lineEnd === -1 ? text.length : lineEnd;
      }
    }
    lineStart = lineEnd;
  }

  return text.length;
}

/**
 * Whether the backtick run at `start` opens a fence rather than a code span: a
 * fence is a flow construct, so its run is three or more backticks carrying
 * nothing but indentation and blockquote markers ahead of them on their line,
 * and an info string, which CommonMark forbids a backtick in.
 *
 * Indentation is not capped at the three columns CommonMark allows, because the
 * cap is relative to the enclosing container and this walker does not track
 * containers: a fence written past a list item's content column, or on its
 * marker line, is ordinary model output, and reading it as a span costs the
 * closer of any such fence whose body carries a blank line. The cost of the
 * wider reading is that a run indented four columns at the root, where
 * CommonMark reads an indented code block, opens a fence here.
 */
function opensBacktickFence(text: string, start: number): boolean {
  const fenceLength = runLength(text, start, "`");
  if (fenceLength < 3) return false;

  for (let index = start + fenceLength; index < text.length; index += 1) {
    const char = text[index];
    if (char === "`") return false;
    if (char === "\n") break;
  }

  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  return FENCE_OPEN_PREFIX.test(text.slice(lineStart, start));
}

/**
 * Whether the tilde run at `index` opens a fence. A tilde run only ever opens
 * one, so unlike a backtick run it needs no info string rule, but it still has
 * to carry the same container prefix as a backtick fence.
 */
function opensTildeFence(text: string, index: number): boolean {
  if (text[index] !== "~" || runLength(text, index, "~") < 3) return false;
  let lineStart = index;
  while (lineStart > 0 && text[lineStart - 1] !== "\n") {
    if (!FENCE_OPEN_PREFIX_CHAR.test(text[lineStart - 1]!)) return false;
    lineStart -= 1;
  }
  return FENCE_OPEN_PREFIX.test(text.slice(lineStart, index));
}

/**
 * End index (exclusive) of the backtick construct opened at `start`: the fence
 * when {@link opensBacktickFence} accepts the run, the code span otherwise, or
 * -1 when a span never closes.
 */
function backtickEnd(
  text: string,
  start: number,
  blockStarts: number[],
  paragraphBreaks: number[],
): number {
  return opensBacktickFence(text, start)
    ? fenceEnd(text, start, "`")
    : codeSpanEnd(text, start, blockStarts, paragraphBreaks);
}

type VerbatimRange = {
  start: number;
  end: number;
  kind: "span" | "fence";
};

function forEachVerbatimRange(
  text: string,
  blockStarts: number[],
  visit: (start: number, end: number, kind: VerbatimRange["kind"]) => void,
): void {
  let index = 0;
  const paragraphBreaks = text.includes("`") ? findParagraphBreaks(text) : [];
  while (index < text.length) {
    const char = text[index];
    if (char === "\\") {
      index += 2;
    } else if (char === "`") {
      const end = backtickEnd(text, index, blockStarts, paragraphBreaks);
      if (end !== -1) {
        visit(index, end, opensBacktickFence(text, index) ? "fence" : "span");
        index = end;
      } else {
        index += runLength(text, index, "`");
      }
    } else if (char === "~") {
      if (opensTildeFence(text, index)) {
        const end = fenceEnd(text, index, "~");
        visit(index, end, "fence");
        index = end;
      } else {
        index += runLength(text, index, "~");
      }
    } else {
      index += 1;
    }
  }
}

function verbatimRanges(text: string, blockStarts: number[]): VerbatimRange[] {
  const ranges: VerbatimRange[] = [];
  forEachVerbatimRange(text, blockStarts, (start, end, kind) => {
    ranges.push({ start, end, kind });
  });
  return ranges;
}

/**
 * Applies `rewrite` to the stretches of `text` outside HTML blocks, indented code, code spans and fences,
 * copying their contents through verbatim, so a delimiter shown as code is never
 * rewritten. `\x` escapes are stepped over when scanning so an escaped
 * backtick does not open a span, and a delimiter pair straddling a code
 * boundary stays as written. Each stretch is passed the characters adjacent to
 * it so the rewrite can make line-boundary decisions that survive the split.
 *
 * Backtick regions are found with `backtickEnd`, which {@link
 * escapeCurrencyDollars} also uses, and split the two constructs a backtick run
 * opens in CommonMark: a run of three or more starting a line opens a fence,
 * which closes on a line carrying only an at-least-as-long run, and a run
 * anywhere else opens a code span, which closes on a run of exactly its own
 * length wherever on a line that run sits, and never past the paragraph it
 * opens in. An unclosed span reads as literal text, while an unclosed fence is
 * one still streaming in and protects to the end of its container. Tilde runs
 * only ever open a fence, read the same way.
 */
function rewriteOutsideCode(
  text: string,
  rewrite: (
    segment: string,
    precededBy: string,
    followedBy: string,
    lineHead: (offset: number) => string,
    segmentStart: number,
  ) => string,
  onVerbatim?: (
    start: number,
    end: number,
    kind: VerbatimRange["kind"],
  ) => void,
): string {
  return rewriteOutsideBlocks(text, (text, blockStarts, blockOffset) => {
    const out: string[] = [];
    let lastOutChar = "";
    let plainStart = 0;

    const append = (value: string) => {
      if (value === "") return;
      out.push(value);
      lastOutChar = value[value.length - 1]!;
    };

    const flush = (end: number, followedBy: string) => {
      const segment = text.slice(plainStart, end);
      if (segment === "") return;
      const start = plainStart;
      // A segment is cut at code spans, so the line an offset sits on can start
      // before the segment does, and only the original text has its head.
      const lineHead = (offset: number) => {
        const at = start + offset;
        return text.slice(text.lastIndexOf("\n", at - 1) + 1, at);
      };
      append(
        rewrite(
          segment,
          lastOutChar,
          followedBy,
          lineHead,
          blockOffset + start,
        ),
      );
    };

    forEachVerbatimRange(text, blockStarts, (start, end, kind) => {
      flush(start, text[start]!);
      onVerbatim?.(blockOffset + start, blockOffset + end, kind);
      append(text.slice(start, end));
      plainStart = end;
    });
    flush(text.length, "");

    return out.join("");
  });
}

/**
 * Emits a display-math body in the `$$` form remark-math parses: `$$body$$` on
 * one span for a single-line body, and for a body spanning lines, or one whose
 * delimiters sit on lines of their own, the fenced form, on lines the `$$`
 * markers own. remark-math parses multiline `$$` as a flow construct: the
 * opening marker has to start a line and the closing marker to end one, and it
 * reads whatever else shares those lines as fence metadata rather than as math.
 *
 * A delimiter pair wrapping nothing is left as written: `$$$$` would itself
 * open a fence that never closes.
 */
const LINE_PREFIX = /^[ \t]*(?:>[ \t]*|(?:[-*+]|\d{1,9}[.)])[ \t]+)*/;

/**
 * The prefix a following line needs to stay inside the block the match opened
 * in: a blockquote marker repeats, a list marker becomes the spaces its content
 * is indented by, and a plain indent is copied.
 */
function continuationPrefix(lineHead: string): string {
  const head = LINE_PREFIX.exec(lineHead)?.[0] ?? "";
  const extraColumns = new Set<number>();
  for (
    let marker = head.indexOf(">");
    marker !== -1;
    marker = head.indexOf(">", marker + 1)
  ) {
    const end = listMarkerEnd(head, marker + 1, head.length);
    if (end > marker + 1 && head[marker + 1] !== " ") extraColumns.add(end);
  }

  const prefix: string[] = [];
  for (let index = 0; index <= head.length; index += 1) {
    if (extraColumns.has(index)) prefix.push(" ");
    if (index < head.length) {
      prefix.push(
        head[index] === ">" || head[index] === "\t" ? head[index]! : " ",
      );
    }
  }
  return prefix.join("");
}

// A list item opened by an ordered marker other than a literal `1` cannot
// interrupt a paragraph, nested items on the line included, so the opener stays
// on the marker line only when every list marker in the head is a bullet or `1`.
function keepsOpenerOnMarkerLine(lineHead: string): boolean {
  const head = LINE_PREFIX.exec(lineHead)?.[0] ?? "";
  if (head !== lineHead) return false;
  const markers = head.match(/[-*+]|\d+/g);
  return (
    markers?.every((marker) => !/\d/.test(marker) || marker === "1") ?? false
  );
}

const SPAN_BOUNDARY =
  /^(?![ \t]*(?:>[ \t]*)*\r?$)[^\n]*\n(?:[ \t]*(?:>[ \t]*)*\r?\n)+(?![ \t]*(?:>[ \t]*)*\r?$)/m;

function crossesSpanBoundary(body: string): boolean {
  return !body.includes("\n") || SPAN_BOUNDARY.test(body);
}

/** A display body whose delimiters sit on lines of their own. */
const OWN_LINE_BODY = /^[ \t]*\r?\n[\s\S]*\n[ \t>]*$/;

/**
 * Whether a display's opener has only a block prefix before it on its line,
 * its closer nothing after it on its line, and its body lines of its own.
 * `source` may be a segment cut before a code span, so a closer line that runs
 * to the segment end also needs `followedBy` to end the line.
 */
function delimitersOwnTheirLines(
  match: string,
  body: string,
  offset: number,
  source: string,
  followedBy: string,
  head: string,
): boolean {
  if (!OWN_LINE_BODY.test(body)) return false;
  if (LINE_PREFIX.exec(head)?.[0] !== head) return false;
  const afterStart = offset + match.length;
  const lineEnd = source.indexOf("\n", afterStart);
  const rest = source.slice(
    afterStart,
    lineEnd === -1 ? source.length : lineEnd,
  );
  if (rest.trim() !== "") return false;
  return lineEnd !== -1 || followedBy === "" || /^[\r\n]/.test(followedBy);
}

function emitDisplayMath(
  match: string,
  body: string,
  offset: number,
  source: string,
  precededBy: string,
  followedBy: string,
  lineHead: (offset: number) => string,
): string {
  // Markers written at the root column would end the list item or blockquote the
  // math was written inside, so they carry that container's prefix and the body
  // is aligned to it.
  const head = lineHead(offset);
  const prefix = continuationPrefix(head);
  const openerOnMarkerLine = keepsOpenerOnMarkerLine(head);
  const depth = quoteDepth(prefix);
  const [openerText = "", ...bodyLines] = body.split("\n");
  const openerHasContent = !onlyWhitespace(openerText, 0, openerText.length);
  // The rest of the opener line is formula text, so only later lines carry the
  // container's blockquote markers.
  const content = [
    openerText,
    ...bodyLines.map((line) => line.slice(quoteMarkers(line, depth).length)),
  ]
    .join("\n")
    .trim();
  if (content === "") return match;
  if (
    !body.trim().includes("\n") &&
    !delimitersOwnTheirLines(match, body, offset, source, followedBy, head)
  )
    return `$$${content}$$`;

  const before = offset === 0 ? precededBy : source[offset - 1]!;
  const afterStart = offset + match.length;
  const after = afterStart === source.length ? followedBy : source[afterStart]!;
  // A CRLF document puts the carriage return next to the match, so both endings
  // count as already being at a line boundary.
  const endsLine = (char: string) =>
    char === "" || char === "\n" || char === "\r";
  const lead = endsLine(before) || openerOnMarkerLine ? "" : "\n";
  const tail = endsLine(after) ? "" : "\n";

  // The body is split before trimming, since trimming would take the shared
  // indentation off the first line only and leave the block ragged.
  const emptyBodyLine = (line: string) =>
    line.slice(quoteMarkers(line, depth).length).trim() === "";
  let bodyLineStart = 0;
  while (
    !openerHasContent &&
    bodyLineStart < bodyLines.length &&
    emptyBodyLine(bodyLines[bodyLineStart]!)
  ) {
    bodyLineStart += 1;
  }
  const contentLines =
    bodyLineStart === 0 ? bodyLines : bodyLines.slice(bodyLineStart);
  while (contentLines.length > 0 && emptyBodyLine(contentLines.at(-1)!)) {
    contentLines.pop();
  }
  // Only the indentation the whole body shares is replaced by the container
  // prefix, so an aligned block keeps its relative indentation.
  const shared = [openerText, ...contentLines].reduce(
    (least, line) =>
      line.trim() === ""
        ? least
        : Math.min(least, /^[ \t]*/.exec(line)![0].length),
    Number.POSITIVE_INFINITY,
  );
  const quotedIndent = contentLines.reduce((least, line) => {
    const markers = quoteMarkers(line, depth);
    return quoteDepth(markers) === depth && !emptyBodyLine(line)
      ? Math.min(least, widthPastQuote(markers))
      : least;
  }, Number.POSITIVE_INFINITY);
  const width = widthPastQuote(prefix);
  const lines = contentLines.map((line) => {
    // A line already carrying the blockquote markers keeps the spacing it was
    // written with; `>a` and `> a` are the same blockquote. Indentation alone
    // is not that signal, since a body may legitimately be indented, and a line
    // with fewer markers is a lazy continuation whose markers the prefix
    // replaces.
    const markers = quoteMarkers(line, depth);
    const lineDepth = quoteDepth(markers);
    if (depth > 0 && lineDepth > 0) {
      if (lineDepth < depth) return `${prefix}${line.slice(markers.length)}`;
      return width > 1
        ? indentToPrefix(
            line,
            prefix,
            depth,
            width + widthPastQuote(markers) - quotedIndent,
          )
        : line;
    }
    return `${prefix}${line.slice(Number.isFinite(shared) ? shared : 0)}`;
  });
  if (openerHasContent) {
    lines.unshift(
      `${prefix}${openerText.slice(Number.isFinite(shared) ? shared : 0)}`,
    );
  }

  const openerPrefix = openerOnMarkerLine ? "" : prefix;
  return `${lead}${openerPrefix}$$\n${lines.join("\n")}\n${prefix}$$${tail}${tail === "" ? "" : prefix}`;
}

/**
 * Rewrites LaTeX bracket delimiters to dollar delimiters: `\(...\)` becomes
 * `$...$` (inline) and `\[...\]` becomes `$$...$$` (display, fenced when the
 * body spans lines — see {@link emitDisplayMath}). A single or double leading
 * backslash is accepted, since models emit both depending on escaping.
 * remark-math only recognizes the dollar form, so without this rewrite bracket
 * math renders as plain text.
 */
export function rewriteLatexBracketDelimiters(text: string): string {
  const inline = rewriteOutsideCode(text, (segment) =>
    segment.replace(LATEX_INLINE_DELIMITER, (match: string, body?: string) => {
      const trimmed = body?.trim();
      return trimmed ? `$${trimmed}$` : match;
    }),
  );
  return rewriteOutsideBlocks(inline, (block, blockStarts) => {
    const ranges = verbatimRanges(block, blockStarts);
    let out = "";
    let cursor = 0;
    let opener = -1;
    let openerLength = 0;
    let reindentedLineStart = -1;
    let closerLineStart = -1;
    let closerPrefix = "";
    let closerReindents = false;
    for (const marker of block.matchAll(LATEX_DISPLAY_MARKER)) {
      const at = marker.index;
      if (at < cursor) continue;
      if (verbatimRangeAt(ranges, at)) continue;
      if (marker[0]!.endsWith("[")) {
        if (opener === -1) {
          opener = at;
          openerLength = marker[0]!.length;
        }
        continue;
      }
      if (opener === -1) continue;
      const end = at + marker[0]!.length;
      let body = block.slice(opener + openerLength, at);
      let spanBoundary: boolean | undefined;
      let range = firstVerbatimRange(ranges, opener, end);
      while (range) {
        if (
          range.kind === "fence" ||
          (spanBoundary ??= crossesSpanBoundary(body))
        ) {
          opener = -1;
          for (const next of block
            .slice(range.end, at)
            .matchAll(LATEX_DISPLAY_MARKER)) {
            const nextAt = range.end + next.index;
            if (next[0]!.endsWith("[") && !verbatimRangeAt(ranges, nextAt)) {
              opener = nextAt;
              openerLength = next[0]!.length;
              break;
            }
          }
          if (opener === -1) break;
          body = block.slice(opener + openerLength, at);
          spanBoundary = undefined;
          range = firstVerbatimRange(ranges, opener, end);
          continue;
        }
        range = firstVerbatimRange(ranges, range.end, end);
      }
      if (opener === -1) continue;
      const match = block.slice(opener, end);
      if (!body.includes("\n")) {
        out +=
          block.slice(cursor, opener) +
          emitDisplayMath(match, body, opener, block, "", "", () => "");
        cursor = end;
        opener = -1;
        continue;
      }
      const lineHead = (offset: number) => {
        const start = block.lastIndexOf("\n", offset - 1) + 1;
        return start === closerLineStart
          ? closerPrefix
          : start === reindentedLineStart
            ? out.slice(out.lastIndexOf("\n") + 1) + block.slice(cursor, offset)
            : block.slice(start, offset);
      };
      const head = lineHead(opener);
      const openerLineStart = block.lastIndexOf("\n", opener - 1) + 1;
      const openedOnReindentedLine = reindentedLineStart === openerLineStart;
      const prefix = continuationPrefix(head);
      const quote = QUOTE_PREFIX.exec(head)![0];
      const depth = quoteDepth(prefix);
      const reindents: boolean =
        depth > 0 &&
        (openedOnReindentedLine ||
          (closerLineStart === openerLineStart && closerReindents) ||
          listMarkerEnd(head, quote.length, head.length) > quote.length);
      let replacement = emitDisplayMath(
        match,
        body,
        opener,
        block,
        "",
        "",
        lineHead,
      );
      if (
        openedOnReindentedLine &&
        block.slice(cursor, opener).trim() === "" &&
        replacement.startsWith(`\n${prefix}$$`)
      ) {
        replacement = replacement.slice(prefix.length + 1);
      }
      closerLineStart = replacement.endsWith(`\n${prefix}`)
        ? opener + match.lastIndexOf("\n") + 1
        : -1;
      closerPrefix = prefix;
      closerReindents = reindents;
      reindentedLineStart = -1;
      let consumed = end;
      if (
        replacement !== match &&
        reindents &&
        (block[end] === "\n" || block.startsWith("\r\n", end))
      ) {
        const lineBreak = block.startsWith("\r\n", end) ? "\r\n" : "\n";
        const lineStart = end + lineBreak.length;
        const nextEnd = block.indexOf("\n", lineStart);
        const lineEnd = nextEnd === -1 ? block.length : nextEnd;
        const line = block.slice(lineStart, lineEnd);
        const nextStart = nextEnd + 1;
        const nextBreak = block.indexOf("\n", nextStart);
        const next =
          nextEnd === -1
            ? undefined
            : block.slice(nextStart, nextBreak === -1 ? undefined : nextBreak);
        if (
          quoteDepth(quoteMarkers(line, depth)) === depth &&
          !opensBlockInContainer(line, next, nextEnd === -1, depth)
        ) {
          const lead = quoteMarkers(line, depth);
          replacement += `${lineBreak}${indentToPrefix(lead, prefix, depth, widthPastQuote(prefix))}`;
          consumed = lineStart + lead.length;
          reindentedLineStart = lineStart;
        }
      }
      out += block.slice(cursor, opener) + replacement;
      cursor = consumed;
      opener = -1;
    }
    return out + block.slice(cursor);
  });
}

const MATH_TAG = /\[\/math\]([\s\S]*?)\[\/math\]/g;
const INLINE_TAG = /\[\/inline\]([\s\S]*?)\[\/inline\]/g;

/**
 * Rewrites the custom math tags some models emit to dollar delimiters:
 * `[/math]...[/math]` becomes `$$...$$` (fenced when the body spans lines — see
 * {@link emitDisplayMath}) and `[/inline]...[/inline]` becomes `$...$`.
 */
export function rewriteCustomMathTags(text: string): string {
  return rewriteMathTags(text, false);
}

function rewriteMathTags(text: string, handoffBrackets: boolean): string {
  let continuedLineStart = -1;
  let continuedLineEnd = -1;
  let continuedPrefix = "";
  let scanCursor = 0;
  let scanLineStart = 0;
  let scanNextLineEnd = text.indexOf("\n");
  let bracketOpener = -1;
  let bracketOpenerLength = 0;
  let bracketOpenerLineStart = 0;
  let bracketInheritedPrefix: string | undefined;

  const advanceScan = (end: number) => {
    while (scanNextLineEnd !== -1 && scanNextLineEnd < end) {
      scanLineStart = scanNextLineEnd + 1;
      scanNextLineEnd = text.indexOf("\n", scanLineStart);
    }
    scanCursor = end;
  };

  const scanBrackets = (
    segment: string,
    from: number,
    to: number,
    segmentStart: number,
  ) => {
    if (scanCursor < segmentStart + from) {
      if (scanCursor < segmentStart) bracketOpener = -1;
      advanceScan(segmentStart + from);
    }
    for (const marker of segment
      .slice(from, to)
      .matchAll(LATEX_DISPLAY_MARKER)) {
      const at = from + marker.index;
      const absoluteAt = segmentStart + at;
      advanceScan(absoluteAt);
      if (marker[0]!.endsWith("[")) {
        if (bracketOpener === -1) {
          bracketOpener = absoluteAt;
          bracketOpenerLength = marker[0]!.length;
          bracketOpenerLineStart = scanLineStart;
          bracketInheritedPrefix =
            absoluteAt >= continuedLineStart && absoluteAt < continuedLineEnd
              ? continuedPrefix
              : undefined;
        }
      } else if (bracketOpener !== -1) {
        const body = text.slice(
          bracketOpener + bracketOpenerLength,
          absoluteAt,
        );
        if (body.includes("\n") && !crossesSpanBoundary(body)) {
          const prefix =
            bracketInheritedPrefix ??
            continuationPrefix(
              text.slice(bracketOpenerLineStart, bracketOpener),
            );
          const depth = quoteDepth(prefix);
          if (
            body
              .split("\n")
              .some(
                (line, index) =>
                  (index === 0
                    ? line
                    : line.slice(quoteMarkers(line, depth).length)
                  ).trim() !== "",
              )
          ) {
            continuedLineStart = scanLineStart;
            const lineEnd = text.indexOf("\n", absoluteAt);
            continuedLineEnd = lineEnd === -1 ? text.length : lineEnd;
            continuedPrefix = prefix;
          }
        }
        bracketOpener = -1;
      }
    }
    advanceScan(segmentStart + to);
  };

  return rewriteOutsideCode(
    text,
    (segment, precededBy, followedBy, lineHead, segmentStart) => {
      let scannedTo = 0;
      const rewritten = segment.replace(
        MATH_TAG,
        (match: string, body: string, offset: number, source: string) => {
          if (handoffBrackets) {
            scanBrackets(source, scannedTo, offset, segmentStart);
            scannedTo = offset + match.length;
            advanceScan(segmentStart + scannedTo);
          }
          const head = (at: number) =>
            segmentStart + at >= continuedLineStart &&
            segmentStart + at < continuedLineEnd
              ? continuedPrefix
              : lineHead(at);
          const prefix = continuationPrefix(head(offset));
          const replacement = emitDisplayMath(
            match,
            body,
            offset,
            source,
            precededBy,
            followedBy,
            head,
          );
          if (replacement.endsWith(`\n${prefix}`)) {
            const end = segmentStart + offset + match.length;
            continuedLineStart =
              segmentStart + offset + match.lastIndexOf("\n") + 1;
            const lineEnd = text.indexOf("\n", end);
            continuedLineEnd = lineEnd === -1 ? text.length : lineEnd;
            continuedPrefix = prefix;
          }
          return replacement;
        },
      );
      if (handoffBrackets) {
        scanBrackets(segment, scannedTo, segment.length, segmentStart);
      }
      return rewritten.replace(INLINE_TAG, (match: string, body: string) => {
        const trimmed = body.trim();
        return trimmed === "" ? match : `$${trimmed}$`;
      });
    },
    handoffBrackets
      ? (start, end, kind) => {
          if (scanCursor < start) bracketOpener = -1;
          advanceScan(start);
          if (kind === "fence") bracketOpener = -1;
          advanceScan(end);
        }
      : undefined,
  );
}

const FORMULA_LINE_CLOSER = /\$\$[ \t\r]*$/;

function indentTo(line: string, column: number): string {
  const indent = /^[ \t]*/.exec(line)![0];
  return columns(indent, 0, indent.length) >= column
    ? line
    : " ".repeat(column) + line.slice(indent.length);
}

function displayMathOpenerPrefix(line: string): string | null {
  const quote = /^[ \t]*(?:>[ \t]*)*/.exec(line)![0];
  const content = skipListMarkers(line, quote.length, line.length);
  return content > quote.length &&
    line.startsWith("$$", content) &&
    onlyWhitespace(line, content + 2, line.length)
    ? continuationPrefix(line.slice(0, content))
    : null;
}

/**
 * The blockquote markers `line` carries for a container `depth` deep, with the
 * whitespace after the last of them. A `>` past that depth is the line's
 * content, such as one written in a formula, and a line with fewer markers
 * gets the ones it has.
 */
function quoteMarkers(line: string, depth: number): string {
  let end = 0;
  for (let marker = 0; marker < depth; marker += 1) {
    while (line[end] === " " || line[end] === "\t") end += 1;
    if (line[end] !== ">") return QUOTE_PREFIX.exec(line)![0];
    end += 1;
  }
  while (line[end] === " " || line[end] === "\t") end += 1;
  return line.slice(0, end);
}

/**
 * Columns of indentation past the last blockquote marker in `prefix`, or of
 * the whole prefix when it has none, with tabs expanded from the line start.
 */
function widthPastQuote(prefix: string): number {
  return (
    columns(prefix, 0, prefix.length) -
    columns(prefix, 0, prefix.lastIndexOf(">") + 1)
  );
}

function indentToPrefix(
  line: string,
  prefix: string,
  depth: number,
  width: number,
): string {
  if (depth === 0) return indentTo(line, width);

  const markers = quoteMarkers(line, depth);
  if (quoteDepth(markers) < depth) {
    return `${prefix}${line.slice(markers.length)}`;
  }

  const missing = width - widthPastQuote(markers);
  return missing <= 0
    ? line
    : `${markers}${" ".repeat(missing)}${line.slice(markers.length)}`;
}

function verbatimRangeAt(
  ranges: VerbatimRange[],
  index: number,
): VerbatimRange | undefined {
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (ranges[middle]!.start <= index) low = middle + 1;
    else high = middle;
  }
  const range = low > 0 ? ranges[low - 1] : undefined;
  return range && index < range.end ? range : undefined;
}

function firstVerbatimRange(
  ranges: VerbatimRange[],
  from: number,
  to: number,
): VerbatimRange | undefined {
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (ranges[middle]!.end <= from) low = middle + 1;
    else high = middle;
  }
  const range = ranges[low];
  return range && range.start < to ? range : undefined;
}

/**
 * Whether `row` is the delimiter row of a table headed by `header`, as
 * remark-gfm reads one: a `:?-+:?` cell for each header cell, separated by
 * pipes, with an optional pipe at either end.
 */
function delimitsTable(header: string, row: string): boolean {
  const cells = (line: string) =>
    line
      .replace(/\\\|/g, "")
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|");
  const delimiters = cells(row);
  return (
    delimiters.length === cells(header).length &&
    delimiters.every((cell) => /^[ \t]*:?-+:?[ \t]*$/.test(cell))
  );
}

/**
 * Whether `line`, the line after a closing `$$`, starts a block instead of
 * continuing a paragraph. A line holding a pipe starts a table when `next` is
 * a delimiter row, and on the line the text ends on, the start of a block still
 * streaming in (`2`, `$`, a backtick or tilde run) counts as one.
 */
function opensBlock(
  line: string,
  next: string | undefined,
  endsText: boolean,
): boolean {
  const from = /^[ \t]*/.exec(line)![0].length;
  const rest = line.slice(from);
  return (
    columns(line, 0, from) >= 4 ||
    onlyWhitespace(line, from, line.length) ||
    listMarkerEnd(line, from, line.length) > from ||
    bareMarkerWidth(line, from, line.length) > 0 ||
    isAtxHeading(line, from, line.length) ||
    isRuleLine(line, from, line.length, false) ||
    opensBacktickFence(line, from) ||
    opensTildeFence(line, from) ||
    /^(?:>|\$\$|\||<)/.test(rest) ||
    (next !== undefined && rest.includes("|") && delimitsTable(rest, next)) ||
    (endsText && /^(?:\d{1,9}|\$|`{1,2}|~{1,2})$/.test(rest))
  );
}

function opensBlockInContainer(
  line: string,
  next: string | undefined,
  endsText: boolean,
  depth: number,
): boolean {
  if (depth === 0) return opensBlock(line, next, endsText);

  const quote = quoteMarkers(line, depth);
  if (quoteDepth(quote) < depth) return true;

  const nextQuote = next === undefined ? "" : quoteMarkers(next, depth);
  const nextLine =
    next !== undefined && quoteDepth(nextQuote) === depth
      ? next.slice(nextQuote.length)
      : next;
  return opensBlock(line.slice(quote.length), nextLine, endsText);
}

/**
 * Indents a `$$` fence opened right after a list marker, including a marker
 * inside a blockquote, to the item's content column.
 * remark-math reads the unindented form as an empty fence that ends with the
 * item, since a flow construct takes no lazy continuation lines, so the body
 * falls out of the list and the closing marker opens a fence of its own; a
 * bracket body gets the same nesting from {@link emitDisplayMath}. The first
 * line of a paragraph right after the closing marker moves with the fence,
 * since it was written under it, and its later lines follow as lazy
 * continuation.
 *
 * A fence already at the column is valid as written, and so is what follows it.
 * The closing marker is looked for up to the first blank line, which a display
 * body does not hold, and past code spans, whose backticks remark-math reads as
 * TeX inside the fence. A fence that reaches a blank line or a code fence
 * first, reaches a sibling list marker, another fence's opener or a blockquote
 * nested short of the item's column, or closes on a formula line (`F = ma$$`)
 * is left as written, so a finished message never has its prose pulled into
 * the math. A `+` or `-` marker line holding no `$`,
 * and either TeX syntax or no word (four letters in a row, or two words of
 * three), continues the formula when the fence closes after it. A fence that
 * reaches the end of the text is one still streaming in and is indented to its
 * end unless it crosses such a line.
 */
function nestListItemDisplayMath(text: string): string {
  return rewriteOutsideBlocks(text, (block, blockStarts) => {
    const ranges = verbatimRanges(block, blockStarts);
    const lines = block.split("\n");
    const lineStarts = [0];
    for (let index = 0; index < lines.length - 1; index += 1) {
      lineStarts.push(lineStarts[index]! + lines[index]!.length + 1);
    }
    const last = lines.length - 1;
    let changed = false;
    let opener = 0;
    let activeMathDepth = -1;
    while (opener < last) {
      const openingLine = lines[opener]!;
      const quote = QUOTE_PREFIX.exec(openingLine)![0];
      const lineDepth = quoteDepth(quote);
      if (activeMathDepth !== -1) {
        if (lineDepth >= activeMathDepth) {
          if (
            lineDepth === activeMathDepth &&
            openingLine.startsWith("$$", quote.length) &&
            onlyWhitespace(openingLine, quote.length + 2, openingLine.length)
          ) {
            activeMathDepth = -1;
          }
          opener += 1;
          continue;
        }
        activeMathDepth = -1;
      }
      const prefix = displayMathOpenerPrefix(openingLine);
      const openingAt = lineStarts[opener]! + openingLine.indexOf("$$");
      if (prefix === null || verbatimRangeAt(ranges, openingAt)) {
        if (
          openingLine.startsWith("$$", quote.length) &&
          !openingLine.slice(quote.length + 2).includes("$$") &&
          !verbatimRangeAt(ranges, openingAt)
        ) {
          activeMathDepth = lineDepth;
        }
        opener += 1;
        continue;
      }

      const depth = quoteDepth(prefix);
      const width = widthPastQuote(prefix);
      let end = opener + 1;
      let moved = false;
      let closed = false;
      let resume = -1;
      let operatorResume = -1;
      for (; end <= last; end += 1) {
        const line = lines[end]!;
        const lineStart = lineStarts[end]!;
        const lineEnd = lineStart + line.length;
        const quote = quoteMarkers(line, depth);
        const content = quote.length;
        const range = firstVerbatimRange(ranges, lineStart, lineEnd);
        if (range?.kind === "fence") {
          resume = end;
          break;
        }

        if (
          onlyWhitespace(line, 0, line.length) ||
          (depth > 0 &&
            quoteDepth(quote) > 0 &&
            onlyWhitespace(line, content, line.length))
        ) {
          if (end < last) resume = end + 1;
          break;
        }

        const moves =
          quoteDepth(quote) < depth || widthPastQuote(quote) < width;
        if (
          quoteDepth(quote) === depth &&
          line.startsWith("$$", content) &&
          onlyWhitespace(line, content + 2, line.length)
        ) {
          moved ||= moves;
          closed = true;
          end += 1;
          break;
        }

        if (
          moves &&
          (displayMathOpenerPrefix(line) !== null ||
            (depth > 0 && line[content] === ">"))
        ) {
          resume = end;
          break;
        }

        const markerEnd = listMarkerEnd(line, content, line.length);
        const bareMarker = bareMarkerWidth(line, content, line.length);
        if (moves && (markerEnd > content || bareMarker > 0)) {
          const marker = line.slice(content, markerEnd).trim();
          const rest = line.slice(markerEnd).trim();
          const continuesFormula =
            (marker === "+" || marker === "-") &&
            rest !== "" &&
            !rest.includes("$") &&
            (LATEX_SYNTAX.test(rest) ||
              !(/[A-Za-z]{4}/.test(rest) || ADJACENT_WORDS.test(rest)));
          if (!continuesFormula) {
            resume = end;
            break;
          }
          if (operatorResume === -1) operatorResume = end;
        }

        if (FORMULA_LINE_CLOSER.test(line)) {
          resume = end + 1;
          break;
        }
        moved ||= moves;
      }
      if (resume !== -1) {
        opener = resume;
        continue;
      }
      if (!closed && operatorResume !== -1) {
        opener = operatorResume;
        continue;
      }
      if (moved) {
        for (let index = opener + 1; index < end; index += 1) {
          lines[index] = indentToPrefix(lines[index]!, prefix, depth, width);
        }
        if (
          closed &&
          end <= last &&
          !opensBlockInContainer(
            lines[end]!,
            end < last ? lines[end + 1] : undefined,
            end === last,
            depth,
          )
        ) {
          lines[end] = indentToPrefix(lines[end]!, prefix, depth, width);
          end += 1;
        }
        changed = true;
      }
      opener = end;
    }
    return changed ? lines.join("\n") : block;
  });
}

/**
 * Normalizes the alternative math delimiters language models commonly emit (LaTeX
 * `\(...\)` / `\[...\]` brackets and `[/math]` / `[/inline]` tags) to the `$...$` /
 * `$$...$$` delimiters remark-math parses, and nests a `$$` fence opened on a
 * list item's marker line inside that item. Pass it to the `preprocess` prop of
 * `MarkdownTextPrimitive` or `StreamdownTextPrimitive`.
 *
 * It does not touch currency. Compose it with {@link escapeCurrencyDollars} when
 * single-dollar math is enabled and your content includes prices.
 */
export function normalizeMathDelimiters(text: string): string {
  return nestListItemDisplayMath(
    rewriteLatexBracketDelimiters(
      rewriteMathTags(text, text.includes("[/math]")),
    ),
  );
}

const LATEX_SYNTAX = /\\[a-zA-Z]|[_^{}]/;
const BLANK_LINE = /\n[ \t]*\n/;
const ADJACENT_WORDS = /[A-Za-z]{3,}\s+[A-Za-z]{3,}/;
const TRAILING_OPERATOR = /[-+*/=<>,;:([\u2013\u2014\u2212]$/;

// The paragraph break a code span cannot reach past. `BLANK_LINE` cannot serve
// here: it does not admit the carriage return of a CRLF document, and widening
// it would change which bodies `isMathBody` accepts.
const PARAGRAPH_BREAK = /\n[ \t\r]*\n/g;

function findParagraphBreaks(text: string): number[] {
  const breaks: number[] = [];
  PARAGRAPH_BREAK.lastIndex = 0;
  let match = PARAGRAPH_BREAK.exec(text);
  while (match !== null) {
    breaks.push(match.index);
    match = PARAGRAPH_BREAK.exec(text);
  }
  return breaks;
}

/** Length of the run of `char` starting at `start`. */
function runLength(text: string, start: number, char: string): number {
  let length = 0;
  while (text[start + length] === char) length++;
  return length;
}

/**
 * End index (exclusive) of the code span whose backtick run starts at `start`,
 * or -1 when that run is never closed and its backticks read as literal text. A
 * span closes on a run of exactly its own length, wherever on a line that run
 * sits; a shorter or longer run is content, and the search ends with the
 * paragraph, at a blank line or at the next line in `blockStarts`, where a
 * list item, heading, blockquote or other block starts instead of continuing it.
 */
function codeSpanEnd(
  text: string,
  start: number,
  blockStarts: number[],
  paragraphBreaks: number[],
): number {
  const delimiterLength = runLength(text, start, "`");
  const delimiter = "`".repeat(delimiterLength);
  // A span is an inline construct, so it cannot reach past the paragraph it
  // opens in and a run left open in prose does not swallow a later fence.
  let paragraphLow = 0;
  let paragraphHigh = paragraphBreaks.length;
  while (paragraphLow < paragraphHigh) {
    const middle = (paragraphLow + paragraphHigh) >>> 1;
    if (paragraphBreaks[middle]! >= start) paragraphHigh = middle;
    else paragraphLow = middle + 1;
  }
  const paragraphEnd = paragraphBreaks[paragraphLow] ?? text.length;
  let low = 0;
  let high = blockStarts.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (blockStarts[middle]! > start) high = middle;
    else low = middle + 1;
  }
  const limit = Math.min(paragraphEnd, blockStarts[low] ?? text.length);
  let closed = text.indexOf(delimiter, start + delimiterLength);

  while (closed !== -1 && closed < limit) {
    const closedLength = runLength(text, closed, "`");
    if (closedLength === delimiterLength) break;
    closed = text.indexOf(delimiter, closed + closedLength);
  }

  return closed === -1 || closed >= limit ? -1 : closed + delimiterLength;
}

/**
 * Index of the `$` that would close an inline math span opened at `openIndex`, or
 * -1 when none does. Escapes and code spans are stepped over so that a `$` inside
 * them is not mistaken for the closing delimiter.
 */
function findClosingDollar(
  text: string,
  openIndex: number,
  blockStarts: number[],
  paragraphBreaks: number[],
): number {
  let index = openIndex + 1;
  while (index < text.length) {
    const char = text[index];
    if (char === "$") return index;
    if (char === "\\") index += 2;
    else if (char === "`") {
      const end = backtickEnd(text, index, blockStarts, paragraphBreaks);
      index = end === -1 ? index + runLength(text, index, "`") : end;
    } else index += 1;
  }
  return -1;
}

/**
 * Prose separating two currency amounts always ends on a space (`5 and ` in
 * `$5 and $7`), whereas math is never written `$x $`.
 */
function endsMidSentence(body: string): boolean {
  return /\s$/.test(body) && !/^\s/.test(body);
}

/**
 * A currency range leaves a dangling operator (`5-` in `$5-$10`), which no inline
 * expression ends on.
 */
function endsOnOperator(body: string): boolean {
  return TRAILING_OPERATOR.test(body);
}

/**
 * Whether the text between two single `$` reads as an inline math expression rather
 * than the text separating two currency amounts. A body that ends the way prose
 * between two amounts does (mid-sentence space, dangling operator) is rejected even
 * when it carries LaTeX syntax, since that prose may itself contain `_` or `\word`;
 * otherwise LaTeX syntax accepts the span and two adjacent words reject it.
 */
function isMathBody(body: string): boolean {
  if (body.length === 0) return false;
  if (BLANK_LINE.test(body)) return false;
  if (endsMidSentence(body) || endsOnOperator(body)) return false;
  if (LATEX_SYNTAX.test(body)) return true;
  return !ADJACENT_WORDS.test(body);
}

/** Whether the `$` at `index` opens a currency amount such as `$5` or `$1,299`. */
function opensCurrencyAmount(text: string, index: number): boolean {
  return /\d/.test(text[index + 1] ?? "");
}

/**
 * The width of the bare list marker on the line `[from, to)` (`-` or `1.`
 * alone), or 0 when anything else is on it: an empty list item whose content
 * follows on later lines, one column past the marker. `listMarkerEnd`
 * requires a trailing space, so this covers the end-of-line case it misses.
 */
function bareMarkerWidth(text: string, from: number, to: number): number {
  let end = to;
  while (end > from) {
    const code = text.charCodeAt(end - 1);
    if (code !== SPACE && code !== TAB && code !== CR) break;
    end -= 1;
  }
  const rest = text.slice(from, end);
  return /^([-*+]|\d{1,9}[.)])$/.test(rest) ? rest.length : 0;
}

/**
 * Whether `[from, to)` starts a GFM footnote definition (`[^label]:`).
 * Indented content under a footnote definition is footnote prose, not an
 * indented code block.
 */
function isFootnoteDef(text: string, from: number, to: number): boolean {
  if (
    from + 3 >= to ||
    text.charCodeAt(from) !== LBRACKET ||
    text.charCodeAt(from + 1) !== CARET
  ) {
    return false;
  }
  let i = from + 2;
  const labelStart = i;
  while (i < to && text.charCodeAt(i) !== RBRACKET) i += 1;
  if (i === labelStart || i >= to) return false;
  return text.charCodeAt(i + 1) === COLON;
}

/**
 * End index (exclusive) of the run at `index` that must be copied unchanged: a `\x`
 * escape, a code span or fence, a `$$` display delimiter, an inline math span, or a
 * plain character. Returns `index` itself for a single `$`, which the caller has to
 * decide.
 */
function endOfVerbatimRun(
  text: string,
  index: number,
  blockStarts: number[],
  paragraphBreaks: number[],
): number {
  const char = text[index];
  if (char === "\\") return Math.min(index + 2, text.length);
  if (char === "`") {
    const end = backtickEnd(text, index, blockStarts, paragraphBreaks);
    return end === -1 ? index + runLength(text, index, "`") : end;
  }
  if (char === "~") {
    return opensTildeFence(text, index)
      ? fenceEnd(text, index, "~")
      : index + runLength(text, index, "~");
  }
  if (char !== "$") return index + 1;

  const dollars = runLength(text, index, "$");
  if (dollars >= 2) return index + dollars;

  const close = findClosingDollar(text, index, blockStarts, paragraphBreaks);
  const opensMath =
    close !== -1 &&
    !opensCurrencyAmount(text, close) &&
    isMathBody(text.slice(index + 1, close));
  return opensMath ? close + 1 : index;
}

/**
 * Escapes a `$` that opens a currency amount (`$5`, `$19.99`, `$1,299`) so that
 * remark-math with single-dollar math enabled does not consume prices in prose as
 * math delimiters. The `$$` of display math is left intact, an already-escaped `\$`
 * is not escaped twice, and HTML blocks, indented code, code spans and fences are never rewritten.
 *
 * A `$` followed by a digit is only currency when it does not open a plausible math
 * span, so the text up to the next `$` is inspected first: `$0$` and `$5x = 10$`
 * survive, while `$5 and $7` is escaped as before. Deciding on the delimiter pair
 * rather than on the digit alone is what keeps a wrong guess local: an accepted span
 * contains no `$`, so an inserted escape can never fall between a delimiter pair and
 * shift every delimiter that follows it.
 */
export function escapeCurrencyDollars(text: string): string {
  return rewriteOutsideBlocks(text, (slice, blockStarts) => {
    let out = "";
    let copied = 0;
    let index = 0;
    const paragraphBreaks = slice.includes("`")
      ? findParagraphBreaks(slice)
      : [];

    while (index < slice.length) {
      const verbatimEnd = endOfVerbatimRun(
        slice,
        index,
        blockStarts,
        paragraphBreaks,
      );
      if (verbatimEnd > index) {
        index = verbatimEnd;
        continue;
      }
      if (opensCurrencyAmount(slice, index)) {
        out += `${slice.slice(copied, index)}\\`;
        copied = index;
      }
      index += 1;
    }

    return out + slice.slice(copied);
  });
}
