import type { DirectiveFormatter, DirectiveSegment } from "../types/directive";
import type { TriggerItem } from "../types/trigger";

const QUOTED_VALUE = String.raw`"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4})){1,1024}"`;
const DIRECTIVE_RE = new RegExp(
  String.raw`:([\w-]{1,64})(?:\[([^\]\n]{1,1024})\](?:\{name=([^}\n]{1,1024})\})?|\{label=(${QUOTED_VALUE})(?: name=(${QUOTED_VALUE}))?\})`,
  "gu",
);

// What the bracket form can carry verbatim. Control characters go to the quoted
// form: `parse` stops at `\n`, and a textarea turns `\r` into `\n`.
const BRACKET_LABEL_RE = new RegExp(
  String.raw`^[^\]\u0000-\u001f]{1,1024}$`,
  "u",
);
const BRACKET_ID_RE = new RegExp(String.raw`^[^}\u0000-\u001f]{1,1024}$`, "u");

// A directive always begins with `:`, so quoted values never contain one. When
// `parse` rejects the directive (an empty or overlong value), it stays plain
// text and no directive spelled inside the label or ID can be read from it.
const quote = (value: string) =>
  JSON.stringify(value).replaceAll(":", String.raw`\u003a`);

/**
 * Default directive formatter using the `:type[label]{name=id}` syntax.
 *
 * When `id` equals `label`, the `{name=…}` attribute is omitted for brevity.
 * Labels containing `]` or distinct IDs containing `}` use
 * `:type{label="..." name="..."}` with JSON-quoted values instead. The `name`
 * field is omitted when it equals the label. Existing bracket syntax stays literal.
 *
 * A label or distinct ID with a control character, such as a line break, is
 * written in the quoted form as well, and quoted values spell `:` as `\u003a`.
 * An empty label or ID, or one over 1024 characters, has no parseable form: it
 * is written quoted and `parse` returns it as text.
 */
export const defaultDirectiveFormatter: DirectiveFormatter = {
  serialize(item: TriggerItem): string {
    if (
      !BRACKET_LABEL_RE.test(item.label) ||
      (item.id !== item.label && !BRACKET_ID_RE.test(item.id))
    ) {
      const name = item.id !== item.label ? ` name=${quote(item.id)}` : "";
      return `:${item.type}{label=${quote(item.label)}${name}}`;
    }
    const attrs = item.id !== item.label ? `{name=${item.id}}` : "";
    return `:${item.type}[${item.label}]${attrs}`;
  },

  parse(text: string): DirectiveSegment[] {
    const segments: DirectiveSegment[] = [];
    let lastIndex = 0;

    for (const match of text.matchAll(DIRECTIVE_RE)) {
      if (match.index > lastIndex) {
        segments.push({
          kind: "text",
          text: text.slice(lastIndex, match.index),
        });
      }
      const label: string =
        match[4] === undefined ? match[2]! : JSON.parse(match[4]);
      const id: string =
        match[5] === undefined ? (match[3] ?? label) : JSON.parse(match[5]);
      segments.push({
        kind: "mention",
        type: match[1]!,
        label,
        id,
      });
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
      segments.push({ kind: "text", text: text.slice(lastIndex) });
    }

    return segments;
  },
};

/** @deprecated Use `defaultDirectiveFormatter` instead. */
export const unstable_defaultDirectiveFormatter = defaultDirectiveFormatter;
