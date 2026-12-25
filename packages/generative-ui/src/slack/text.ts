import { sliceAtCodePoint } from "../convert/sliceAtCodePoint";
import { MENTION_JOINER, SECTION_TEXT_CAP } from "./constants";
import { warn, type ConversionContext } from "./conversionContext";
import type { SlackBlock, SlackPlainText } from "./types";

export const clampText = (
  value: string,
  cap: number,
  component: string,
  field: string,
  context: ConversionContext,
): string => {
  if (value.length <= cap) return value;
  warn(
    context,
    "clamped",
    component,
    `${field} was clamped to ${cap} characters.`,
  );
  return sliceAtCodePoint(value, cap);
};

// Slack resolves these in raw text, even inside code spans and after punctuation, so every occurrence is joined except after a letter or digit, where an email address would break.
const BROADCAST_MENTION =
  /(^|[^A-Za-z0-9])@(here|channel|everyone)(?![A-Za-z0-9])/gi;

// Escaping leaves a longer word such as `@channels` unjoined, so a clamp that ends the text right after the name turns it into a mention.
const CUT_BROADCAST_MENTION = /(^|[^A-Za-z0-9])@(?:here|channel|everyone)$/i;

export const escapeMrkdwnEntities = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const escapeMrkdwn = (value: string): string =>
  escapeMrkdwnEntities(value).replace(
    BROADCAST_MENTION,
    `$1@${MENTION_JOINER}$2`,
  );

const SLACK_TOKEN_START = /<(?=[!@#]|[^<>\n]*\|[^<>\n]*>)/g;

const escapeSlackTokens = (text: string): string =>
  text.replace(SLACK_TOKEN_START, "&lt;");

const closingBacktickRun = (
  line: string,
  from: number,
  length: number,
): number => {
  let index = from;
  while (index < line.length) {
    if (line.charAt(index) !== "`") {
      index += 1;
      continue;
    }
    let end = index;
    while (line.charAt(end) === "`") end += 1;
    if (end - index === length) return index;
    index = end;
  }
  return -1;
};

const escapeMarkdownLine = (line: string): string => {
  let result = "";
  let text = "";
  let index = 0;
  while (index < line.length) {
    const char = line.charAt(index);
    if (char === "\\") {
      text += line.slice(index, index + 2);
      index += 2;
      continue;
    }
    if (char !== "`") {
      text += char;
      index += 1;
      continue;
    }
    let runEnd = index;
    while (line.charAt(runEnd) === "`") runEnd += 1;
    const length = runEnd - index;
    const close = closingBacktickRun(line, runEnd, length);
    if (close === -1) {
      text += line.slice(index, runEnd);
      index = runEnd;
      continue;
    }
    result += escapeSlackTokens(text) + line.slice(index, close + length);
    text = "";
    index = close + length;
  }
  return result + escapeSlackTokens(text);
};

const OPENING_FENCE = /^ {0,3}(`{3,})[^`]*$/;
const CLOSING_FENCE = /^ {0,3}(`{3,})\s*$/;

const closingFenceLine = (
  lines: readonly string[],
  from: number,
  length: number,
): number =>
  lines.findIndex(
    (line, index) =>
      index >= from && (CLOSING_FENCE.exec(line)?.[1]?.length ?? 0) >= length,
  );

// A native markdown block resolves `<!here>`, `<@U…>`, `<#C…>`, and `<url|label>` outside code, while code shows an entity literally, so only text outside a closed code fence or a single-line code span is escaped.
export const escapeMarkdown = (value: string): string => {
  const lines = value.split("\n");
  const escaped: string[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const opening = OPENING_FENCE.exec(line)?.[1]?.length;
    const closing =
      opening === undefined ? -1 : closingFenceLine(lines, index + 1, opening);
    if (closing === -1) {
      escaped.push(escapeMarkdownLine(line));
      continue;
    }
    escaped.push(...lines.slice(index, closing + 1));
    index = closing;
  }
  return escaped.join("\n");
};

export const clampEscapedMrkdwn = (
  value: string,
  cap: number,
  component: string,
  field: string,
  context: ConversionContext,
): string => {
  const clamped = clampText(value, cap, component, field, context);
  if (clamped.length === value.length) return clamped;
  const entityStart = clamped.lastIndexOf("&");
  const whole =
    entityStart > clamped.lastIndexOf(";")
      ? clamped.slice(0, entityStart)
      : clamped;
  return whole.replace(CUT_BROADCAST_MENTION, "$1");
};

export const clampMrkdwn = (
  value: string,
  cap: number,
  component: string,
  field: string,
  context: ConversionContext,
): string =>
  clampEscapedMrkdwn(escapeMrkdwn(value), cap, component, field, context);

export const plainText = (text: string): SlackPlainText => ({
  type: "plain_text",
  text,
});

export const escapedSection = (
  text: string,
  component: string,
  context: ConversionContext,
): SlackBlock => ({
  type: "section",
  text: {
    type: "mrkdwn",
    text: clampEscapedMrkdwn(
      text,
      SECTION_TEXT_CAP,
      component,
      "text",
      context,
    ),
  },
});
