export type Token =
  | {
      kind: "open";
      name: string;
      id: string | undefined;
      start: number;
      /** Offset just after the opening tag's `>`. */
      end: number;
      selfClosing: boolean;
    }
  | { kind: "close"; name: string; start: number; end: number }
  | { kind: "comment"; start: number; end: number };

const NAME = /[A-Za-z_$][\w$.:-]*/y;
const JSX_CLOSE = /<\/[\w$.:-]*[ \t]*>/y;
const JSX_START = /<(?:>|[A-Za-z_$][\w$.:-]*(?=[\s/><])(?!\s+extends\s|\s*=))/y;
// Even an unfinished URL keeps its double slash out of the JSX attribute scanner.
const MDX_URL =
  /<[A-Za-z][A-Za-z0-9+.-]*:\/\/(?:(?:\\[^\r\n]|[^\\<>\r\n])*>)?/y;
const ID_VALUE =
  /\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)'|`([^`$]*)`)\s*\})/y;
const WORD = /[\w$]+/y;
const KEYWORDS = new Set([
  "return",
  "yield",
  "await",
  "case",
  "typeof",
  "in",
  "else",
  "do",
  "void",
  "delete",
  "default",
  "new",
  "instanceof",
  "export",
  "let",
  "var",
]);
const HEADING = /^[ \t]*#{1,6}(?:[ \t]|$)/;
const THEMATIC_BREAK =
  /^[ \t]*(?:(?:\*[ \t]*){3,}|(?:_[ \t]*){3,}|(?:-[ \t]*){3,})$/;
const FENCE = /^[ \t]*(`{3,}|~{3,})/;
const ESM = /^(?:import|export) /;

/**
 * Splits JSX, JS or MDX source into JSX tags and JS block comments, skipping
 * strings, template literals, regular expressions, line comments, JSX text and
 * (in MDX) code fences, inline code and import/export blocks, so text that
 * only looks like a tag or a comment is never reported.
 */
export const tokenize = (source: string, mdx = false): Token[] => {
  const tokens: Token[] = [];
  const length = source.length;
  let i = mdx && source[0] === "\uFEFF" ? 1 : 0;

  const skipQuoted = () => {
    const quote = source[i++];
    while (i < length && !isBreak(i)) {
      const char = source[i++];
      if (char === quote) break;
      if (char === "\\") i = isBreak(i) ? afterBreak(i) : i + 1;
    }
  };

  const skipRegex = () => {
    let inClass = false;
    i++;
    while (i < length && !isBreak(i)) {
      const char = source[i++];
      if (char === "\\" && !isBreak(i)) i++;
      else if (char === "[") inClass = true;
      else if (char === "]") inClass = false;
      else if (char === "/" && !inClass) break;
    }
  };

  const template = () => {
    i++;
    while (i < length) {
      const char = source[i];
      if (char === "\\") i += 2;
      else if (char === "`") {
        i++;
        return;
      } else if (char === "$" && source[i + 1] === "{") {
        i += 2;
        code("expression");
      } else i++;
    }
  };

  let probing = false;
  const emit = (token: Token) => {
    if (!probing) tokens.push(token);
  };

  const comment = (record: boolean) => {
    const close = source.indexOf("*/", i + 2);
    const end = close === -1 ? length : close + 2;
    if (record) emit({ kind: "comment", start: i, end });
    i = end;
  };

  const unclosed = new Set<number>();

  // Only comments directly inside a JSX child expression can be note markers.
  function code(mode: "script" | "esm" | "expression" | "child") {
    const braced = mode === "expression" || mode === "child";
    const opens = probing && braced ? [i - 1] : undefined;
    const jsxDepths: number[] | undefined = probing ? [] : undefined;
    // A control condition can be followed by a regex statement, unlike a call.
    const controlParens: boolean[] = [];
    let previous = ";";
    let pending: "source" | "=" | "{" | undefined;
    // A bare name after a comma completes a let or var declaration, but const still needs an initializer.
    let constBinding = false;
    while (i < length) {
      const char = source[i]!;
      const next = source[i + 1];
      const depth = controlParens.length;
      if (char === "/" && next === "/") {
        i = lineEnd(i);
        continue;
      }
      if (char === "/" && next === "*") {
        comment(mode === "child" && depth === 0);
        continue;
      }
      const needsOperand =
        previous.length === 1
          ? "([{,=:?!&|+-*/%~^<>".includes(previous)
          : KEYWORDS.has(previous) || (depth > 0 && previous === "of");
      if (isBreak(i)) {
        i = afterBreak(i);
        // A blank line only ends a complete module statement.
        if (
          mode === "esm" &&
          depth === 0 &&
          !needsOperand &&
          !pending &&
          isBreak(skipSpace(i))
        )
          return;
        continue;
      }
      if (/\s/.test(char)) {
        i++;
        continue;
      }
      const startsExpression = needsOperand || previous === ";";
      // Literals and property names finish a value, even when a property spells a keyword.
      let token = "";
      if (char === '"' || char === "'") skipQuoted();
      else if (char === "`") template();
      else if (char === "/" && startsExpression) skipRegex();
      else if (char === "<" && startsExpression && jsxAt(i)) {
        if (jsxDepths) {
          // Keep unfinished JSX attributes on this stack during lookahead.
          jsxDepths.push(depth);
          i++;
        } else element(false);
      } else if (char === ">" && jsxDepths?.at(-1) === depth) {
        jsxDepths.pop();
        i++;
        if (source[i - 2] !== "/") children(false);
      } else if (/[\w$]/.test(char)) {
        WORD.lastIndex = i;
        const word = WORD.exec(source)![0];
        if (previous !== ".") token = word;
        i = WORD.lastIndex;
      } else if ((char === "+" || char === "-") && char === next) {
        if (startsExpression) token = char;
        i += 2;
      } else {
        token = char;
        i++;
        if ("([{".includes(char)) {
          if (char === "{") opens?.push(i - 1);
          controlParens.push(
            char === "(" && /^(?:if|for|while|with)$/.test(previous),
          );
        } else if (")]}".includes(char)) {
          if (char === "}") {
            opens?.pop();
            if (depth === 0 && braced) return;
          }
          if (controlParens.pop()) token = ";";
        }
      }
      if (mode === "esm" && depth === 0) {
        if (token === "export" || token === ";") {
          pending = undefined;
          constBinding = false;
        } else if (token === "function" || token === "class") {
          pending = "{";
        } else if (token === "const" || (constBinding && token === ",")) {
          constBinding = true;
          pending = "=";
        } else if (
          (token === "[" || token === "{") &&
          (previous === "let" ||
            previous === "var" ||
            (previous === "," && !pending))
        ) {
          pending = "=";
        } else if (
          token === "import" ||
          (previous === "export" && token === "*") ||
          (previous === "}" && token === "from")
        ) {
          pending = "source";
        } else if (
          pending === "source"
            ? char === "'" || char === '"' || token === "(" || token === "."
            : token === pending
        ) {
          pending = undefined;
        }
      }
      previous = token;
    }
    // Only unmatched openers can be skipped on later lines of the same title.
    if (opens) for (const open of opens) unclosed.add(open);
  }

  const jsxAt = (at: number) => {
    JSX_START.lastIndex = at;
    return JSX_START.test(source);
  };

  const readName = () => {
    NAME.lastIndex = i;
    const match = NAME.exec(source);
    if (!match) return "";
    i = NAME.lastIndex;
    return match[0];
  };

  const openingTag = (markdown: boolean) => {
    const start = i;
    i++;
    const name = readName();
    if (!markdown && source[i] === "<") {
      for (let depth = 0; i < length; i++) {
        if (source[i] === "<") depth++;
        else if (source[i] === ">" && --depth === 0) {
          i++;
          break;
        }
      }
    }
    let id: string | undefined;
    while (i < length) {
      const char = source[i]!;
      if (markdown && char === "<") return undefined;
      if (char === ">" || (char === "/" && source[i + 1] === ">")) {
        const selfClosing = char === "/";
        i += selfClosing ? 2 : 1;
        return { name, id, start, end: i, selfClosing };
      }
      if (char === "{") {
        if (probing && unclosed.has(i)) return undefined;
        i++;
        code("expression");
      } else if (char === "/" && source[i + 1] === "/") i = lineEnd(i);
      else if (char === "/" && source[i + 1] === "*") {
        const close = source.indexOf("*/", i + 2);
        i = close === -1 ? length : close + 2;
      } else if (char === '"' || char === "'") {
        const close = source.indexOf(char, i + 1);
        i = close === -1 ? length : close + 1;
      } else if (/[A-Za-z_$]/.test(char)) {
        const attribute = readName();
        if (attribute === "id" && id === undefined) {
          ID_VALUE.lastIndex = i;
          const found = ID_VALUE.exec(source);
          if (found) {
            id = found.slice(1).find((value) => value !== undefined);
            i = ID_VALUE.lastIndex;
          }
        }
      } else i++;
    }
    return undefined;
  };

  function element(markdown: boolean) {
    const tag = openingTag(markdown);
    if (!tag) return;
    emit({ kind: "open", ...tag });
    // MDX stays in text mode across tags. Only JSX in JS needs to return to code.
    if (!markdown && !tag.selfClosing) children(false);
  }

  const breaks = /[\r\n]/g;
  const isBreak = (at: number) => source[at] === "\r" || source[at] === "\n";
  const afterBreak = (at: number) =>
    source[at] === "\r" && source[at + 1] === "\n" ? at + 2 : at + 1;
  const lineEnd = (at: number) => {
    breaks.lastIndex = at;
    return breaks.exec(source)?.index ?? length;
  };

  const openingFence = (line: string) => {
    const match = FENCE.exec(line);
    if (!match) return;
    const marker = match[1]!;
    if (marker[0] === "`" && line.includes("`", match[0].length)) return;
    return marker;
  };

  // A quote needs its marker. List indentation counts columns, including partial tabs.
  const containers: (">" | number)[] = [];
  const columns = (text: string, column: number) => {
    for (const char of text) column += char === "\t" ? 4 - (column % 4) : 1;
    return column;
  };

  // A quote consumes one optional column, even when a tab spans several.
  const quoteIndent = (at: number, column: number) =>
    source[at] === " " || source[at] === "\t" ? column + 1 : column;

  const prefixAt = (start: number) => {
    let at = start;
    let depth = 0;
    let column = 0;
    let indent = 0;
    for (const container of containers) {
      if (container === ">") {
        const marker = skipSpace(at);
        if (source[marker] !== ">") break;
        column = columns(source.slice(at, marker + 1), column);
        at = marker + 1;
        indent = quoteIndent(at, column);
      } else {
        const target = indent + container;
        let next = at;
        let width = column;
        while (
          width < target &&
          (source[next] === " " || source[next] === "\t")
        ) {
          width = columns(source[next++]!, width);
        }
        if (width < target && next < length && !isBreak(next)) break;
        column = width;
        indent = target;
        at = next;
      }
      depth++;
    }
    return { at, depth, column, indent };
  };

  const skipFence = (marker: string) => {
    let cursor = lineEnd(i);
    while (cursor < length) {
      const start = afterBreak(cursor);
      const { at, depth } = prefixAt(start);
      if (depth < containers.length) {
        i = start;
        return;
      }
      const end = lineEnd(at);
      const line = source.slice(at, end);
      const fence = FENCE.exec(line);
      if (
        fence?.[1]?.startsWith(marker) &&
        /^[ \t]*$/.test(line.slice(fence[0].length))
      ) {
        i = end === length ? end : afterBreak(end);
        return;
      }
      cursor = end;
    }
    i = length;
  };

  const skipSpace = (at: number) => {
    while (source[at] === " " || source[at] === "\t") at++;
    return at;
  };

  const mdxUrlEnd = (at: number) => {
    MDX_URL.lastIndex = at;
    return MDX_URL.test(source) ? MDX_URL.lastIndex : -1;
  };

  const probeBlock = () => {
    if (source[i] === "{") {
      const start = i++;
      code("expression");
      return !unclosed.has(start);
    }
    do {
      JSX_CLOSE.lastIndex = i;
      if (JSX_CLOSE.test(source)) i = JSX_CLOSE.lastIndex;
      else if (!jsxAt(i) || !openingTag(true)) return false;
      i = skipSpace(i);
    } while (source[i] === "<");
    return true;
  };

  const mdxBlock = (at: number) => {
    const start = skipSpace(at);
    if (source[start] === "{") {
      if (unclosed.has(start)) return false;
    } else if (source[start] !== "<" || mdxUrlEnd(start) !== -1) return false;

    const saved = i;
    i = start;
    probing = true;
    const complete = probeBlock();
    probing = false;
    const end = skipSpace(i);
    i = saved;
    return complete && (end === length || isBreak(end));
  };

  const endsParagraph = (line: string, at: number, inParagraph = true) =>
    HEADING.test(line) ||
    mdxBlock(at) ||
    /^[ \t]*(?:$|>[ \t]*$)/.test(line) ||
    (inParagraph
      ? /^[ \t]*(?:=+|-+)[ \t]*$/
      : /^[ \t]*(?:[-+*]|\d{1,9}[.)])[ \t]*$/
    ).test(line) ||
    THEMATIC_BREAK.test(line);

  const containerAt = (line: string, interrupt: boolean) => {
    const match = /^[ \t]*(?:>|([-+*]|(\d{1,9})[.)])(?:[ \t]+|$))/.exec(line);
    if (!match) return;
    const [marker, list, number] = match;
    if (
      interrupt &&
      list &&
      (marker.length === line.length || (number && number !== "1"))
    )
      return;
    return marker;
  };

  const continuation = (at: number) => {
    const { at: next, depth } = prefixAt(afterBreak(at));
    const line = source.slice(next, lineEnd(next));
    return endsParagraph(line, next) ||
      openingFence(line) ||
      containerAt(line, depth === containers.length)
      ? -1
      : next;
  };

  const codeSpanEnd = (start: number, limit: number) => {
    const ticks = /`+|[\r\n]/g;
    ticks.lastIndex = start;
    const open = ticks.exec(source)![0];
    let match;
    while ((match = ticks.exec(source)) && match.index < limit) {
      if (match[0] === open) return ticks.lastIndex;
      if (isBreak(match.index)) {
        const next = continuation(match.index);
        if (next === -1) break;
        ticks.lastIndex = next;
      }
    }
    return start + open.length;
  };

  const gapEnd = (at: number) => {
    const end = skipSpace(at);
    if (!isBreak(end)) return end;
    const next = continuation(end);
    return next === -1 ? -1 : skipSpace(next);
  };

  const destinationEnd = (at: number, maxDepth: number) => {
    let cursor = at;
    if (source[cursor] === "<") {
      while (++cursor < length) {
        const char = source[cursor];
        if (char === ">") return cursor + 1;
        if (char === "<" || isBreak(cursor)) return -1;
        if (char === "\\" && /[<>\\]/.test(source[cursor + 1] ?? "")) cursor++;
      }
      return -1;
    }
    let depth = 0;
    while (cursor < length) {
      const char = source[cursor]!;
      if (char.charCodeAt(0) <= 32 || char === "\x7f") break;
      if (char === "\\" && /[()\\]/.test(source[cursor + 1] ?? "")) {
        cursor++;
      } else if (char === "(") {
        if (++depth > maxDepth) return -1;
      } else if (char === ")") {
        if (!depth) break;
        depth--;
      }
      cursor++;
    }
    return depth !== 0 || cursor === at ? -1 : cursor;
  };

  // Nested title candidates share the next unescaped closing parenthesis.
  let parenTitle: { start: number; stop: number } | undefined;
  const titleEnd = (at: number) => {
    const opener = source[at];
    if (opener !== '"' && opener !== "'" && opener !== "(") return -1;
    const closer = opener === "(" ? ")" : opener;
    let cursor = at + 1;
    if (
      opener === "(" &&
      parenTitle &&
      at >= parenTitle.start &&
      at < parenTitle.stop
    ) {
      cursor = parenTitle.stop;
    }
    while (cursor < length && source[cursor] !== closer) {
      const char = source[cursor];
      if (opener === "(" && char === "(") break;
      if (isBreak(cursor)) {
        const next = continuation(cursor);
        if (next === -1) break;
        cursor = next;
      } else {
        cursor++;
        if (
          char === "\\" &&
          (source[cursor] === closer ||
            source[cursor] === "\\" ||
            (opener === "(" && source[cursor] === "("))
        )
          cursor++;
      }
    }
    if (opener === "(") parenTitle = { start: at, stop: cursor };
    return source[cursor] === closer ? cursor + 1 : -1;
  };

  const linkEnd = (at: number) => {
    const start = gapEnd(at + 1);
    if (start === -1) return -1;
    if (source[start] === ")") return start + 1;
    // micromark limits inline destinations to 32 nested parentheses.
    const dest = destinationEnd(start, 32);
    if (dest === -1) return -1;
    const after = gapEnd(dest);
    if (source[after] === ")") return after + 1;
    if (after <= dest) return -1;
    const title = titleEnd(after);
    if (title === -1) return -1;
    const close = gapEnd(title);
    return source[close] === ")" ? close + 1 : -1;
  };

  const definitionEnd = (at: number) => {
    let cursor = skipSpace(at);
    if (source[cursor] !== "[" || source[cursor + 1] === "^") return -1;
    cursor++;
    let size = 0;
    let nonblank = false;
    while (cursor < length && source[cursor] !== "]") {
      if (source[cursor] === "[") return -1;
      if (isBreak(cursor)) {
        cursor = continuation(cursor);
        if (cursor === -1) return -1;
        continue;
      }
      if (source[cursor] !== " " && source[cursor] !== "\t") nonblank = true;
      if (source[cursor] === "\\" && /[[\]\\]/.test(source[cursor + 1] ?? "")) {
        cursor++;
        size++;
      }
      if (++size > 999) return -1;
      cursor++;
    }
    if (!nonblank || source[cursor + 1] !== ":") return -1;
    const start = gapEnd(cursor + 2);
    if (start === -1) return -1;
    const dest = destinationEnd(start, Infinity);
    if (dest === -1) return -1;
    const after = skipSpace(dest);
    const nextLine = isBreak(after);
    const titleAt = gapEnd(dest);
    if (titleAt > dest) {
      const title = titleEnd(titleAt);
      if (title !== -1) {
        const end = skipSpace(title);
        if (end === length || isBreak(end)) return end;
      }
    }
    // A failed title on a separate line leaves a complete definition above it.
    return nextLine || after === length ? after : -1;
  };

  function children(markdown: boolean) {
    const brackets: { start: number; imageStart: number | undefined }[] = [];
    let lastLinkEnd = 0;
    let headingEnd = length;
    let lineStart = markdown;
    let canDefine = true;
    let emptyItem = false;
    // A reference definition can be followed by another definition, but not directly by ESM.
    let afterDefinition = false;
    while (i < length) {
      const char = source[i]!;
      if (markdown && lineStart) {
        const end = lineEnd(i);
        let { at, depth, column, indent } = prefixAt(i);
        let line = source.slice(at, end);
        if (emptyItem && depth === containers.length && /^[ \t]*$/.test(line))
          depth--;
        emptyItem = false;
        let marker = containerAt(
          line,
          !canDefine && depth === containers.length,
        );
        let previous = "";
        while (marker) {
          const kind = marker.trim();
          // A run of identical markers can only form a thematic break from its start.
          if (kind !== previous && THEMATIC_BREAK.test(line)) break;
          previous = kind;
          brackets.length = 0;
          canDefine = true;
          const quote = kind === ">";
          emptyItem = !quote && marker.length === line.length;
          column = emptyItem
            ? columns(marker.trimEnd(), column) + 1
            : columns(marker, column);
          containers[depth++] = quote ? ">" : column - indent;
          at += marker.length;
          indent = quote ? quoteIndent(at, column) : column;
          line = source.slice(at, end);
          marker = containerAt(line, false);
        }
        const fence = openingFence(line);
        // A paragraph can continue without repeating its quote or list prefix.
        const boundary = endsParagraph(line, at, !canDefine);
        if (canDefine || fence || boundary) containers.length = depth;
        if (fence) {
          brackets.length = 0;
          canDefine = true;
          afterDefinition = false;
          skipFence(fence);
          continue;
        }
        if (canDefine) {
          if (at === i && !afterDefinition && ESM.test(line)) {
            brackets.length = 0;
            headingEnd = length;
            code("esm");
            continue;
          }
          const definition = definitionEnd(at);
          if (definition !== -1) {
            i = definition;
            lineStart = false;
            afterDefinition = true;
            continue;
          }
        }
        canDefine =
          boundary || (canDefine && /^[ \t]*\[\^[^\]]+\]:/.test(line));
        afterDefinition = false;
        if (headingEnd < i || canDefine) brackets.length = 0;
        headingEnd = HEADING.test(line) ? end : length;
      }
      lineStart = false;
      if (markdown && isBreak(i)) {
        i = afterBreak(i);
        lineStart = true;
      } else if (
        markdown &&
        (char === "[" || (char === "!" && source[i + 1] === "["))
      ) {
        const image = char === "!";
        brackets.push({
          start: i,
          imageStart: image ? tokens.length : undefined,
        });
        i += image ? 2 : 1;
      } else if (markdown && char === "]" && brackets.length > 0) {
        const { start, imageStart } = brackets.pop()!;
        i++;
        if (
          source[i] !== "(" ||
          (imageStart === undefined && start < lastLinkEnd)
        )
          continue;
        const end = linkEnd(i);
        if (end === -1 || end > headingEnd) continue;
        // Image labels become alt text. Only a valid image discards their tokens.
        if (imageStart !== undefined) tokens.length = imageStart;
        else lastLinkEnd = end;
        i = end;
      } else if (char === "{") {
        i++;
        code("child");
      } else if (char === "<" && source[i + 1] === "/") {
        const start = i;
        i += 2;
        const closing = readName();
        const close = source.indexOf(">", i);
        i = close === -1 ? length : close + 1;
        emit({ kind: "close", name: closing, start, end: i });
        if (!markdown) return;
      } else if (char === "<") {
        const urlEnd = markdown ? mdxUrlEnd(i) : -1;
        if (urlEnd !== -1) i = urlEnd;
        else if (jsxAt(i)) element(markdown);
        else i++;
      } else if (
        markdown &&
        char === "\\" &&
        (source[i + 1] === "\\" ||
          source[i + 1] === "`" ||
          source[i + 1] === "<" ||
          source[i + 1] === "{" ||
          source[i + 1] === "!" ||
          source[i + 1] === "[" ||
          source[i + 1] === "]")
      ) {
        i += 2;
      } else if (markdown && char === "`") {
        i = codeSpanEnd(i, headingEnd);
      } else i++;
    }
  }

  if (mdx) children(true);
  else code("script");
  return tokens;
};
